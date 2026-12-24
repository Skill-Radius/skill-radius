// Buying a course, batch seat, certification or path.
// 1. POST /orders          the API works out the price and opens a Razorpay order
// 2. Razorpay Checkout     the learner pays in Razorpay's window on the website
// 3. POST /orders/:id/verify, and Razorpay's webhook: either one confirms the payment and enrols the learner.
// The learner is enrolled once, however many times steps 3 arrive.
import { Router } from "express";
import express from "express";
import { ApiError, wrap } from "../middleware/errors.js";
import { newId } from "../lib/secure.js";
import { DuplicateError } from "../store/schema.js";
import { findItem, partsOf, priceOf, inr } from "../lib/catalog.js";
import * as check from "../lib/check.js";

const METHOD = { upi: "UPI", card: "Card", netbanking: "Netbanking", wallet: "Wallet", emi: "EMI", paylater: "Pay later" };
const STATUS = { created: "Awaiting payment", pending: "Pending", paid: "Paid", free: "Free", failed: "Failed" };
const START = { course: (o) => `learn.html#${o.ref}`, training: (o) => `training.html#${o.ref}`, cert: (o) => `certification.html#${o.ref}`, path: () => "dashboard.html" };
// The shape the website's order list already uses
export const publicOrder = (o) => ({ id: o.orderId, date: o.createdAt, type: o.type, ref: o.ref, title: o.title, price: o.price, mrp: o.mrp, discount: o.discount, coupon: o.coupon, total: o.total, gst: o.gst, state: o.billing.state, gstin: o.billing.gstin, name: o.billing.name, email: o.billing.email, method: o.method || "", status: STATUS[o.status] || o.status });

