// Requests sent from the website's forms: contact, business, college, scholarship, trainer and job applications,
// and newsletter sign-ups. Staff read them in the admin panel.
import { Router } from "express";
import { ApiError, wrap } from "../middleware/errors.js";
import { newId } from "../lib/secure.js";
import * as check from "../lib/check.js";

const TYPES = ["contact", "business", "college", "scholarship", "trainer", "job", "newsletter", "event", "callback", "general"];
const STATUSES = ["New", "Contacted", "Won", "Lost", "Closed"];
const MAX_FIELDS = 25, MAX_LEN = 3000;

export function leadRoutes({ store, mailer, sess }) {
  const r = Router();
  r.post("/leads", wrap(async (req, res) => {
    const b = check.body(req), type = TYPES.includes(b.type) ? b.type : null;
    if (!type) throw check.bad("type", "Unknown form.");
    // A hidden field people never see. Programs that fill in every field get a normal answer and nothing is saved.
    if (b.website) return res.status(201).json({ id: "L" + Date.now().toString(36).toUpperCase() });
    const data = {};
    for (const [k, v] of Object.entries(b)) {
      if (k === "type" || k === "website" || !/^[a-zA-Z][\w-]{0,39}$/.test(k)) continue;
      if (Object.keys(data).length >= MAX_FIELDS) throw new ApiError(400, "invalid", "Too many fields.");
      if (typeof v === "boolean") data[k] = v;
      else if (typeof v === "string" || typeof v === "number") { const s = String(v).trim(); if (s.length > MAX_LEN) throw check.bad(k, "This is too long."); if (s) data[k] = s; }
    }
    data.email = check.email(data.email);
    if (data.phone) data.phone = check.phone(data.phone);
    if (type !== "newsletter") data.name = check.text(data.name, "name", { max: 120, message: "Enter your name." });
    if (type === "newsletter" && (await store.leads.findOne({ type, email: data.email }))) return res.status(201).json({ id: null, already: true });
    const lead = await store.leads.insert({ id: newId(), ref: "L" + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 36).toString(36).toUpperCase(), type, email: data.email, status: "New", data, createdAt: new Date() });
    if (type !== "newsletter") mailer.team(`New ${type} request from ${data.name}`, [`Reference: ${lead.ref}`, ...Object.entries(data).map(([k, v]) => `${k}: ${v}`)]);
    res.status(201).json({ id: lead.ref });
  }));

  r.get("/admin/leads", sess.role("admin"), wrap(async (req, res) => {
    const type = TYPES.includes(req.query.type) ? { type: req.query.type } : {};
    const leads = await store.leads.find(type, { sort: "createdAt", desc: true, limit: 500 });
    res.json({ leads: leads.map((l) => ({ id: l.ref, type: l.type, status: l.status, date: l.createdAt, ...l.data })) });
  }));
  r.patch("/admin/leads/:ref", sess.role("admin"), wrap(async (req, res) => {
    const status = check.body(req).status; if (!STATUSES.includes(status)) throw check.bad("status", "Unknown status.");
    const lead = await store.leads.update({ ref: String(req.params.ref) }, { set: { status, updatedAt: new Date() } });
    if (!lead) throw new ApiError(404, "not_found", "No such request.");
    res.json({ id: lead.ref, status: lead.status });
  }));
  return r;
}
