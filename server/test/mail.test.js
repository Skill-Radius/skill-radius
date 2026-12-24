import { test } from "node:test";
import assert from "node:assert/strict";
import { createMailer, render } from "../src/lib/mail.js";

const quiet = { info() {}, warn() {}, error() {} };
test("emails are filled in from the templates, with risky characters made safe", () => {
  const m = render("verify-email", { first_name: "<b>Asha</b>", code: "482913", minutes: 10 });
  assert.equal(m.subject, "482913 is your SkillRadius code"); assert.ok(m.html.includes("482913")); assert.ok(m.html.includes("&lt;b&gt;Asha")); assert.equal(m.html.includes("{{"), false);
  assert.throws(() => render("verify-email", { code: "1" }), /needs/); assert.throws(() => render("nope", {}));
  for (const [n, v] of [["reset-password", { first_name: "A", code: "1", minutes: 10 }], ["order-receipt", { first_name: "A", item: "X", order_id: "1", date: "d", method: "UPI", total: "₹1", gst: "₹0", invoice_url: "u", start_url: "u" }], ["payment-failed", { first_name: "A", item: "X", method: "UPI", total: "₹1", retry_url: "u" }]]) assert.equal(render(n, v).html.includes("{{"), false, n);
});
test("mail goes out through the transport with the right sender, and a mail failure doesn't throw", async () => {
  const sent = [], mailer = createMailer({ from: "SkillRadius <support@skillradius.in>", team: "team@skillradius.in" }, quiet, { sendMail: async (m) => { sent.push(m); } });
  assert.equal(await mailer.template("a@b.in", "verify-email", { first_name: "Asha", code: "482913", minutes: 10 }), true);
  assert.equal(sent[0].to, "a@b.in"); assert.equal(sent[0].from, "SkillRadius <support@skillradius.in>"); assert.match(sent[0].text, /482913/);
  assert.equal(await mailer.team("New request", ["a: <x>"]), true); assert.ok(sent[1].html.includes("&lt;x&gt;"));
  const broken = createMailer({ from: "x" }, quiet, { sendMail: async () => { throw new Error("SES said no"); } });
  assert.equal(await broken.template("a@b.in", "verify-email", { first_name: "A", code: "1", minutes: 1 }), false);
  assert.equal(await createMailer({ from: "x" }, quiet).template("a@b.in", "verify-email", { first_name: "A", code: "1", minutes: 1 }), false, "not set up: logged, not sent");
});