export function orderRoutes({ config, store, mailer, sess, razorpay, catalog, log }) {
  const r = Router();
  const mine = async (req) => { const o = await store.orders.findOne({ orderId: String(req.params.orderId) }); if (!o || o.userId !== req.user.id) throw new ApiError(404, "not_found", "No such order."); return o; };
  const owns = async (user, parts) => { for (const [kind, ref] of parts) if (!(await store.enrollments.findOne({ userId: user.id, kind, ref }))) return false; return true; };

  async function canBuy(user, type, item) {
    const parts = partsOf(type, item);
    if (await owns(user, parts)) throw new ApiError(409, "already_owned", "You already have this program.");
    for (const [kind, ref] of parts) if (kind === "trainings") {
      const t = catalog.training[ref];
      if (!t || t.closed) throw new ApiError(409, "batch_closed", "This batch is no longer open for enrolment.");
      if (t.seats - t.taken - (await store.enrollments.count({ kind, ref })) <= 0) throw new ApiError(409, "batch_full", "This batch is full. Pick another batch.");
    }
    return parts;
  }

  async function enrol(order) {
    for (const [kind, ref] of partsOf(order.type, findItem(catalog, order.type, order.ref)))
      await store.enrollments.insert({ id: newId(), userId: order.userId, kind, ref, orderId: order.orderId, createdAt: new Date() }).catch((e) => { if (!(e instanceof DuplicateError)) throw e; });
  }
  // Enrol first, then mark the order paid. Only the request that flips "paid" sends the receipt.
  async function settle(order, { paymentId = "", method = "" } = {}) {
    await enrol(order);
    const done = await store.orders.update({ orderId: order.orderId, paid: false }, { set: { paid: true, status: order.total ? "paid" : "free", paymentId, method: METHOD[method] || method || (order.total ? "" : "Free"), paidAt: new Date() } });
    if (!done) return store.orders.findOne({ orderId: order.orderId });
    const user = await store.users.findOne({ id: order.userId });
    if (user) mailer.template(user.email, "order-receipt", { first_name: user.firstName, item: done.title, order_id: done.orderId, date: done.paidAt.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }), method: done.method || "Online", total: inr(done.total), gst: inr(done.gst), invoice_url: `${config.siteUrl}/invoice.html#${done.orderId}`, start_url: `${config.siteUrl}/${START[done.type](done)}` });
    return done;
  }
  // Ask Razorpay what happened to a payment and act on it
  async function applyPayment(order, p) {
    if (p.order_id !== order.rzpOrderId || p.amount !== order.total * 100 || p.currency !== "INR") throw new ApiError(400, "payment_mismatch", "This payment doesn't match the order.");
    if (p.status === "captured") return settle(order, { paymentId: p.id, method: p.method });
    if (order.paid) return order;
    if (p.status === "failed") return store.orders.update({ orderId: order.orderId, paid: false }, { set: { status: "failed", paymentId: p.id, method: METHOD[p.method] || p.method || "", failReason: String(p.error_description || "").slice(0, 300) } });
    return store.orders.update({ orderId: order.orderId, paid: false }, { set: { status: "pending", paymentId: p.id, method: METHOD[p.method] || p.method || "" } });
  }

  // The price for an item, with a coupon if one is given
  r.post("/orders/quote", sess.required, wrap(async (req, res) => {
    const b = check.body(req), item = findItem(catalog, b.type, b.ref);
    res.json({ quote: await priceOf({ catalog, store, user: req.user, item, coupon: b.coupon }) });
  }));

  r.post("/orders", sess.required, wrap(async (req, res) => {
    const b = check.body(req), item = findItem(catalog, b.type, b.ref), bl = b.billing && typeof b.billing === "object" ? b.billing : {};
    const billing = { name: check.text(bl.name, "name", { min: 2, max: 120, message: "Enter your full name." }), email: check.email(bl.email), phone: check.phone(bl.phone), state: check.text(bl.state, "state", { max: 60, message: "Choose your state." }), gstin: check.optional(bl.gstin, "gstin", 15).toUpperCase() };
    if (billing.gstin && !/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(billing.gstin)) throw check.bad("gstin", "Enter a valid 15-character GSTIN, or leave it empty.");
    await canBuy(req.user, b.type, item);
    const q = await priceOf({ catalog, store, user: req.user, item, coupon: b.coupon });
    if (q.total > 0 && !razorpay.enabled) throw new ApiError(503, "payments_off", "Payments aren't switched on yet. Please try again later.");
    let order;
    for (let i = 0; !order; i++) {
      const orderId = "SR-ORD-" + String(Math.floor(100000 + Math.random() * 900000)) + String(Date.now()).slice(-3);
      try { order = await store.orders.insert({ id: newId(), orderId, userId: req.user.id, type: b.type, ref: item.id, title: item.title, price: item.price, mrp: item.mrp, discount: q.disc, coupon: q.disc ? q.coupon : "", total: q.total, gst: q.gst, billing, status: "created", paid: false, failMailed: false, createdAt: new Date() }); }
      catch (e) { if (!(e instanceof DuplicateError) || i > 4) throw e; }
    }
    if (q.total === 0) return res.status(201).json({ order: publicOrder(await settle(order)), enrolled: true });
    let rz;
    try { rz = await razorpay.createOrder({ amountPaise: q.total * 100, receipt: order.orderId, notes: { order: order.orderId, item: `${b.type}/${item.id}` } }); }
    catch (e) { log.error("[razorpay] could not open an order:", e.message); await store.orders.update({ orderId: order.orderId }, { set: { status: "failed", failReason: "Could not reach the payment service" } }); throw new ApiError(502, "payments_down", "We couldn't reach the payment service. Nothing was charged. Please try again."); }
    order = await store.orders.update({ orderId: order.orderId }, { set: { rzpOrderId: rz.id } });
    res.status(201).json({ order: publicOrder(order), enrolled: false, razorpay: { key: razorpay.keyId, order_id: rz.id, amount: q.total * 100, currency: "INR", name: "SkillRadius", description: item.title, prefill: { name: billing.name, email: billing.email, contact: "+91" + billing.phone } } });
  }));

  // Called by the website straight after Razorpay Checkout closes with a payment
  r.post("/orders/:orderId/verify", sess.required, wrap(async (req, res) => {
    let order = await mine(req); const b = check.body(req);
    if (order.paid) return res.json({ order: publicOrder(order), enrolled: true });
    if (b.razorpay_order_id !== order.rzpOrderId || typeof b.razorpay_payment_id !== "string" || !razorpay.checkoutSignatureOk({ orderId: order.rzpOrderId, paymentId: b.razorpay_payment_id, signature: b.razorpay_signature }))
      throw new ApiError(400, "bad_signature", "We couldn't confirm this payment. If money left your account, contact support and don't pay again.");
    try { order = await applyPayment(order, await razorpay.payment(b.razorpay_payment_id)); }
    catch (e) { if (e instanceof ApiError) throw e; log.error("[razorpay] could not read the payment:", e.message); order = (await store.orders.update({ orderId: order.orderId, paid: false }, { set: { status: "pending", paymentId: b.razorpay_payment_id } })) || (await store.orders.findOne({ orderId: order.orderId })); }
    res.json({ order: publicOrder(order), enrolled: order.paid });
  }));

  r.get("/orders", sess.required, wrap(async (req, res) => {
    const all = await store.orders.find({ userId: req.user.id }, { sort: "createdAt", desc: true, limit: 200 });
    res.json({ orders: all.filter((o) => o.paid || o.status === "pending").map(publicOrder) });
  }));
  // "Check status" on the waiting screen: looks again at Razorpay if the order is still open
  r.get("/orders/:orderId", sess.required, wrap(async (req, res) => {
    let order = await mine(req);
    if (!order.paid && order.rzpOrderId && razorpay.enabled) {
      try { const list = (await razorpay.orderPayments(order.rzpOrderId)).items || [], p = list.find((x) => x.status === "captured"); if (p) order = await applyPayment(order, p); }
      catch (e) { log.error("[razorpay] could not read the order:", e.message); }
    }
    res.json({ order: publicOrder(order), enrolled: order.paid });
  }));
  r.get("/enrollments", sess.required, wrap(async (req, res) => {
    const out = { courses: [], trainings: [], certs: [] };
    for (const e of await store.enrollments.find({ userId: req.user.id }, { sort: "createdAt" })) if (out[e.kind]) out[e.kind].push(e.ref);
    res.json({ enrolled: out });
  }));

  // Razorpay calls this itself, so a payment still counts if the learner closes the tab before step 3.
  // It needs the untouched request body to check the signature, so it is mounted before the JSON parser.
  const webhook = Router();
  webhook.post("/api/v1/webhooks/razorpay", express.raw({ type: "*/*", limit: "200kb" }), wrap(async (req, res) => {
    const raw = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (!razorpay.webhookSignatureOk(raw, req.get("x-razorpay-signature"))) throw new ApiError(400, "bad_signature", "Signature check failed.");
    let ev; try { ev = JSON.parse(raw.toString("utf8")); } catch { throw new ApiError(400, "bad_json", "The request body is not valid JSON."); }
    const p = ev && ev.payload && ev.payload.payment && ev.payload.payment.entity;
    if (!store.ready()) throw new ApiError(503, "db_unavailable", "Try again shortly."); // Razorpay retries
    const order = p && typeof p.order_id === "string" ? await store.orders.findOne({ rzpOrderId: p.order_id }) : null;
    if (order && ["payment.captured", "order.paid", "payment.failed", "payment.authorized"].includes(ev.event)) {
      try {
        const after = await applyPayment(order, p);
        if (ev.event === "payment.failed" && after && !after.paid && (await store.orders.update({ orderId: order.orderId, paid: false, failMailed: false }, { set: { failMailed: true } }))) {
          const user = await store.users.findOne({ id: order.userId });
          if (user) mailer.template(user.email, "payment-failed", { first_name: user.firstName, item: order.title, method: METHOD[p.method] || "online", total: inr(order.total), retry_url: `${config.siteUrl}/checkout.html#${order.type}/${order.ref}` });
        }
      } catch (e) { if (!(e instanceof ApiError)) throw e; log.warn(`[webhook] ${ev.event} for ${order.orderId} ignored: ${e.message}`); }
    }
    res.json({ ok: true });
  }));
  return { router: r, webhook };
}
