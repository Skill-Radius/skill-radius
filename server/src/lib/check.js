// Small checks for request bodies. Each returns the cleaned value or throws a 400 the page can show beside the field.
import { ApiError } from "../middleware/errors.js";

export const bad = (field, message) => { const e = new ApiError(400, "invalid", message); e.field = field; return e; };
export const body = (req) => { if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) throw new ApiError(400, "invalid", "Send a JSON object."); return req.body; };
export const text = (v, field, { min = 1, max = 200, message } = {}) => { const s = typeof v === "string" ? v.trim() : ""; if (s.length < min || s.length > max) throw bad(field, message || `Enter ${field}.`); return s; };
export const optional = (v, field, max = 200) => (v == null || v === "" ? "" : text(v, field, { min: 0, max }));
export const email = (v, field = "email") => { const s = typeof v === "string" ? v.trim().toLowerCase() : ""; if (s.length > 254 || !/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(s)) throw bad(field, "Enter a valid email address."); return s; };
export const phone = (v, field = "phone") => { const d = String(v ?? "").replace(/\D/g, "").slice(-10); if (!/^[6-9]\d{9}$/.test(d)) throw bad(field, "Enter a 10-digit mobile number."); return d; };
export const code = (v) => { const s = String(v ?? "").trim(); if (!/^\d{6}$/.test(s)) throw bad("code", "Enter all 6 digits of the code."); return s; };
