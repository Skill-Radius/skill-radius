import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApi } from "./helpers.js";

let api, admin, lv, zd; // LogicVeda and Zidio, two organisations that must never see each other
const tokenFor = (email) => { const m = api.mails.filter((x) => x.to === email && x.name === "org-invite").pop(); return m && m.vars.invite_url.split("#t=")[1]; };
const join = async (email, extra = {}) => { const c = api.client(); const r = await c.post(`/invites/${tokenFor(email)}/accept`, { phone: "9876543210", password: "Train@2027", agree: true, ...extra }); return Object.assign(c, { joined: r }); };

before(async () => {
  api = await startApi();
  admin = await api.learner(900);
  await api.store.users.update({ email: admin.person.email }, { set: { role: "admin" } });
  lv = (await admin.post("/admin/orgs", { name: "LogicVeda Technologies" })).body.org;
  zd = (await admin.post("/admin/orgs", { name: "Zidio Development" })).body.org;
});
after(() => api.close());

test("only staff can create organisations, and names can't repeat", async () => {
  assert.equal(lv.slug, "logicveda-technologies"); assert.ok(lv.id && zd.id && lv.id !== zd.id);
  assert.equal((await admin.post("/admin/orgs", { name: "logicveda  technologies" })).status, 409);
  assert.equal((await admin.post("/admin/orgs", { name: "" })).body.error.field, "name");
  const learner = await api.learner(901);
  assert.equal((await learner.post("/admin/orgs", { name: "My Org" })).status, 403);
  assert.equal((await api.client().post("/admin/orgs", { name: "My Org" })).status, 401);
  assert.equal((await learner.get("/admin/orgs")).status, 403);
});

