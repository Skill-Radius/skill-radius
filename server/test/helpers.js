import { createApp } from "../src/app.js";
import { loadConfig } from "../src/config.js";
import { memoryStore } from "../src/store/memory.js";
import { createRazorpay } from "../src/lib/razorpay.js";
import { hmac } from "../src/lib/secure.js";

export const quiet = { info() {}, warn() {}, error() {} };
export const RZP = { keyId: "rzp_test_abc", keySecret: "key-secret", webhookSecret: "hook-secret", api: "https://rzp.test" };

// A stand-in for Razorpay's servers: remembers orders, and payments the test adds
export function fakeRazorpayServer() {
  const state = { orders: [], payments: {}, down: false, calls: [] };
  const fetchFn = async (url, opt) => {
    state.calls.push(opt.method + " " + url);
    if (state.down) throw new Error("network down");
    const json = (status, body) => ({ ok: status < 300, status, json: async () => body });
    if (opt.headers.Authorization !== "Basic " + Buffer.from(`${RZP.keyId}:${RZP.keySecret}`).toString("base64")) return json(401, { error: { description: "Authentication failed" } });
    const path = url.replace(RZP.api, "");
    if (opt.method === "POST" && path === "/v1/orders") { const b = JSON.parse(opt.body), o = { id: "order_" + (state.orders.length + 1), ...b, status: "created" }; state.orders.push(o); return json(200, o); }
    let m = path.match(/^\/v1\/payments\/(\w+)$/); if (m) return state.payments[m[1]] ? json(200, state.payments[m[1]]) : json(400, { error: { description: "The id provided does not exist" } });
    m = path.match(/^\/v1\/orders\/(\w+)\/payments$/); if (m) return json(200, { items: Object.values(state.payments).filter((p) => p.order_id === m[1]) });
    return json(404, {});
  };
  // What Razorpay Checkout hands the website after a payment
  const pay = (rzpOrder, { status = "captured", method = "upi", amount } = {}) => {
    const id = "pay_" + (Object.keys(state.payments).length + 1);
    state.payments[id] = { id, order_id: rzpOrder.order_id, amount: amount ?? rzpOrder.amount, currency: "INR", status, method };
    return { razorpay_order_id: rzpOrder.order_id, razorpay_payment_id: id, razorpay_signature: hmac(RZP.keySecret, `${rzpOrder.order_id}|${id}`) };
  };
  return { state, fetchFn, pay };
}

export async function startApi({ payments = true, env = {} } = {}) {
  const store = memoryStore(), mails = [], rz = fakeRazorpayServer();
  const mailer = { template: async (to, name, vars) => { mails.push({ to, name, vars }); return true; }, team: async (subject, lines) => { mails.push({ to: "team", name: "team", subject, lines }); return true; } };
  const config = loadConfig({ NODE_ENV: "production", CORS_ORIGINS: "https://skillradius.in", SESSION_SECRET: "x".repeat(40), ...env });
  const app = createApp(config, { log: quiet, store, mailer, limits: false, razorpay: createRazorpay(payments ? RZP : { ...RZP, keyId: "", keySecret: "" }, rz.fetchFn) });
  const server = app.listen(0); await new Promise((r) => server.once("listening", r));
  const base = `http://127.0.0.1:${server.address().port}`;
  // A browser, as far as the API can tell: keeps the cookie between calls
  const client = () => {
    let cookie = "";
    const call = async (method, path, body, headers = {}) => {
      const r = await fetch(base + "/api/v1" + path, { method, headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
      const set = r.headers.get("set-cookie"); if (set) cookie = set.split(";")[0].endsWith("=") ? "" : set.split(";")[0];
      return { status: r.status, body: await r.json().catch(() => ({})), setCookie: set || "" };
    };
    return { get: (p) => call("GET", p), post: (p, b = {}, h) => call("POST", p, b, h), patch: (p, b) => call("PATCH", p, b), cookie: () => cookie };
  };
  const lastCode = (to) => { const m = mails.filter((x) => x.to === to && x.vars && x.vars.code).pop(); return m && m.vars.code; };
  const person = (n = 1) => ({ firstName: "Asha", lastName: "Rao", email: `asha${n}@example.com`, phone: "9876543210", password: "Learn@2027", agree: true });
  // A signed-up, verified, logged-in learner
  const learner = async (n = 1) => { const c = client(), p = person(n); await c.post("/auth/signup", p); await c.post("/auth/verify", { email: p.email, code: lastCode(p.email), purpose: "signup" }); return Object.assign(c, { person: p }); };
  return { base, store, mails, rz, client, lastCode, person, learner, close: () => new Promise((r) => server.close(r)) };
}
export const billing = { name: "Asha Rao", email: "asha1@example.com", phone: "98765 43210", state: "Karnataka" };
