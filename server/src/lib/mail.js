// Sends the emails in server/emails/. With no SMTP_URL set, emails are written to the log instead,
// which is what local work and the tests use.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const DIR = fileURLToPath(new URL("../../emails/", import.meta.url));
const cache = new Map();
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SUBJECTS = {
  "verify-email": (v) => `${v.code} is your SkillRadius code`,
  "reset-password": (v) => `${v.code} is your code to reset your password`,
  "order-receipt": (v) => `Your receipt for ${v.item}`,
  "payment-failed": (v) => `Your payment for ${v.item} didn't go through`,
  "org-invite": (v) => `${v.org_name} has invited you to SkillRadius`
};

export function render(name, vars) {
  if (!SUBJECTS[name]) throw new Error(`unknown email "${name}"`);
  if (!cache.has(name)) cache.set(name, readFileSync(DIR + name + ".html", "utf8"));
  const html = cache.get(name).replace(/\{\{(\w+)\}\}/g, (_m, k) => { if (!(k in vars)) throw new Error(`email "${name}" needs "${k}"`); return esc(vars[k]); });
  return { subject: SUBJECTS[name](vars), html };
}

export function createMailer(mail, log = console, transport) {
  let smtp = transport;
  const send = async (to, subject, html, text) => {
    if (!smtp && (mail.smtp || mail.smtpUrl)) smtp = (await import("nodemailer")).default.createTransport(mail.smtp ? { host: mail.smtp.host, port: mail.smtp.port, secure: mail.smtp.port === 465 || mail.smtp.port === 2465, requireTLS: true, connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000, auth: { user: mail.smtp.user, pass: mail.smtp.pass } } : mail.smtpUrl);
    if (!smtp) { log.info(`[mail] (not sent, email is not set up) to ${to}: ${subject}${text ? " | " + text : ""}`); return false; }
    await smtp.sendMail({ from: mail.from, to, subject, html, text });
    return true;
  };
  return {
    // Never lets a mail problem break the request that triggered it
    async template(to, name, vars) { try { const m = render(name, vars); return await send(to, m.subject, m.html, vars.code ? `Code: ${vars.code}` : vars.invite_url ? `Open this link to accept: ${vars.invite_url}` : ""); } catch (e) { log.error(`[mail] ${name} to ${to} failed:`, e.message); return false; } },
    async team(subject, lines) { if (!mail.team) return false; try { return await send(mail.team, subject, `<pre style="font:14px/1.5 Arial,sans-serif;white-space:pre-wrap">${esc(lines.join("\n"))}</pre>`, lines.join("\n")); } catch (e) { log.error("[mail] team note failed:", e.message); return false; } }
  };
}
