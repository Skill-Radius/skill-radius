import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { startApi } from "./helpers.js";

let api; before(async () => { api = await startApi({ env: { MAIL_TEAM: "team@skillradius.in" } }); }); after(() => api.close());
const college = { type: "college", name: "Asha Rao", role: "Placement officer", organisation: "ABC College", city: "Pune", email: "Asha@ABC.edu", phone: "98765 43210", size: "41–120", message: "60 third-year CSE students, June", consent: true };

test("a website form is saved and the team is told", async () => {
  const r = await api.client().post("/leads", college);
  assert.equal(r.status, 201); assert.match(r.body.id, /^L[0-9A-Z]+$/);
  const [lead] = await api.store.leads.find({ type: "college" });
  assert.equal(lead.status, "New"); assert.equal(lead.email, "asha@abc.edu"); assert.equal(lead.data.phone, "9876543210"); assert.equal(lead.data.organisation, "ABC College"); assert.equal(lead.data.consent, true);
  const note = api.mails.at(-1); assert.equal(note.to, "team"); assert.match(note.subject, /college request from Asha Rao/);
});

test("forms are checked before saving", async () => {
  const c = api.client(), n = await api.store.leads.count();
  assert.equal((await c.post("/leads", { ...college, type: "hack" })).body.error.field, "type");
  assert.equal((await c.post("/leads", { ...college, email: "nope" })).body.error.field, "email");
  assert.equal((await c.post("/leads", { ...college, phone: "123" })).body.error.field, "phone");
  assert.equal((await c.post("/leads", { ...college, name: "" })).body.error.field, "name");
  assert.equal((await c.post("/leads", { ...college, message: "x".repeat(3001) })).body.error.field, "message");
  assert.equal((await c.post("/leads", Object.fromEntries([["type", "contact"], ["name", "A B"], ["email", "a@b.in"], ...Array.from({ length: 30 }, (_, i) => ["f" + i, "x"])]))).status, 400);
  assert.equal((await c.post("/leads", "[1,2]")).status, 400);
  assert.equal(await api.store.leads.count(), n);
});

test("odd field names and nested values are dropped, not stored", async () => {
  await api.client().post("/leads", { type: "contact", name: "A B", email: "odd@b.in", "$where": "1", "a.b": "x", status: "Closed", nested: { $gt: "" }, list: [1], __proto__: { x: 1 } });
  const [lead] = await api.store.leads.find({ email: "odd@b.in" });
  assert.deepEqual(Object.keys(lead.data).sort(), ["email", "name", "status"]); assert.equal(lead.status, "New", "a visitor can't set the staff status");
});

test("the hidden field catches programs that fill in everything", async () => {
  const n = await api.store.leads.count(), r = await api.client().post("/leads", { ...college, website: "http://spam.example" });
  assert.equal(r.status, 201); assert.equal(await api.store.leads.count(), n);
});

test("newsletter: an email and nothing else, saved once", async () => {
  const c = api.client(), n = api.mails.length;
  assert.equal((await c.post("/leads", { type: "newsletter", email: "News@Example.com" })).status, 201);
  assert.equal((await c.post("/leads", { type: "newsletter", email: "news@example.com" })).body.already, true);
  assert.equal(await api.store.leads.count({ type: "newsletter" }), 1); assert.equal(api.mails.length, n, "no team email for each sign-up");
});

test("only admins read and update requests", async () => {
  const learner = await api.learner(1);
  assert.equal((await api.client().get("/admin/leads")).status, 401);
  assert.equal((await learner.get("/admin/leads")).status, 403);
  await api.store.users.update({ email: learner.person.email }, { set: { role: "admin" } });
  const list = await learner.get("/admin/leads?type=college");
  assert.equal(list.status, 200); assert.equal(list.body.leads.length, 1); assert.equal(list.body.leads[0].organisation, "ABC College");
  const id = list.body.leads[0].id;
  assert.equal((await learner.patch("/admin/leads/" + id, { status: "Bogus" })).status, 400);
  assert.equal((await learner.patch("/admin/leads/" + id, { status: "Contacted" })).body.status, "Contacted");
  assert.equal((await learner.patch("/admin/leads/NOPE", { status: "Contacted" })).status, 404);
});
