import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";

const quiet = { info() {}, warn() {}, error() {} };
let server, base;

before(async () => {
  const app = createApp(loadConfig({ NODE_ENV: "production", CORS_ORIGINS: "https://skillradius.in" }), { log: quiet, limits: false });
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test("health reports ok and the database state", async () => {
  const r = await fetch(base + "/health"); const b = await r.json();
  assert.equal(r.status, 200); assert.equal(b.status, "ok"); assert.equal(b.database, "not_configured");
});

test("ready is 503 until a database is connected", async () => {
  const r = await fetch(base + "/ready");
  assert.equal(r.status, 503); assert.equal((await r.json()).ready, false);
});

test("API root answers", async () => {
  const r = await fetch(base + "/api/v1/");
  assert.equal(r.status, 200); assert.equal((await r.json()).version, "v1");
});

test("unknown routes return a JSON 404", async () => {
  const r = await fetch(base + "/api/v1/nope"); const b = await r.json();
  assert.equal(r.status, 404); assert.equal(b.error.code, "not_found");
});

test("the site's origin is allowed, others are refused", async () => {
  const ok = await fetch(base + "/api/v1/", { headers: { Origin: "https://skillradius.in" } });
  assert.equal(ok.headers.get("access-control-allow-origin"), "https://skillradius.in");
  const bad = await fetch(base + "/api/v1/", { headers: { Origin: "https://evil.example" } });
  assert.equal(bad.status, 403); assert.equal((await bad.json()).error.code, "origin_not_allowed");
});

test("broken JSON gets a clear 400, without a stack trace", async () => {
  const r = await fetch(base + "/api/v1/", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{oops" });
  assert.equal(r.status, 400); assert.equal((await r.json()).error.code, "bad_json");
});

test("security headers are set and Express is not advertised", async () => {
  const r = await fetch(base + "/health");
  assert.equal(r.headers.get("x-powered-by"), null); assert.ok(r.headers.get("x-content-type-options"));
});

test("config rejects a bad port and a bad database address", () => {
  assert.throws(() => loadConfig({ PORT: "abc" })); assert.throws(() => loadConfig({ MONGODB_URI: "http://nope" }));
});

test("config: secrets are checked at start-up", () => {
  assert.throws(() => loadConfig({ SESSION_SECRET: "short" }));
  assert.throws(() => loadConfig({ NODE_ENV: "production", MONGODB_URI: "mongodb://x/y" }), /SESSION_SECRET/);
  assert.throws(() => loadConfig({ RAZORPAY_KEY_ID: "rzp_test_1" }), /both/);
  assert.throws(() => loadConfig({ SMTP_URL: "mail.example.com" }));
  assert.throws(() => loadConfig({ SMTP_HOST: "email-smtp.ap-south-1.amazonaws.com" }), /SMTP_USER/);
  assert.throws(() => loadConfig({ SMTP_HOST: "h", SMTP_USER: "u", SMTP_PASS: "p", SMTP_PORT: "25" }));
  assert.deepEqual({ ...loadConfig({ SMTP_HOST: "h", SMTP_USER: "u", SMTP_PASS: "a+b/c=" }).mail.smtp }, { host: "h", port: 465, user: "u", pass: "a+b/c=" });
  assert.equal(loadConfig({ NODE_ENV: "production", RAZORPAY_API: "http://fake" }).razorpay.api, "https://api.razorpay.com", "production always talks to the real Razorpay");
  assert.equal(loadConfig({}).sessionSecret.length, 64);
});

test("with the database down, data routes say so and health still answers", async () => {
  const { memoryStore } = await import("../src/store/memory.js");
  const app = createApp(loadConfig({ NODE_ENV: "production", SESSION_SECRET: "x".repeat(40) }), { log: quiet, limits: false, store: { ...memoryStore(), ready: () => false } });
  const s = app.listen(0); await new Promise((r) => s.once("listening", r)); const b = `http://127.0.0.1:${s.address().port}`;
  const r = await fetch(b + "/api/v1/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  assert.equal(r.status, 503); assert.equal((await r.json()).error.code, "db_unavailable");
  assert.equal((await fetch(b + "/health")).status, 200); assert.equal((await fetch(b + "/api/v1/")).status, 200);
  s.close();
});

test("too many requests in a minute are slowed down", async () => {
  const app = createApp(loadConfig({ NODE_ENV: "production", SESSION_SECRET: "x".repeat(40) }), { log: quiet });
  const s = app.listen(0); await new Promise((r) => s.once("listening", r)); const b = `http://127.0.0.1:${s.address().port}`;
  const post = () => fetch(b + "/api/v1/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ type: "newsletter", email: "a@b.in" }) });
  const codes = []; for (let i = 0; i < 12; i++) codes.push((await post()).status);
  assert.deepEqual(codes.slice(0, 10), Array(10).fill(201)); assert.equal(codes[10], 429); assert.equal(codes[11], 429);
  // A classroom signing in together isn't blocked, but hammering the login is
  const login = () => fetch(b + "/api/v1/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "a@b.in", password: "x" }) });
  const tries = []; for (let i = 0; i < 62; i++) tries.push((await login()).status);
  assert.equal(tries.slice(0, 60).every((c) => c === 401), true); assert.equal(tries[61], 429);
  assert.equal((await fetch(b + "/api/v1/auth/me")).status, 401, "checking who is logged in is never slowed");
  s.close();
});

test("the database is retried until it answers", async () => {
  const { connectDbWithRetry } = await import("../src/db.js");
  let tries = 0; const waits = [];
  const ok = await connectDbWithRetry("mongodb://x/y", quiet, { everyMs: 5000, connect: async () => ++tries >= 3, wait: async (ms) => { waits.push(ms); } });
  assert.equal(ok, true); assert.equal(tries, 3); assert.deepEqual(waits, [5000, 5000]);
  assert.equal(await connectDbWithRetry("", quiet, { connect: async () => false }), false, "no address set: no retry loop");
});
