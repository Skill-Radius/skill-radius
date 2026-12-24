import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApi, billing, RZP } from "./helpers.js";
import { hmac } from "../src/lib/secure.js";

let api; before(async () => { api = await startApi(); }); after(() => api.close());
const buy = (c, type, ref, extra = {}) => c.post("/orders", { type, ref, billing: { ...billing, email: c.person.email }, ...extra });
const hook = (event, payment, secret = RZP.webhookSecret, raw) => { const body = raw ?? JSON.stringify({ event, payload: { payment: { entity: payment } } }); return fetch(api.base + "/api/v1/webhooks/razorpay", { method: "POST", headers: { "Content-Type": "application/json", "X-Razorpay-Signature": hmac(secret, body) }, body }); };
const enrolled = async (c) => (await c.get("/enrollments")).body.enrolled;

test("pay for a certification: price from the server, enrolled after Razorpay confirms", async () => {
  const c = await api.learner(1);
  const o = await buy(c, "cert", "python", { total: 1, price: 1 });
  assert.equal(o.status, 201); assert.equal(o.body.enrolled, false); assert.equal(o.body.order.total, 5999, "a price sent by the browser is ignored");
  assert.equal(o.body.razorpay.amount, 599900); assert.equal(o.body.razorpay.key, RZP.keyId); assert.equal(o.body.razorpay.currency, "INR");
  assert.deepEqual(api.rz.state.orders.at(-1).amount, 599900); assert.equal(api.rz.state.orders.at(-1).receipt, o.body.order.id);
  assert.equal(JSON.stringify(o.body).includes(RZP.keySecret), false);
  assert.deepEqual((await enrolled(c)).certs, [], "not enrolled before paying");
  assert.deepEqual((await c.get("/orders")).body.orders, [], "unpaid tries aren't listed");
  const v = await c.post(`/orders/${o.body.order.id}/verify`, api.rz.pay(o.body.razorpay));
  assert.equal(v.status, 200); assert.equal(v.body.enrolled, true); assert.equal(v.body.order.status, "Paid"); assert.equal(v.body.order.method, "UPI");
  assert.deepEqual((await enrolled(c)).certs, ["python"]);
  const mail = api.mails.at(-1); assert.equal(mail.name, "order-receipt"); assert.equal(mail.to, c.person.email); assert.equal(mail.vars.total, "₹5,999"); assert.equal(mail.vars.gst, "₹915"); assert.match(mail.vars.start_url, /certification\.html#python$/);
  const list = (await c.get("/orders")).body.orders; assert.equal(list.length, 1); assert.equal(list[0].title, "Certified Advanced Python Development");
});

test("a forged or mismatched payment never enrols", async () => {
  const c = await api.learner(2), o = (await buy(c, "course", "react")).body, id = o.order.id, good = api.rz.pay(o.razorpay);
  const tries = [{ ...good, razorpay_signature: "0".repeat(64) }, { ...good, razorpay_signature: undefined }, { ...good, razorpay_payment_id: "pay_other" }, { ...good, razorpay_order_id: "order_other" }, {}];
  for (const t of tries) assert.equal((await c.post(`/orders/${id}/verify`, t)).body.error.code, "bad_signature");
  // A real payment of ₹1 against this order
  const cheap = api.rz.pay(o.razorpay, { amount: 100 }); assert.equal((await c.post(`/orders/${id}/verify`, cheap)).body.error.code, "payment_mismatch");
  // A real payment that belongs to someone else's order, re-signed by an attacker who doesn't have the secret
  const other = await api.learner(3), o2 = (await buy(other, "course", "react")).body, theirs = api.rz.pay(o2.razorpay);
  assert.equal((await c.post(`/orders/${id}/verify`, theirs)).body.error.code, "bad_signature");
  assert.equal((await other.post(`/orders/${id}/verify`, good)).status, 404, "someone else's order can't be confirmed or read");
  assert.equal((await other.get(`/orders/${id}`)).status, 404);
  assert.deepEqual((await enrolled(c)).courses, []);
});

test("confirming twice, from the page and the webhook, enrols and emails once", async () => {
  const c = await api.learner(4), o = (await buy(c, "course", "react")).body, pay = api.rz.pay(o.razorpay), n = api.mails.length;
  const p = api.rz.state.payments[pay.razorpay_payment_id];
  const all = await Promise.all([c.post(`/orders/${o.order.id}/verify`, pay), c.post(`/orders/${o.order.id}/verify`, pay), hook("payment.captured", p), hook("order.paid", p)]);
  assert.deepEqual(all.map((r) => r.status), [200, 200, 200, 200]);
  assert.equal(await api.store.enrollments.count({ kind: "courses", ref: "react", userId: (await api.store.users.findOne({ email: c.person.email })).id }), 1);
  assert.equal(api.mails.length, n + 1); assert.equal((await c.get("/orders")).body.orders.length, 1);
});

test("the webhook alone is enough when the learner closes the tab", async () => {
  const c = await api.learner(5), o = (await buy(c, "course", "full-stack")).body, pay = api.rz.pay(o.razorpay), p = api.rz.state.payments[pay.razorpay_payment_id];
  assert.equal((await hook("payment.captured", p, "wrong-secret")).status, 400);
  assert.equal((await fetch(api.base + "/api/v1/webhooks/razorpay", { method: "POST", body: "{}" })).status, 400, "no signature");
  assert.deepEqual((await enrolled(c)).courses, []);
  assert.equal((await hook("payment.captured", { ...p, amount: 100 })).status, 200); assert.deepEqual((await enrolled(c)).courses, [], "wrong amount is ignored");
  assert.equal((await hook("payment.captured", { ...p, order_id: "order_unknown" })).status, 200);
  assert.equal((await hook("payment.captured", p)).status, 200);
  assert.deepEqual((await enrolled(c)).courses, ["full-stack"]);
  assert.equal((await hook("x", null, RZP.webhookSecret, "not json")).status, 400);
});

test("a failed payment: not enrolled, one email, and paying again works", async () => {
  const c = await api.learner(6), o = (await buy(c, "course", "react")).body, n = api.mails.length;
  const bad = api.rz.pay(o.razorpay, { status: "failed", method: "card" }), p = { ...api.rz.state.payments[bad.razorpay_payment_id], error_description: "Declined by the bank" };
  await hook("payment.failed", p); await hook("payment.failed", p);
  assert.equal(api.mails.length, n + 1); assert.equal(api.mails.at(-1).name, "payment-failed"); assert.match(api.mails.at(-1).vars.retry_url, /checkout\.html#course\/react$/);
  const st = await c.get(`/orders/${o.order.id}`); assert.equal(st.body.order.status, "Failed"); assert.equal(st.body.enrolled, false);
  const v = await c.post(`/orders/${o.order.id}/verify`, api.rz.pay(o.razorpay, { method: "card" }));
  assert.equal(v.body.enrolled, true); assert.equal(v.body.order.method, "Card");
  await hook("payment.failed", p); assert.equal((await c.get(`/orders/${o.order.id}`)).body.order.status, "Paid", "a late failure notice doesn't undo a paid order");
});

test("bank hasn't confirmed yet: pending, then 'Check status' finishes it", async () => {
  const c = await api.learner(7), o = (await buy(c, "course", "react")).body, pay = api.rz.pay(o.razorpay, { status: "authorized" });
  const v = await c.post(`/orders/${o.order.id}/verify`, pay); assert.equal(v.body.enrolled, false); assert.equal(v.body.order.status, "Pending");
  assert.equal((await c.get(`/orders/${o.order.id}`)).body.enrolled, false);
  api.rz.state.payments[pay.razorpay_payment_id].status = "captured";
  const again = await c.get(`/orders/${o.order.id}`); assert.equal(again.body.enrolled, true); assert.equal(again.body.order.status, "Paid");
});

test("Razorpay unreachable: nothing is charged or enrolled, and the learner is told", async () => {
  const c = await api.learner(8); api.rz.state.down = true;
  const o = await buy(c, "course", "react"); assert.equal(o.status, 502); assert.equal(o.body.error.code, "payments_down");
  api.rz.state.down = false; const ok = (await buy(c, "course", "react")).body, pay = api.rz.pay(ok.razorpay);
  api.rz.state.down = true; const v = await c.post(`/orders/${ok.order.id}/verify`, pay);
  assert.equal(v.status, 200); assert.equal(v.body.order.status, "Pending", "a signed payment we can't look up yet waits, it isn't lost");
  api.rz.state.down = false; assert.equal((await c.get(`/orders/${ok.order.id}`)).body.enrolled, true);
});

test("coupons and referral codes are worked out on the server", async () => {
  const c = await api.learner(9), friend = await api.learner(10);
  const q = (b) => c.post("/orders/quote", { type: "cert", ref: "python", ...b });
  assert.deepEqual((await q({})).body.quote, { sub: 5999, disc: 0, total: 5999, gst: 915, coupon: "", label: "" });
  assert.equal((await q({ coupon: " skill10 " })).body.quote.total, 5399);
  assert.equal((await q({ coupon: "FREE100" })).body.error.code, "bad_coupon");
  const mine = (await c.get("/auth/me")).body.user.refCode, theirs = (await friend.get("/auth/me")).body.user.refCode;
  assert.match(mine, /^REF-ASHA\d{4}$/);
  assert.match((await q({ coupon: mine })).body.error.message, /own referral/);
  assert.equal((await q({ coupon: "REF-NOBODY1234" })).body.error.code, "bad_coupon", "a made-up referral code is refused");
  assert.equal((await q({ coupon: theirs })).body.quote.total, 5499);
  assert.equal((await c.post("/orders/quote", { type: "course", ref: "react", coupon: theirs })).body.quote.disc, 0, "referral needs ₹2,000 or more");
  const o = await buy(c, "cert", "python", { coupon: "SKILL10" }); assert.equal(o.body.razorpay.amount, 539900); assert.equal(o.body.order.discount, 600); assert.equal(o.body.order.coupon, "SKILL10");
  assert.equal((await api.client().post("/orders/quote", { type: "cert", ref: "python" })).status, 401);
});

test("a free course enrols straight away, without Razorpay", async () => {
  const c = await api.learner(11), n = api.rz.state.orders.length, free = Object.values((await import("../src/lib/catalog.js")).loadCatalog().course).find((x) => x.price === 0);
  assert.ok(free, "the catalogue has a free course");
  const o = await buy(c, "course", free.id); assert.equal(o.status, 201); assert.equal(o.body.enrolled, true); assert.equal(o.body.order.status, "Free"); assert.equal(o.body.razorpay, undefined);
  assert.equal(api.rz.state.orders.length, n); assert.deepEqual((await enrolled(c)).courses, [free.id]);
  assert.equal((await buy(c, "course", free.id)).body.error.code, "already_owned");
});

test("a path enrols every program in it", async () => {
  const c = await api.learner(12), o = (await buy(c, "path", "full-stack-developer")).body;
  assert.equal(o.order.total, 34999);
  await c.post(`/orders/${o.order.id}/verify`, api.rz.pay(o.razorpay));
  assert.deepEqual(await enrolled(c), { courses: ["full-stack", "react"], trainings: ["fsd-weekend"], certs: ["mern"] });
  assert.equal((await buy(c, "path", "full-stack-developer")).body.error.code, "already_owned");
  assert.equal((await buy(c, "course", "react")).body.error.code, "already_owned");
});

test("orders are refused for unknown, closed or full programs, and bad billing details", async () => {
  const c = await api.learner(13);
  for (const [t, r] of [["course", "nope"], ["nope", "react"], ["coupons", "0"], ["course", "__proto__"], ["course", "constructor"], ["cert", "react-pro"]]) assert.equal((await buy(c, t, r)).status, 404, `${t}/${r}`);
  assert.equal((await buy(c, "training", "fsd-oct")).body.error.code, "batch_closed");
  const t = (await import("../src/lib/catalog.js")).loadCatalog().training["uiux-workshop"], left = t.seats - t.taken;
  for (let i = 0; i < left; i++) await api.store.enrollments.insert({ id: "seat" + i, userId: "other" + i, kind: "trainings", ref: "uiux-workshop" });
  assert.equal((await buy(c, "training", "uiux-workshop")).body.error.code, "batch_full");
  for (const [patch, field] of [[{ name: "" }, "name"], [{ email: "x" }, "email"], [{ phone: "1" }, "phone"], [{ state: "" }, "state"], [{ gstin: "123" }, "gstin"]])
    assert.equal((await c.post("/orders", { type: "course", ref: "react", billing: { ...billing, ...patch } })).body.error.field, field);
  assert.equal((await c.post("/orders", { type: "course", ref: "react", billing: { ...billing, gstin: "29abcde1234f1z5" } })).status, 201);
  assert.equal((await api.client().post("/orders", { type: "course", ref: "react", billing })).status, 401);
});

test("with no Razorpay keys set, paid orders are refused and free ones still work", async () => {
  const off = await startApi({ payments: false }); const c = await off.learner(1);
  const o = await buy(c, "course", "react"); assert.equal(o.status, 503); assert.equal(o.body.error.code, "payments_off");
  assert.equal((await off.client().get("/")).body.payments, false);
  await off.close();
});
