// Runs the store against the real database, in throwaway collections:  npm run check-db
// Use it once after setting MONGODB_URI, before taking real sign-ups.
import assert from "node:assert/strict";
import { loadConfig } from "../src/config.js";
import { connectDb, closeDb } from "../src/db.js";
import { mongoStore } from "../src/store/mongo.js";
import { storeChecks } from "../test/store-checks.js";

const config = loadConfig(), quiet = { info() {}, warn() {}, error: console.error };
if (!(await connectDb(config.mongoUri, quiet))) { console.error("Could not connect. Is MONGODB_URI set?"); process.exit(1); }
const store = mongoStore("zz_check_" + Date.now().toString(36) + "_");
let failed = 0;
try {
  await store.ensureIndexes();
  for (const [name, fn] of Object.entries(storeChecks(assert))) { try { await fn(store); console.log("ok   ", name); } catch (e) { failed++; console.log("FAIL ", name, "\n     ", e.message); } }
} finally { await store.drop(); await closeDb(); }
console.log(failed ? `${failed} check(s) failed.` : "The database works with the API.");
process.exit(failed ? 1 : 0);
