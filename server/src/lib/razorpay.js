// The three Razorpay calls the API needs, plus the two signature checks.
// Docs: https://razorpay.com/docs/api/orders/ and https://razorpay.com/docs/webhooks/validate-test/
import { hmac, safeEqual } from "./secure.js";

export function createRazorpay(cfg, fetchFn = fetch) {
  const call = async (method, path, body) => {
    const r = await fetchFn(cfg.api + path, { method, headers: { Authorization: "Basic " + Buffer.from(`${cfg.keyId}:${cfg.keySecret}`).toString("base64"), "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15000) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error((data.error && data.error.description) || `Razorpay answered ${r.status}`); e.status = r.status; throw e; }
    return data;
  };
  return {
    enabled: !!(cfg.keyId && cfg.keySecret), keyId: cfg.keyId,
    createOrder: ({ amountPaise, receipt, notes }) => call("POST", "/v1/orders", { amount: amountPaise, currency: "INR", receipt, notes }),
    payment: (id) => call("GET", "/v1/payments/" + encodeURIComponent(id)),
    orderPayments: (id) => call("GET", `/v1/orders/${encodeURIComponent(id)}/payments`),
    // What Checkout sends back after a payment: proves it belongs to this order
    checkoutSignatureOk: ({ orderId, paymentId, signature }) => !!signature && safeEqual(hmac(cfg.keySecret, `${orderId}|${paymentId}`), signature),
    // Webhooks are signed over the exact bytes Razorpay sent
    webhookSignatureOk: (rawBody, signature) => !!cfg.webhookSecret && !!signature && safeEqual(hmac(cfg.webhookSecret, rawBody), signature)
  };
}
