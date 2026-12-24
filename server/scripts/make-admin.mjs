// Gives an existing, verified account the admin role:  npm run make-admin -- someone@skillradius.in
import { loadConfig } from "../src/config.js";
import { connectDb, closeDb } from "../src/db.js";
import { mongoStore } from "../src/store/mongo.js";

const email = String(process.argv[2] || "").trim().toLowerCase();
if (!email) { console.error("Usage: npm run make-admin -- <email>"); process.exit(1); }
const config = loadConfig(), quiet = { info() {}, warn() {}, error: console.error };
if (!(await connectDb(config.mongoUri, quiet))) { console.error("Could not connect. Is MONGODB_URI set?"); process.exit(1); }
const u = await mongoStore().users.update({ email, verified: true }, { set: { role: "admin" } });
console.log(u ? `${email} is now an admin.` : `No verified account found for ${email}. Sign up on the website first.`);
await closeDb(); process.exit(u ? 0 : 1);