test("staff invite a coordinator, who joins by the emailed link without a separate email code", async () => {
  const r = await admin.post(`/admin/orgs/${lv.id}/invites`, { role: "coordinator", people: [{ name: "Meera Nair", email: "Meera@LogicVeda.in" }] });
  assert.equal(r.status, 201); assert.deepEqual(r.body.results, [{ row: 1, email: "meera@logicveda.in", status: "invited" }]);
  const mail = api.mails.at(-1); assert.equal(mail.name, "org-invite"); assert.equal(mail.vars.org_name, "LogicVeda Technologies"); assert.equal(mail.vars.role_line, "as a coordinator");
  assert.match(mail.vars.invite_url, /^https:\/\/skillradius\.in\/join\.html#t=[\w-]{40,}$/);
  // The link's token is never stored as it is
  const [saved] = await api.store.invites.find({ email: "meera@logicveda.in" }); assert.ok(!JSON.stringify(saved).includes(tokenFor("meera@logicveda.in")));
  const look = await api.client().get(`/invites/${tokenFor("meera@logicveda.in")}`);
  assert.deepEqual(look.body, { org: lv, email: "meera@logicveda.in", name: "Meera Nair", role: "coordinator", batch: "", hasAccount: false });
  const meera = await join("meera@logicveda.in");
  assert.equal(meera.joined.status, 201); assert.equal(meera.joined.body.user.orgId, lv.id); assert.equal(meera.joined.body.user.orgRole, "coordinator"); assert.equal(meera.joined.body.user.verified, true);
  assert.equal(meera.joined.body.user.firstName, "Meera"); assert.equal(meera.joined.body.user.lastName, "Nair");
  assert.deepEqual((await meera.get("/org")).body, { org: lv, role: "coordinator", batch: "" });
  // and can log in again later with the password they chose
  assert.equal((await api.client().post("/auth/login", { email: "meera@logicveda.in", password: "Train@2027" })).status, 200);
});

test("an invitation link works once, and bad or expired links are refused", async () => {
  await admin.post(`/admin/orgs/${lv.id}/invites`, { people: [{ name: "Once Only", email: "once@x.in" }, { name: "Late Comer", email: "late@x.in" }] });
  const t = tokenFor("once@x.in");
  assert.equal((await api.client().post(`/invites/${t}/accept`, { phone: "9876543210", password: "weak", agree: true })).body.error.field, "password");
  assert.equal((await api.client().post(`/invites/${t}/accept`, { phone: "9876543210", password: "Train@2027" })).body.error.field, "agree");
  assert.equal((await api.client().post(`/invites/${t}/accept`, { phone: "12", password: "Train@2027", agree: true })).body.error.field, "phone");
  // two people racing with the same link: one account, one success
  const both = await Promise.all([0, 1].map(() => api.client().post(`/invites/${t}/accept`, { phone: "9876543210", password: "Train@2027", agree: true })));
  assert.deepEqual(both.map((x) => x.status).sort(), [201, 404]);
  assert.equal(await api.store.users.count({ email: "once@x.in" }), 1);
  assert.equal((await api.client().get(`/invites/${t}`)).body.error.code, "invite_invalid");
  assert.equal((await api.client().get("/invites/not-a-real-token-at-all-0000")).status, 404);
  assert.equal((await api.client().get("/invites/x")).status, 404);
  await api.store.invites.update({ email: "late@x.in" }, { set: { expireAt: new Date(Date.now() - 1000) } });
  assert.equal((await api.client().post(`/invites/${tokenFor("late@x.in")}/accept`, { phone: "9876543210", password: "Train@2027", agree: true })).status, 404);
  assert.equal(await api.store.users.count({ email: "late@x.in" }), 0);
});

test("a coordinator invites trainees from a list, and each row gets its own answer", async () => {
  const meera = api.client(); await meera.post("/auth/login", { email: "meera@logicveda.in", password: "Train@2027" });
  const r = await meera.post("/org/invites", { people: [
    { name: "Ravi Kumar", email: "ravi@x.in", batch: "Web Development · January" },
    { name: "Sana Shaikh", email: "sana@x.in" },
    { name: "", email: "noname@x.in" },
    { name: "Bad Email", email: "nope" },
    { name: "Ravi Again", email: "RAVI@x.in" },
    { name: "Meera Nair", email: "meera@logicveda.in" },
    "junk"
  ] });
  assert.equal(r.status, 201); assert.equal(r.body.invited, 2);
  assert.deepEqual(r.body.results.map((x) => x.status), ["invited", "invited", "invalid", "invalid", "duplicate", "already_member", "invalid"]);
  assert.equal(api.mails.filter((m) => m.name === "org-invite" && m.to === "ravi@x.in").at(-1).vars.role_line, "to Web Development · January");
  // a coordinator can't hand out the coordinator role, whatever the request says
  await meera.post("/org/invites", { role: "coordinator", people: [{ name: "Sneaky", email: "sneaky@x.in" }] });
  assert.equal((await api.store.invites.findOne({ email: "sneaky@x.in" })).orgRole, "member");
  assert.equal((await meera.post("/org/invites", { people: [] })).body.error.field, "people");
  assert.equal((await meera.post("/org/invites", { people: Array.from({ length: 201 }, (_, i) => ({ name: "P", email: `p${i}@x.in` })) })).body.error.field, "people");
  const ravi = await join("ravi@x.in");
  assert.equal(ravi.joined.body.user.orgRole, "member");
  assert.deepEqual((await ravi.get("/org")).body, { org: lv, role: "member", batch: "Web Development · January" });
  const list = (await meera.get("/org/members")).body;
  assert.deepEqual(list.members.map((m) => m.email).sort(), ["meera@logicveda.in", "once@x.in", "ravi@x.in"]);
  assert.ok(list.invites.some((v) => v.email === "sana@x.in")); assert.ok(!list.invites.some((v) => v.email === "ravi@x.in"));
  assert.ok(!("passwordHash" in list.members[0]) && !("phone" in list.members[0]));
  // inviting someone again replaces the old link
  const old = tokenFor("sana@x.in"); await meera.post("/org/invites", { people: [{ name: "Sana Shaikh", email: "sana@x.in" }] });
  assert.notEqual(tokenFor("sana@x.in"), old); assert.equal((await api.client().get(`/invites/${old}`)).status, 404);
  const sana = list.invites.find((v) => v.email === "sana@x.in");
  assert.equal((await meera.post(`/org/invites/${sana.id}/cancel`)).status, 404); // that id was replaced
  const now = (await meera.get("/org/members")).body.invites.find((v) => v.email === "sana@x.in");
  assert.equal((await meera.post(`/org/invites/${now.id}/cancel`)).status, 200);
  assert.equal((await api.client().get(`/invites/${tokenFor("sana@x.in")}`)).status, 404);
});

test("organisations are kept apart", async () => {
  await admin.post(`/admin/orgs/${zd.id}/invites`, { role: "coordinator", people: [{ name: "Karan Shah", email: "karan@zidio.in" }] });
  const karan = await join("karan@zidio.in");
  await karan.post("/org/invites", { people: [{ name: "Zed Intern", email: "zed@x.in" }] });
  const zed = await join("zed@x.in");
  const meera = api.client(); await meera.post("/auth/login", { email: "meera@logicveda.in", password: "Train@2027" });
  // each coordinator sees only their own people
  const lvList = (await meera.get("/org/members")).body, zdList = (await karan.get("/org/members")).body;
  assert.equal(lvList.org.id, lv.id); assert.equal(zdList.org.id, zd.id);
  assert.deepEqual(zdList.members.map((m) => m.email).sort(), ["karan@zidio.in", "zed@x.in"]);
  assert.ok(!lvList.members.some((m) => /zidio|zed/.test(m.email))); assert.ok(!zdList.members.some((m) => /logicveda|ravi|once/.test(m.email)));
  // a member of one can't be pulled into the other
  assert.deepEqual((await karan.post("/org/invites", { people: [{ name: "Ravi Kumar", email: "ravi@x.in" }] })).body.results.map((x) => x.status), ["other_org"]);
  assert.equal(await api.store.invites.count({ email: "ravi@x.in" }), 0);
  // a coordinator can't cancel the other organisation's invitation, or reach it through the staff routes
  await meera.post("/org/invites", { people: [{ name: "Lv Pending", email: "lvpending@x.in" }] });
  const pending = (await meera.get("/org/members")).body.invites.find((v) => v.email === "lvpending@x.in");
  assert.equal((await karan.post(`/org/invites/${pending.id}/cancel`)).status, 404);
  assert.equal(await api.store.invites.count({ email: "lvpending@x.in" }), 1);
  assert.equal((await karan.get(`/admin/orgs/${lv.id}/members`)).status, 403);
  assert.equal((await karan.post(`/admin/orgs/${lv.id}/invites`, { people: [{ name: "X", email: "x@x.in" }] })).status, 403);
  // trainees and ordinary learners can't see anyone's list
  assert.equal((await zed.get("/org/members")).status, 403); assert.equal((await zed.post("/org/invites", { people: [{ name: "X", email: "x2@x.in" }] })).status, 403);
  const outsider = await api.learner(902);
  assert.equal((await outsider.get("/org/members")).status, 403); assert.equal((await outsider.get("/org")).body.error.code, "no_org");
  assert.equal((await api.client().get("/org/members")).status, 401); assert.equal((await api.client().get("/org")).status, 401);
  // staff see every organisation
  const all = (await admin.get("/admin/orgs")).body.orgs;
  assert.deepEqual(all.map((o) => [o.name, o.members, o.coordinators]), [["LogicVeda Technologies", 3, 1], ["Zidio Development", 2, 1]]);
  assert.equal((await admin.get(`/admin/orgs/${zd.id}/members`)).body.members.length, 2);
  assert.equal((await admin.get("/admin/orgs/nope/members")).status, 404);
});

test("someone who already has an account keeps their password and is added after they accept", async () => {
  const solo = await api.learner(903);
  await admin.post(`/admin/orgs/${zd.id}/invites`, { people: [{ name: "Asha Rao", email: solo.person.email, batch: "Java · February" }] });
  const look = await api.client().get(`/invites/${tokenFor(solo.person.email)}`); assert.equal(look.body.hasAccount, true);
  // before accepting, nothing has changed
  assert.equal((await solo.get("/org")).status, 404);
  const r = await api.client().post(`/invites/${tokenFor(solo.person.email)}/accept`, { password: "Hijack@2027", phone: "9876543210", agree: true });
  assert.equal(r.status, 200); assert.equal(r.body.next, "login"); assert.equal(r.setCookie, ""); // no login is handed out by the link
  assert.equal((await api.client().post("/auth/login", { email: solo.person.email, password: "Hijack@2027" })).status, 401);
  assert.equal((await api.client().post("/auth/login", { email: solo.person.email, password: solo.person.password })).status, 200);
  assert.deepEqual((await solo.get("/org")).body, { org: zd, role: "member", batch: "Java · February" });
  // staff can later make an existing member a coordinator
  const up = await admin.post(`/admin/orgs/${zd.id}/invites`, { role: "coordinator", people: [{ name: "Asha Rao", email: solo.person.email }] });
  assert.deepEqual(up.body.results.map((x) => x.status), ["promoted"]); assert.equal((await solo.get("/org")).body.role, "coordinator");
});

test("the login answer says which organisation an account belongs to", async () => {
  const c = api.client(), r = await c.post("/auth/login", { email: "ravi@x.in", password: "Train@2027" });
  assert.equal(r.body.user.orgId, lv.id); assert.equal(r.body.user.orgRole, "member");
  const plain = await api.learner(904); const me = (await plain.get("/auth/me")).body.user;
  assert.equal(me.orgId, null); assert.equal(me.orgRole, null);
});
