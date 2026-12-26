import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApi } from "./helpers.js";
import { signToken } from "../src/lib/secure.js";

let api, admin, lv, zd, lvKey, zdKey, n = 0;
const now = () => Math.floor(Date.now() / 1000);
// What the partner's server does for the person logged in there
const link = (key, who, extra = {}) => signToken(key, { sub: who.id, email: who.email, name: who.name, iat: now(), exp: now() + 300, jti: `link-${++n}-${Date.now()}`, ...extra });
const ravi = { id: "lv-1001", email: "ravi@example.com", name: "Ravi Kumar" };

before(async () => {
  api = await startApi();
  admin = await api.learner(950);
  await api.store.users.update({ email: admin.person.email }, { set: { role: "admin" } });
  lv = (await admin.post("/admin/orgs", { name: "LogicVeda" })).body.org;
  zd = (await admin.post("/admin/orgs", { name: "Zidio" })).body.org;
});
after(() => api.close());

test("connect is off until staff make a key; only staff can; the key is shown once and not stored as it is", async () => {
  assert.equal((await api.client().post("/connect", { org: "logicveda", token: "x.y.z" })).body.error.code, "connect_off");
  assert.equal((await api.client().post(`/admin/orgs/${lv.id}/connect-key`, {})).status, 401);
  assert.equal((await (await api.learner(951)).post(`/admin/orgs/${lv.id}/connect-key`, {})).status, 403);
  const r = await admin.post(`/admin/orgs/${lv.id}/connect-key`, {});
  assert.equal(r.status, 201); assert.match(r.body.key, /^[\w-]{40,}$/); assert.equal(r.body.link, "https://skillradius.in/connect.html#o=logicveda&t=");
  lvKey = r.body.key; zdKey = (await admin.post(`/admin/orgs/${zd.id}/connect-key`, {})).body.key;
  const saved = await api.store.orgs.findOne({ id: lv.id }); assert.ok(saved.connectKey && !JSON.stringify(saved).includes(lvKey));
  const list = (await admin.get("/admin/orgs")).body.orgs; assert.equal(list.find((o) => o.id === lv.id).connect, true);
  assert.ok(!JSON.stringify(list).includes(lvKey));
});

test("a new person is shown who they join as, accepts the Terms, and is in as a trainee of that organisation", async () => {
  const c = api.client(), t = link(lvKey, ravi, { batch: "Web Development · January" });
  const look = await c.post("/connect", { org: "logicveda", token: t });
  assert.deepEqual(look.body, { next: "confirm", email: "ravi@example.com", name: "Ravi Kumar", batch: "Web Development · January", org: lv });
  assert.equal(await api.store.users.findOne({ email: "ravi@example.com" }), null);
  const r = await c.post("/connect", { org: "logicveda", token: t, agree: true });
  assert.equal(r.status, 201); assert.equal(r.body.next, "enter"); assert.equal(r.body.user.orgId, lv.id); assert.equal(r.body.user.orgRole, "member"); assert.equal(r.body.user.verified, true); assert.equal(r.body.user.role, "learner");
  assert.deepEqual((await c.get("/org")).body, { org: lv, role: "member", batch: "Web Development · January" });
  assert.equal((await c.get("/org/members")).status, 403);
  // the same link can't be used again, by anyone
  assert.equal((await api.client().post("/connect", { org: "logicveda", token: t, agree: true })).body.error.code, "connect_invalid");
});

test("coming back from the partner goes straight in, and a new batch name is picked up", async () => {
  const c = api.client(), r = await c.post("/connect", { org: "logicveda", token: link(lvKey, { ...ravi, email: "ravi.new@example.com" }, { batch: "Web Development · February" }) });
  assert.equal(r.status, 200); assert.equal(r.body.next, "enter"); assert.equal(r.body.user.email, "ravi@example.com"); // known by the partner's id, not by a changed email
  assert.equal((await c.get("/org")).body.batch, "Web Development · February");
  assert.equal(await api.store.users.count({ orgId: lv.id }), 1);
});

