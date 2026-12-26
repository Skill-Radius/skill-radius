// Connect: the door from a partner's own platform (the "ecosystem" page in LogicVeda or Zidio) into SkillRadius.
// The partner's server signs a short-lived link for the person who is logged in there; opening it here makes or
// finds their SkillRadius account inside that partner's organisation, with no invitation email and no password.
//
// What is trusted, and what is not:
// - The link is signed with a key only that organisation holds, lasts minutes and works once.
// - It can only ever create or open a trainee of that one organisation. Never a coordinator, never staff.
// - It never opens an account that already existed here with its own password: that person logs in first, once,
//   and the two are linked. Otherwise a partner (or a typo in an email there) could walk into someone's account.
import { Router } from "express";
import { ApiError, wrap } from "../middleware/errors.js";
import { publicUser } from "../middleware/session.js";
import { newId, newToken, seal, unseal, readToken } from "../lib/secure.js";
import { DuplicateError } from "../store/schema.js";
import * as check from "../lib/check.js";

const MAX_LIFE = 600, SKEW = 60; // seconds
const refCode = (first) => "REF-" + ((first || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6) || "SR") + String(1000 + Math.floor(Math.random() * 9000));
const publicOrg = (o) => ({ id: o.id, name: o.name, slug: o.slug });
const bad = (org) => new ApiError(400, "connect_invalid", `This link has expired or was already used. Go back to ${org ? org.name : "your organisation's platform"} and open SkillRadius again.`);

export function connectRoutes({ config, store, sess }) {
  const r = Router();
  const orgById = async (id) => { const o = await store.orgs.findOne({ id: String(id) }); if (!o) throw new ApiError(404, "not_found", "No such organisation."); return o; };

  /* ---------- SkillRadius staff: the key a partner signs links with ---------- */
  // Makes a new key and shows it once. Making another replaces it, and links signed with the old key stop working.
  r.post("/admin/orgs/:id/connect-key", sess.role("admin"), wrap(async (req, res) => {
    const org = await orgById(req.params.id), key = newToken();
    await store.orgs.update({ id: org.id }, { set: { connectKey: seal(config.sessionSecret, key), connectSince: new Date() } });
    res.status(201).json({ key, org: publicOrg(org), link: `${config.siteUrl}/connect.html#o=${org.slug}&t=` });
  }));
  r.post("/admin/orgs/:id/connect-key/off", sess.role("admin"), wrap(async (req, res) => {
    const org = await orgById(req.params.id);
    await store.orgs.update({ id: org.id }, { unset: ["connectKey", "connectSince"] });
    res.json({ done: true });
  }));

  /* ---------- Opening a connect link ---------- */
  r.post("/connect", wrap(async (req, res) => {
    const b = check.body(req), slug = typeof b.org === "string" ? b.org.slice(0, 60) : "";
    const org = slug && (await store.orgs.findOne({ slug }));
    const key = org && org.connectKey && unseal(config.sessionSecret, org.connectKey);
    if (!key) throw new ApiError(404, "connect_off", "This organisation isn't connected to SkillRadius yet.");
    const p = readToken(key, b.token), now = Math.floor(Date.now() / 1000);
    if (!p || !Number.isFinite(p.iat) || !Number.isFinite(p.exp) || p.exp <= now || p.iat > now + SKEW || p.exp - p.iat > MAX_LIFE) throw bad(org);
    if (typeof p.jti !== "string" || !/^[\w-]{8,100}$/.test(p.jti) || typeof p.sub !== "string" || !p.sub || p.sub.length > 100) throw bad(org);
    let email, name, batch;
    try { email = check.email(p.email); name = check.text(p.name, "name", { max: 120, message: "Enter a name." }); batch = check.optional(p.batch, "batch", 80); }
    catch { throw bad(org); }
    // A link works once. Taken only when it is about to do something, so the "confirm" and "log in first" answers can be retried.
    const take = async () => {
      try { await store.connectUses.insert({ id: newId(), orgId: org.id, jti: p.jti, expireAt: new Date((p.exp + SKEW) * 1000) }); }
      catch (e) { if (e instanceof DuplicateError) throw bad(org); throw e; }
    };
    const enter = async (user, status = 200) => { await sess.start(res, user); res.status(status).json({ next: "enter", user: publicUser(user), org: publicOrg(org) }); };
    const link = { orgId: org.id, extId: p.sub, ...(batch ? { batch } : {}) };

    // 1. Someone who has connected before: straight in
    let user = await store.users.findOne({ orgId: org.id, extId: p.sub });
    if (user) { await take(); if (batch && batch !== user.batch) user = await store.users.update({ id: user.id }, { set: { batch } }); return enter(user); }

    user = await store.users.findOne({ email });
    if (user && user.orgId && user.orgId !== org.id) throw new ApiError(409, "other_org", "This email already belongs to another organisation on SkillRadius. Contact support.");
    // 2. An account that already exists here: its owner logs in once, then the two are linked
    if (user && user.verified) {
      if (!req.user || req.user.id !== user.id) return res.json({ next: "login", email, org: publicOrg(org) });
      await take();
      user = await store.users.update({ id: user.id }, { set: { ...link, orgRole: user.orgId === org.id ? user.orgRole || "member" : "member", orgJoinedAt: user.orgJoinedAt || new Date() } });
      return res.json({ next: "enter", user: publicUser(user), org: publicOrg(org) });
    }
    // 3. New here: show who they'll join as and ask for the Terms, then create the account
    if (b.agree !== true) return res.json({ next: "confirm", email, name, batch: batch || "", org: publicOrg(org) });
    await take();
    const [first, ...rest] = name.split(/\s+/), doc = { firstName: first.slice(0, 60), lastName: (rest.join(" ") || first).slice(0, 60), verified: true, failed: 0, agreedAt: new Date(), ...link, orgRole: "member", orgJoinedAt: new Date() };
    // A half-made sign-up with this email (never confirmed) may not be this person's: its password is dropped
    if (user) user = await store.users.update({ id: user.id }, { set: doc, unset: ["passwordHash", "lockUntil"] });
    else {
      for (let i = 0; !user; i++) {
        try { user = await store.users.insert({ id: newId(), ...doc, email, phone: "", role: "learner", refCode: refCode(doc.firstName), createdAt: new Date() }); }
        catch (e) { if (!(e instanceof DuplicateError) || i > 4) throw e; if (await store.users.findOne({ email })) throw bad(org); }
      }
    }
    return enter(user, 201);
  }));
  return r;
}
