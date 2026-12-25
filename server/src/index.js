import { loadConfig } from "./config.js";
import { createApp } from "./app.js";
import { connectDbWithRetry, closeDb } from "./db.js";
import { mongoStore } from "./store/mongo.js";
import { memoryStore } from "./store/memory.js";

const config = loadConfig();
// No database set on your own computer: keep everything in memory so the site can be tried end to end.
const local = !config.mongoUri && !config.isProd;
if (local) console.warn("[api] MONGODB_URI is not set: using a temporary in-memory store. Everything is lost when the API stops.");
const store = local ? memoryStore() : mongoStore();
const app = createApp(config, { store });

const server = app.listen(config.port, () => console.info(`[api] listening on port ${config.port} (${config.nodeEnv})`));
if (!local) connectDbWithRetry(config.mongoUri).then((ok) => ok && store.ensureIndexes()).then((done) => done !== false && config.mongoUri && console.info("[db] indexes ready")).catch((e) => console.error("[db] could not prepare indexes:", e.message));

// Finish in-flight requests before Render stops the instance on a redeploy.
const shutdown = (signal) => {
  console.info(`[api] ${signal} received, shutting down`);
  server.close(async () => { await closeDb(); process.exit(0); });
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
