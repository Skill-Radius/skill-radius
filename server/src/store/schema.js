// Collections and their unique keys, shared by the MongoDB store and the in-memory store used in tests.
// Every document has a string `id`. `expireAt` (a Date) lets MongoDB clear old codes and sessions by itself.
export const COLLECTIONS = {
  users: { unique: [["email"], ["refCode"]], index: [["orgId"], ["orgId", "extId"]] },
  // Organisations that train their people on SkillRadius (a company, a college). Each keeps its own members.
  orgs: { unique: [["slug"]] },
  // An emailed invitation to join one organisation. Only the hash of the link's token is stored.
  invites: { unique: [["tokenHash"], ["orgId", "email"]], index: [["orgId"]], ttl: "expireAt" },
  // One row per connect link already used, so a link from a partner platform works once
  connectUses: { unique: [["orgId", "jti"]], ttl: "expireAt" },
  sessions: { unique: [["tokenHash"]], ttl: "expireAt" },
  codes: { unique: [["key"]], ttl: "expireAt" },
  leads: { index: [["type"], ["createdAt"]] },
  orders: { unique: [["orderId"], ["rzpOrderId"]], index: [["userId"]] },
  enrollments: { unique: [["userId", "kind", "ref"]], index: [["kind", "ref"]] }
};

export class DuplicateError extends Error { constructor(collection) { super(`duplicate in ${collection}`); this.collection = collection; } }
