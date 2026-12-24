// What the API relies on from a store. Run against the in-memory store by `npm test`
// and against the real database by `npm run check-db`.
import { DuplicateError } from "../src/store/schema.js";

export const storeChecks = (assert) => ({
  "insert, find, update with set / inc / unset, remove": async (s) => {
    const at = new Date("2026-01-02T03:04:05Z");
    await s.users.insert({ id: "u1", email: "a@x.in", failed: 0, createdAt: at });
    const u = await s.users.findOne({ email: "a@x.in" });
    assert.equal(u.id, "u1"); assert.ok(u.createdAt instanceof Date); assert.equal(u.createdAt.getTime(), at.getTime());
    assert.equal(await s.users.findOne({ email: "none@x.in" }), null);
    assert.equal((await s.users.update({ id: "u1" }, { inc: { failed: 1 }, set: { lockUntil: at } })).failed, 1);
    const v = await s.users.update({ id: "u1" }, { inc: { failed: 2 }, unset: ["lockUntil"] });
    assert.equal(v.failed, 3); assert.equal("lockUntil" in v, false); assert.equal(v.email, "a@x.in");
    assert.equal(await s.users.update({ id: "nobody" }, { set: { failed: 9 } }), null);
    assert.equal(await s.users.count({ email: "a@x.in" }), 1);
    assert.equal(await s.users.remove({ id: "u1" }), 1); assert.equal(await s.users.count(), 0);
  },
  "a second account with the same email is refused": async (s) => {
    await s.users.insert({ id: "u2", email: "b@x.in" });
    await assert.rejects(s.users.insert({ id: "u3", email: "b@x.in" }), DuplicateError);
    await assert.rejects(s.users.insert({ id: "u2", email: "other@x.in" }), DuplicateError);
    await s.users.insert({ id: "u4", email: "c@x.in" });
    await assert.rejects(s.users.update({ id: "u4" }, { set: { email: "b@x.in" } }), DuplicateError);
  },
  "optional unique fields may be empty on many documents": async (s) => {
    await s.orders.insert({ id: "o1", orderId: "A", userId: "u" }); await s.orders.insert({ id: "o2", orderId: "B", userId: "u" });
    await s.orders.update({ orderId: "A" }, { set: { rzpOrderId: "order_1" } });
    await assert.rejects(s.orders.update({ orderId: "B" }, { set: { rzpOrderId: "order_1" } }), DuplicateError);
  },
  "one learner is enrolled in a program once": async (s) => {
    await s.enrollments.insert({ id: "e1", userId: "u", kind: "courses", ref: "react" });
    await assert.rejects(s.enrollments.insert({ id: "e2", userId: "u", kind: "courses", ref: "react" }), DuplicateError);
    await s.enrollments.insert({ id: "e3", userId: "u", kind: "certs", ref: "react" });
    await s.enrollments.insert({ id: "e4", userId: "v", kind: "courses", ref: "react" });
    assert.equal(await s.enrollments.count({ kind: "courses", ref: "react" }), 2);
  },
  "only one of two racing updates wins": async (s) => {
    await s.orders.insert({ id: "o9", orderId: "R", userId: "u", paid: false });
    const done = await Promise.all([1, 2, 3].map(() => s.orders.update({ orderId: "R", paid: false }, { set: { paid: true } })));
    assert.equal(done.filter(Boolean).length, 1);
  },
  "find sorts and limits": async (s) => {
    for (const [i, d] of ["2026-01-03", "2026-01-01", "2026-01-02"].entries()) await s.leads.insert({ id: "l" + i, type: "contact", createdAt: new Date(d) });
    const got = await s.leads.find({ type: "contact" }, { sort: "createdAt", desc: true, limit: 2 });
    assert.deepEqual(got.map((x) => x.id), ["l0", "l2"]);
  }
});
