// Organisations: a company or college whose people train on SkillRadius.
// Each organisation's members and invitations are kept apart: every query here is filtered by the caller's own
// organisation, taken from their login, never from the request.
import { Router } from "express";
import { ApiError, wrap } from "../middleware/errors.js";
import { publicUser } from "../middleware/session.js";
import { newId, newToken, sha256, hashPassword, passwordProblem } from "../lib/secure.js";
import { DuplicateError } from "../store/schema.js";
import * as check from "../lib/check.js";

const INVITE_DAYS = 14, MAX_PEOPLE = 200, ROLES = ["member", "coordinator"];
const slugify = (s) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
const refCode = (first) => "REF-" + ((first || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6) || "SR") + String(1000 + Math.floor(Math.random() * 9000));
const publicOrg = (o) => ({ id: o.id, name: o.name, slug: o.slug });
const invalid = () => new ApiError(404, "invite_invalid", "This invitation link has expired or was already used. Ask your coordinator to send a new one.");

export function orgRoutes({ config, store, mailer, sess }) {
  const r = Router();
  // The caller's own organisation, for its coordinators only
  const coordinator = wrap(async (req, _res, next) => {
    if (!req.user) throw new ApiError(401, "login_required", "Log in to continue.");
    if (!req.user.orgId || req.user.orgRole !== "coordinator") throw new ApiError(403, "forbidden", "Only an organisation's coordinator can do this.");
    req.org = await store.orgs.findOne({ id: req.user.orgId });
    if (!req.org) throw new ApiError(403, "forbidden", "Only an organisation's coordinator can do this.");
    next();
  });
  const orgById = async (id) => { const o = await store.orgs.findOne({ id: String(id) }); if (!o) throw new ApiError(404, "not_found", "No such organisation."); return o; };

  // Invites a list of people to one organisation. Returns what happened to each row; one bad row doesn't stop the rest.
  async function invite(org, people, role, by) {
    if (!Array.isArray(people) || !people.length) throw check.bad("people", "Add at least one person.");
    if (people.length > MAX_PEOPLE) throw check.bad("people", `Invite at most ${MAX_PEOPLE} people at a time.`);
    const results = [], mails = [], seen = new Set();
    for (const [i, p] of people.entries()) {
      const row = i + 1;
      try {
        if (!p || typeof p !== "object" || Array.isArray(p)) throw check.bad("people", "Each person needs a name and an email.");
        const email = check.email(p.email), name = check.text(p.name, "name", { max: 120, message: "Enter a name." }), batch = check.optional(p.batch, "batch", 80);
        if (seen.has(email)) { results.push({ row, email, status: "duplicate" }); continue; }
        seen.add(email);
        const user = await store.users.findOne({ email });
        if (user && user.orgId && user.orgId !== org.id) { results.push({ row, email, status: "other_org" }); continue; }
        if (user && user.orgId === org.id) {
          // Staff can make an existing member a coordinator; nothing else changes for someone already in
          if (role === "coordinator" && user.orgRole !== "coordinator") { await store.users.update({ id: user.id }, { set: { orgRole: "coordinator" } }); results.push({ row, email, status: "promoted" }); }
          else results.push({ row, email, status: "already_member" });
          continue;
        }
        const token = newToken();
        await store.invites.remove({ orgId: org.id, email });
        await store.invites.insert({ id: newId(), tokenHash: sha256(token), orgId: org.id, email, name, batch, orgRole: role, invitedBy: by.id, createdAt: new Date(), expireAt: new Date(Date.now() + INVITE_DAYS * 864e5) });
        mails.push([email, { first_name: name.split(/\s+/)[0], org_name: org.name, role_line: role === "coordinator" ? "as a coordinator" : batch ? `to ${batch}` : "as a trainee", invite_url: `${config.siteUrl}/join.html#t=${token}`, days: INVITE_DAYS }]);
        results.push({ row, email, status: "invited" });
      } catch (e) {
        if (!(e instanceof ApiError) || e.status !== 400) throw e;
        results.push({ row, email: p && typeof p.email === "string" ? p.email.slice(0, 254) : "", status: "invalid", message: e.message });
      }
    }
    // Emails go one after another. A long list is answered straight away and keeps sending in the background.
    const sending = (async () => { for (const [to, vars] of mails) await mailer.template(to, "org-invite", vars); })();
    if (mails.length <= 10) await sending;
    return { results, invited: results.filter((x) => x.status === "invited").length };
  }
  async function roster(org) {
    const [members, invites] = await Promise.all([store.users.find({ orgId: org.id }, { sort: "createdAt", limit: 5000 }), store.invites.find({ orgId: org.id }, { sort: "createdAt", desc: true, limit: 5000 })]);
    const now = new Date();
    return {
      org: publicOrg(org),
      members: members.map((u) => ({ id: u.id, name: `${u.firstName} ${u.lastName}`.trim(), email: u.email, role: u.orgRole || "member", batch: u.batch || "", joined: u.orgJoinedAt || u.createdAt })),
      invites: invites.filter((v) => v.expireAt > now).map((v) => ({ id: v.id, name: v.name, email: v.email, role: v.orgRole, batch: v.batch || "", sent: v.createdAt, expires: v.expireAt }))
    };
  }

  /* ---------- SkillRadius staff ---------- */
  r.post("/admin/orgs", sess.role("admin"), wrap(async (req, res) => {
    const name = check.text(check.body(req).name, "name", { min: 2, max: 80, message: "Enter the organisation's name." }), slug = slugify(name);
    if (!slug) throw check.bad("name", "Use letters or numbers in the name.");
    try { res.status(201).json({ org: publicOrg(await store.orgs.insert({ id: newId(), name, slug, createdBy: req.user.id, createdAt: new Date() })) }); }
    catch (e) { if (e instanceof DuplicateError) throw new ApiError(409, "org_exists", "An organisation with this name already exists.", { field: "name" }); throw e; }
  }));
  r.get("/admin/orgs", sess.role("admin"), wrap(async (_req, res) => {
    const orgs = await store.orgs.find({}, { sort: "createdAt", limit: 500 }), now = new Date();
    res.json({ orgs: await Promise.all(orgs.map(async (o) => ({ ...publicOrg(o), created: o.createdAt, connect: !!o.connectKey, connectSince: o.connectSince || null, members: await store.users.count({ orgId: o.id }), coordinators: await store.users.count({ orgId: o.id, orgRole: "coordinator" }), pending: (await store.invites.find({ orgId: o.id }, { limit: 5000 })).filter((v) => v.expireAt > now).length }))) });
  }));
  r.get("/admin/orgs/:id/members", sess.role("admin"), wrap(async (req, res) => res.json(await roster(await orgById(req.params.id)))));
  r.post("/admin/orgs/:id/invites", sess.role("admin"), wrap(async (req, res) => {
    const b = check.body(req), role = ROLES.includes(b.role) ? b.role : "member";
    res.status(201).json(await invite(await orgById(req.params.id), b.people, role, req.user));
  }));

  /* ---------- An organisation's own people ---------- */
  r.get("/org", sess.required, wrap(async (req, res) => {
    const org = req.user.orgId && (await store.orgs.findOne({ id: req.user.orgId }));
    if (!org) throw new ApiError(404, "no_org", "Your account isn't part of an organisation.");
    res.json({ org: publicOrg(org), role: req.user.orgRole || "member", batch: req.user.batch || "" });
  }));
  r.get("/org/members", coordinator, wrap(async (req, res) => res.json(await roster(req.org))));
  // A coordinator can add trainees only; coordinators are added by SkillRadius staff
  r.post("/org/invites", coordinator, wrap(async (req, res) => res.status(201).json(await invite(req.org, check.body(req).people, "member", req.user))));
  r.post("/org/invites/:id/cancel", coordinator, wrap(async (req, res) => {
    if (!(await store.invites.remove({ id: String(req.params.id), orgId: req.org.id }))) throw new ApiError(404, "not_found", "No such invitation.");
    res.json({ done: true });
  }));

  /* ---------- Accepting an invitation (no login yet) ---------- */
  const open = async (token) => {
    if (typeof token !== "string" || !/^[\w-]{20,100}$/.test(token)) throw invalid();
    const v = await store.invites.findOne({ tokenHash: sha256(token) });
    if (!v || v.expireAt < new Date()) throw invalid();
    const org = await store.orgs.findOne({ id: v.orgId }); if (!org) throw invalid();
    return { v, org };
  };
  r.get("/invites/:token", wrap(async (req, res) => {
    const { v, org } = await open(req.params.token), user = await store.users.findOne({ email: v.email });
    res.json({ org: publicOrg(org), email: v.email, name: v.name, role: v.orgRole, batch: v.batch || "", hasAccount: !!(user && user.verified) });
  }));
  r.post("/invites/:token/accept", wrap(async (req, res) => {
    const { v, org } = await open(req.params.token), b = check.body(req);
    let user = await store.users.findOne({ email: v.email });
    if (user && user.orgId && user.orgId !== org.id) throw new ApiError(409, "other_org", "This email already belongs to another organisation on SkillRadius. Contact support.");
    const membership = { orgId: org.id, orgRole: v.orgRole, batch: v.batch || "", orgJoinedAt: new Date() };
    if (user && user.verified) {
      // Someone who already has a SkillRadius account keeps their own password and logs in as usual
      if (!(await store.invites.remove({ id: v.id }))) throw invalid();
      await store.users.update({ id: user.id }, { set: membership });
      return res.json({ next: "login", email: user.email, org: publicOrg(org) });
    }
    const [first, ...rest] = v.name.split(/\s+/);
    const doc = { firstName: check.text(b.firstName ?? first, "firstName", { max: 60, message: "Enter your first name." }), lastName: check.text(b.lastName ?? (rest.join(" ") || first), "lastName", { max: 60, message: "Enter your last name." }), phone: check.phone(b.phone) };
    const pw = passwordProblem(b.password); if (pw) throw check.bad("password", pw);
    if (b.agree !== true) throw check.bad("agree", "Please accept the Terms and Privacy Policy to continue.");
    const passwordHash = await hashPassword(b.password);
    // Taking the invitation is the one-time step: if two requests race, only one gets past this line
    if (!(await store.invites.remove({ id: v.id }))) throw invalid();
    // The link reached this inbox, which proves the address, so no separate email code is needed
    if (user) user = await store.users.update({ id: user.id }, { set: { ...doc, passwordHash, verified: true, failed: 0, ...membership }, unset: ["lockUntil"] });
    else {
      for (let i = 0; !user; i++) {
        try { user = await store.users.insert({ id: newId(), ...doc, email: v.email, passwordHash, role: "learner", verified: true, refCode: refCode(doc.firstName), failed: 0, agreedAt: new Date(), createdAt: new Date(), ...membership }); }
        catch (e) { if (!(e instanceof DuplicateError) || i > 4) throw e; }
      }
    }
    await sess.start(res, user);
    res.status(201).json({ user: publicUser(user), org: publicOrg(org) });
  }));
  return r;
}
