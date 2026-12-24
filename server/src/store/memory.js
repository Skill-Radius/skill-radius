// In-memory store: used by the tests, and by `npm run dev` when no database is set.
// Same behaviour as store/mongo.js, including unique keys and one-at-a-time updates.
import { COLLECTIONS, DuplicateError } from "./schema.js";

const same = (a, b) => (a instanceof Date && b instanceof Date ? a.getTime() === b.getTime() : a === b);
const match = (doc, filter) => Object.entries(filter).every(([k, v]) => same(doc[k], v));
const copy = (d) => (d == null ? d : structuredClone(d));

export function memoryStore() {
  const data = Object.fromEntries(Object.keys(COLLECTIONS).map((n) => [n, []]));
  const clash = (name, doc, self) => (COLLECTIONS[name].unique || []).some((keys) => keys.every((k) => doc[k] != null) && data[name].some((o) => o !== self && keys.every((k) => same(o[k], doc[k]))));
  const col = (name) => ({
    async insert(doc) { if (!doc.id) throw new Error("id is required"); if (data[name].some((o) => o.id === doc.id) || clash(name, doc)) throw new DuplicateError(name); data[name].push(copy(doc)); return copy(doc); },
    async findOne(filter) { return copy(data[name].find((d) => match(d, filter))) || null; },
    async find(filter = {}, { sort, desc, limit } = {}) { let out = data[name].filter((d) => match(d, filter)); if (sort) out = out.slice().sort((a, b) => (a[sort] > b[sort] ? 1 : a[sort] < b[sort] ? -1 : 0) * (desc ? -1 : 1)); return copy(limit ? out.slice(0, limit) : out); },
    async update(filter, { set = {}, inc = {}, unset = [] }) {
      const d = data[name].find((x) => match(x, filter)); if (!d) return null;
      const next = { ...d, ...copy(set) }; for (const [k, n] of Object.entries(inc)) next[k] = (next[k] || 0) + n; for (const k of unset) delete next[k];
      if (clash(name, next, d)) throw new DuplicateError(name);
      Object.keys(d).forEach((k) => delete d[k]); Object.assign(d, next); return copy(d);
    },
    async remove(filter) { const before = data[name].length; data[name] = data[name].filter((d) => !match(d, filter)); return before - data[name].length; },
    async count(filter = {}) { return data[name].filter((d) => match(d, filter)).length; }
  });
  const cols = Object.fromEntries(Object.keys(COLLECTIONS).map((n) => [n, col(n)]));
  return { kind: "memory", ready: () => true, ...cols };
}
