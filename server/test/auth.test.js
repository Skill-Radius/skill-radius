import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApi } from "./helpers.js";

let api; before(async () => { api = await startApi(); }); after(() => api.close());

test("sign up, verify the emailed code, and stay logged in", async () => {
  const c = api.client(), p = api.person(1);
  const s = await c.post("/auth/signup", p);
  assert.equal(s.status, 201); assert.equal(s.body.next, "verify"); assert.equal(c.cookie(), "");
  assert.equal((await c.get("/auth/me")).status, 401);
  const mail = api.mails.at(-1); assert.equal(mail.to, p.email); assert.equal(mail.name, "verify-email"); assert.match(mail.vars.code, /^\d{6}$/);
  const stored = await api.store.users.findOne({ email: p.email });
  assert.ok(stored.passwordHash.startsWith("scrypt$")); assert.equal(JSON.stringify(stored).includes(p.password), false);
  assert.equal(JSON.stringify(await api.store.codes.find()).includes(mail.vars.code), false, "the code is stored hashed");
  const v = await c.post("/auth/verify", { email: p.email, code: mail.vars.code, purpose: "signup" });
  assert.equal(v.status, 200); assert.equal(v.body.user.email, p.email); assert.equal(v.body.user.role, "learner"); assert.equal("passwordHash" in v.body.user, false);
  assert.match(v.setCookie, /HttpOnly/); assert.match(v.setCookie, /SameSite=Lax/); assert.match(v.setCookie, /Secure/);
  assert.equal((await c.get("/auth/me")).body.user.firstName, "Asha");
  assert.equal(JSON.stringify(await api.store.sessions.find()).includes(c.cookie().split("=")[1]), false, "the session token is stored hashed");
  assert.equal((await c.post("/auth/verify", { email: p.email, code: mail.vars.code, purpose: "signup" })).status, 400, "a code works once");
});

test("sign-up checks every field and can't pick a role", async () => {
  const c = api.client(), p = api.person(2);
  for (const [patch, field] of [[{ email: "nope" }, "email"], [{ phone: "12345" }, "phone"], [{ password: "short1!" }, "password"], [{ password: "longenough" }, "password"], [{ firstName: " " }, "firstName"], [{ agree: false }, "agree"]]) {
    const r = await c.post("/auth/signup", { ...p, ...patch }); assert.equal(r.status, 400, field); assert.equal(r.body.error.field, field);
  }
  await c.post("/auth/signup", { ...p, role: "admin", verified: true });
  const u = await api.store.users.findOne({ email: p.email }); assert.equal(u.role, "learner"); assert.equal(u.verified, false);
});

test("an email can have one account; an unverified one can sign up again", async () => {
  const c = api.client(), p = api.person(3);
  await c.post("/auth/signup", p);
  const again = await c.post("/auth/signup", { ...p, firstName: "Asha2" });
  assert.equal(again.status, 429, "asks to wait before another code");
  await api.store.codes.remove({ key: "signup:" + p.email });
  assert.equal((await c.post("/auth/signup", { ...p, firstName: "Asha2" })).status, 201);
  await c.post("/auth/verify", { email: p.email, code: api.lastCode(p.email), purpose: "signup" });
  const taken = await api.client().post("/auth/signup", { ...p, email: p.email.toUpperCase() });
  assert.equal(taken.status, 409); assert.equal(taken.body.error.code, "email_taken");
  assert.equal(await api.store.users.count({ email: p.email }), 1);
});

test("a wrong code is refused, and five wrong tries end the code", async () => {
  const c = api.client(), p = api.person(4); await c.post("/auth/signup", p);
  const real = api.lastCode(p.email), wrong = real === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) assert.equal((await c.post("/auth/verify", { email: p.email, code: wrong, purpose: "signup" })).body.error.code, "wrong_code");
  assert.equal((await c.post("/auth/verify", { email: p.email, code: real, purpose: "signup" })).body.error.code, "code_expired");
  assert.equal((await c.post("/auth/verify", { email: p.email, code: "12", purpose: "signup" })).body.error.field, "code");
});

test("an expired code is refused", async () => {
  const c = api.client(), p = api.person(5); await c.post("/auth/signup", p);
  await api.store.codes.update({ key: "signup:" + p.email }, { set: { expireAt: new Date(Date.now() - 1000) } });
  assert.equal((await c.post("/auth/verify", { email: p.email, code: api.lastCode(p.email), purpose: "signup" })).body.error.code, "code_expired");
});

test("log in with a password, then log out", async () => {
  const first = await api.learner(6), p = first.person, c = api.client();
  const bad = await c.post("/auth/login", { email: p.email, password: "Wrong@2027" });
  assert.equal(bad.status, 401); assert.equal(bad.body.error.code, "wrong_login");
  const none = await c.post("/auth/login", { email: "nobody@example.com", password: "Wrong@2027" });
  assert.deepEqual(none.body, bad.body, "same answer whether or not the account exists");
  const ok = await c.post("/auth/login", { email: " " + p.email.toUpperCase(), password: p.password });
  assert.equal(ok.status, 200); assert.equal(ok.body.user.email, p.email);
  assert.equal((await c.get("/auth/me")).status, 200);
  await c.post("/auth/logout"); assert.equal((await c.get("/auth/me")).status, 401);
  assert.equal((await first.get("/auth/me")).status, 200, "other devices stay logged in");
});

