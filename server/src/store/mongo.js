// MongoDB store. Plain collections through the Mongoose connection; requests are checked in the routes.
// Filters are simple "field equals value" matches, so this file and store/memory.js stay in step.
import mongoose from "mongoose";
import { COLLECTIONS, DuplicateError } from "./schema.js";

const toDb = ({ id, ...rest }) => (id === undefined ? rest : { _id: id, ...rest });
const fromDb = (d) => { if (!d) return null; const { _id, ...rest } = d; return { id: _id, ...rest }; };

export function mongoStore(prefix = "") {
  const col = (name) => {
    const c = () => mongoose.connection.collection(prefix + name);
    const dup = (e) => { if (e && e.code === 11000) throw new DuplicateError(name); throw e; };
    return {
      async insert(doc) { if (!doc.id) throw new Error("id is required"); await c().insertOne(toDb(doc)).catch(dup); return doc; },
      async findOne(filter) { return fromDb(await c().findOne(toDb(filter))); },
      async find(filter = {}, { sort, desc, limit } = {}) { let q = c().find(toDb(filter)); if (sort) q = q.sort({ [sort]: desc ? -1 : 1 }); if (limit) q = q.limit(limit); return (await q.toArray()).map(fromDb); },
      async update(filter, { set = {}, inc = {}, unset = [] }) {
        const ops = {}; if (Object.keys(set).length) ops.$set = set; if (Object.keys(inc).length) ops.$inc = inc; if (unset.length) ops.$unset = Object.fromEntries(unset.map((k) => [k, ""]));
        return fromDb(await c().findOneAndUpdate(toDb(filter), ops, { returnDocument: "after" }).catch(dup));
      },
      async remove(filter) { return (await c().deleteMany(toDb(filter))).deletedCount; },
      async count(filter = {}) { return c().countDocuments(toDb(filter)); }
    };
  };
  const cols = Object.fromEntries(Object.keys(COLLECTIONS).map((n) => [n, col(n)]));
  return {
    kind: "mongo", ready: () => mongoose.connection.readyState === 1, ...cols,
    // Run once after connecting. Safe to repeat.
    async ensureIndexes() {
      for (const [name, def] of Object.entries(COLLECTIONS)) {
        const c = mongoose.connection.collection(prefix + name);
        // "Only when the fields are set", so many documents may leave an optional unique field empty
        for (const keys of def.unique || []) await c.createIndex(Object.fromEntries(keys.map((k) => [k, 1])), { unique: true, partialFilterExpression: Object.fromEntries(keys.map((k) => [k, { $exists: true }])) });
        for (const keys of def.index || []) await c.createIndex(Object.fromEntries(keys.map((k) => [k, 1])));
        if (def.ttl) await c.createIndex({ [def.ttl]: 1 }, { expireAfterSeconds: 0 });
      }
    },
    async drop() { for (const name of Object.keys(COLLECTIONS)) await mongoose.connection.collection(prefix + name).drop().catch(() => {}); }
  };
}