test("links that are forged, old, too long-lived, for another organisation or missing details are refused", async () => {
  const c = api.client(), post = (token, org = "logicveda") => c.post("/connect", { org, token, agree: true }), who = { id: "lv-2", email: "x@example.com", name: "X Y" };
  const refused = async (t, org) => assert.equal((await post(t, org)).body.error.code, "connect_invalid");
  await refused(link("some-other-key-some-other-key-some-other", who));
  await refused(link(zdKey, who)); // Zidio's key can't make LogicVeda people
  await refused(link(lvKey, who, { iat: now() - 900, exp: now() - 600 }));
  await refused(link(lvKey, who, { exp: now() + 86400 }));
  await refused(link(lvKey, who, { iat: now() + 3600, exp: now() + 3700 }));
  await refused(link(lvKey, who, { jti: undefined }));
  await refused(link(lvKey, { ...who, email: "nope" }));
  await refused(link(lvKey, { ...who, id: "" }));
  await refused(link(lvKey, who) + "x"); await refused("a.b"); await refused(12345);
  // "alg: none" and a tampered payload
  const [h, , sig] = link(lvKey, who).split("."), body = Buffer.from(JSON.stringify({ sub: "lv-2", email: "admin@skillradius.in", name: "A", iat: now(), exp: now() + 300, jti: "tamper-12345" })).toString("base64url");
  await refused(`${h}.${body}.${sig}`); await refused(`${Buffer.from('{"alg":"none"}').toString("base64url")}.${body}.`);
  assert.equal((await post(link(lvKey, who), "nobody")).body.error.code, "connect_off");
  assert.equal(await api.store.users.findOne({ email: "x@example.com" }), null);
});

test("an account that already exists here is never opened by a link: its owner logs in once and it is linked", async () => {
  const sana = await api.learner(952), who = { id: "lv-3003", email: sana.person.email, name: "Sana Shaikh" };
  const stranger = api.client(), r = await stranger.post("/connect", { org: "logicveda", token: link(lvKey, who), agree: true });
  assert.deepEqual(r.body, { next: "login", email: sana.person.email, org: lv });
  assert.equal((await stranger.get("/auth/me")).status, 401);
  assert.equal((await api.store.users.findOne({ email: sana.person.email })).orgId, undefined);
  // someone else who is logged in can't link it either
  const other = await api.learner(953);
  assert.equal((await other.post("/connect", { org: "logicveda", token: link(lvKey, who), agree: true })).body.next, "login");
  // the owner, logged in, is linked; after that the link alone is enough
  const linked = await sana.post("/connect", { org: "logicveda", token: link(lvKey, who) });
  assert.equal(linked.body.next, "enter"); assert.equal(linked.body.user.orgId, lv.id); assert.equal(linked.body.user.orgRole, "member");
  const again = api.client(); assert.equal((await again.post("/connect", { org: "logicveda", token: link(lvKey, who) })).body.next, "enter");
  assert.equal((await again.get("/auth/me")).status, 200);
  // and their password still works
  assert.equal((await api.client().post("/auth/login", { email: sana.person.email, password: sana.person.password })).status, 200);
});

test("a link can't make staff or a coordinator, can't take a person from another organisation, and an admin's account isn't opened", async () => {
  const c = api.client(), r = await c.post("/connect", { org: "zidio", token: link(zdKey, { id: "zd-1", email: "boss@example.com", name: "Big Boss" }, { role: "admin", orgRole: "coordinator" }), agree: true });
  assert.equal(r.body.user.role, "learner"); assert.equal(r.body.user.orgRole, "member");
  assert.equal((await api.client().post("/connect", { org: "zidio", token: link(zdKey, { id: "zd-2", email: "ravi@example.com", name: "Ravi" }), agree: true })).body.error.code, "other_org");
  assert.equal((await api.client().post("/connect", { org: "zidio", token: link(zdKey, { id: "zd-3", email: admin.person.email, name: "Admin" }), agree: true })).body.next, "login");
});

test("a half-made sign-up with the same email doesn't keep its password", async () => {
  const squatter = api.client();
  await squatter.post("/auth/signup", { firstName: "Not", lastName: "Me", email: "imran@example.com", phone: "9876543210", password: "Squat@2027", agree: true });
  const r = await api.client().post("/connect", { org: "logicveda", token: link(lvKey, { id: "lv-4", email: "imran@example.com", name: "Imran Ali" }), agree: true });
  assert.equal(r.status, 201); assert.equal(r.body.user.firstName, "Imran");
  assert.notEqual((await api.client().post("/auth/login", { email: "imran@example.com", password: "Squat@2027" })).status, 200);
});

test("a new key replaces the old one, and turning connect off stops every link", async () => {
  const old = lvKey; lvKey = (await admin.post(`/admin/orgs/${lv.id}/connect-key`, {})).body.key;
  assert.equal((await api.client().post("/connect", { org: "logicveda", token: link(old, ravi) })).body.error.code, "connect_invalid");
  assert.equal((await api.client().post("/connect", { org: "logicveda", token: link(lvKey, ravi) })).body.next, "enter");
  assert.equal((await admin.post(`/admin/orgs/${lv.id}/connect-key/off`, {})).body.done, true);
  assert.equal((await api.client().post("/connect", { org: "logicveda", token: link(lvKey, ravi) })).body.error.code, "connect_off");
  assert.equal((await admin.get("/admin/orgs")).body.orgs.find((o) => o.id === lv.id).connect, false);
});