test("five wrong passwords lock the account for a while, even for the right password", async () => {
  const p = (await api.learner(7)).person, c = api.client();
  for (let i = 0; i < 5; i++) assert.equal((await c.post("/auth/login", { email: p.email, password: "Wrong@2027" })).status, 401);
  const locked = await c.post("/auth/login", { email: p.email, password: p.password });
  assert.equal(locked.status, 429); assert.equal(locked.body.error.code, "locked");
  await api.store.users.update({ email: p.email }, { set: { lockUntil: new Date(Date.now() - 1000) } });
  assert.equal((await c.post("/auth/login", { email: p.email, password: p.password })).status, 200);
});

test("logging in before verifying sends a new code instead", async () => {
  const c = api.client(), p = api.person(8); await c.post("/auth/signup", p);
  await api.store.codes.remove({ key: "signup:" + p.email }); const n = api.mails.length;
  const r = await c.post("/auth/login", { email: p.email, password: p.password });
  assert.equal(r.status, 403); assert.equal(r.body.error.code, "not_verified"); assert.equal(api.mails.length, n + 1); assert.equal(c.cookie(), "");
});

test("log in with an emailed code", async () => {
  const p = (await api.learner(9)).person, c = api.client(), n = api.mails.length;
  assert.equal((await c.post("/auth/login-code", { email: "nobody@example.com" })).status, 200); assert.equal(api.mails.length, n, "no email for unknown addresses");
  assert.equal((await c.post("/auth/login-code", { email: p.email })).status, 200);
  const code = api.lastCode(p.email);
  assert.equal((await c.post("/auth/verify", { email: p.email, code, purpose: "reset" })).status, 400, "a login code can't reset a password");
  assert.equal((await c.post("/auth/verify", { email: p.email, code, purpose: "login" })).status, 200);
  assert.equal((await c.get("/auth/me")).body.user.email, p.email);
});

test("forgotten password: code, new password, old logins closed", async () => {
  const old = await api.learner(10), p = old.person, c = api.client(), n = api.mails.length;
  assert.equal((await c.post("/auth/forgot", { email: "nobody@example.com" })).status, 200); assert.equal(api.mails.length, n);
  await c.post("/auth/forgot", { email: p.email }); assert.equal(api.mails.at(-1).name, "reset-password");
  assert.equal((await c.post("/auth/reset", { email: p.email, resetToken: "guess", password: "Brand@new1" })).status, 400);
  const v = await c.post("/auth/verify", { email: p.email, code: api.lastCode(p.email), purpose: "reset" });
  assert.equal(v.status, 200); assert.equal(c.cookie(), "", "a reset code doesn't log you in"); assert.ok(v.body.resetToken);
  assert.equal((await c.post("/auth/reset", { email: p.email, resetToken: v.body.resetToken, password: "weak" })).body.error.field, "password");
  assert.equal((await c.post("/auth/reset", { email: p.email, resetToken: v.body.resetToken, password: "Brand@new1" })).status, 200);
  assert.equal((await c.post("/auth/reset", { email: p.email, resetToken: v.body.resetToken, password: "Brand@new2" })).status, 400, "the pass works once");
  assert.equal((await old.get("/auth/me")).status, 401);
  assert.equal((await c.post("/auth/login", { email: p.email, password: p.password })).status, 401);
  assert.equal((await c.post("/auth/login", { email: p.email, password: "Brand@new1" })).status, 200);
});

test("profile changes are checked, and email and role can't be changed", async () => {
  const c = await api.learner(11);
  const r = await c.patch("/auth/me", { firstName: "Anita", phone: "9123456780", email: "evil@example.com", role: "admin" });
  assert.equal(r.body.user.firstName, "Anita"); assert.equal(r.body.user.phone, "9123456780"); assert.equal(r.body.user.email, c.person.email); assert.equal(r.body.user.role, "learner");
  assert.equal((await c.patch("/auth/me", { phone: "1" })).status, 400);
  assert.equal((await api.client().patch("/auth/me", { firstName: "X" })).status, 401);
});

test("change password while logged in: needs the current one, other devices are logged out", async () => {
  const c = await api.learner(13), p = c.person, phone = api.client();
  await phone.post("/auth/login", { email: p.email, password: p.password });
  assert.equal((await c.post("/auth/password", { current: "Wrong@2027", password: "Fresh@2028" })).body.error.field, "current");
  assert.equal((await c.post("/auth/password", { current: p.password, password: "weak" })).body.error.field, "password");
  assert.equal((await api.client().post("/auth/password", { current: p.password, password: "Fresh@2028" })).status, 401);
  assert.equal((await c.post("/auth/password", { current: p.password, password: "Fresh@2028" })).status, 200);
  assert.equal((await c.get("/auth/me")).status, 200); assert.equal((await phone.get("/auth/me")).status, 401);
  assert.equal((await api.client().post("/auth/login", { email: p.email, password: "Fresh@2028" })).status, 200);
});

test("a made-up or expired session cookie is not a login", async () => {
  const c = await api.learner(12);
  const r = await fetch(api.base + "/api/v1/auth/me", { headers: { Cookie: "sr_sid=" + "a".repeat(43) } }); assert.equal(r.status, 401);
  for (const s of await api.store.sessions.find()) await api.store.sessions.update({ id: s.id }, { set: { expireAt: new Date(Date.now() - 1) } });
  assert.equal((await c.get("/auth/me")).status, 401);
});
