import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { health } from "./routes/health.js";
import { authRoutes } from "./routes/auth.js";
import { leadRoutes } from "./routes/leads.js";
import { orderRoutes } from "./routes/orders.js";
import { orgRoutes } from "./routes/orgs.js";
import { connectRoutes } from "./routes/connect.js";
import { sessions } from "./middleware/session.js";
import { ApiError, notFound, errorHandler } from "./middleware/errors.js";
import { memoryStore } from "./store/memory.js";
import { createMailer } from "./lib/mail.js";
import { createRazorpay } from "./lib/razorpay.js";
import { loadCatalog } from "./lib/catalog.js";

// Everything the routes use can be swapped, which is how the tests run without a database, mail or Razorpay.
export function createApp(config, deps = {}) {
  const log = deps.log || console, store = deps.store || memoryStore();
  const mailer = deps.mailer || createMailer(config.mail, log), razorpay = deps.razorpay || createRazorpay(config.razorpay);
  const catalog = deps.catalog || loadCatalog(), sess = sessions(config, store);
  const limit = (perMinute) => deps.limits === false ? (_q, _s, next) => next() : rateLimit({ windowMs: 60_000, limit: perMinute, standardHeaders: "draft-7", legacyHeaders: false, message: { error: { code: "rate_limited", message: "Too many requests. Please try again in a minute." } } });
  const ctx = { config, store, mailer, razorpay, catalog, sess, log };

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1); // Render sits in front of the app; needed for correct client IPs

  app.use(helmet());
  app.use(health);
  const orders = orderRoutes(ctx);
  app.use(orders.webhook); // server-to-server and signed, so it sits outside CORS and the JSON parser

  app.use(cors({
    origin(origin, cb) {
      // No Origin header: server-to-server calls, health checks, curl.
      if (!origin || config.corsOrigins.includes(origin)) return cb(null, true);
      cb(new Error("cors_blocked"));
    },
    credentials: true,
    maxAge: 600
  }));
  app.use(express.json({ limit: "100kb" }));

  const api = express.Router();
  // Per internet address, per minute. A college lab or office shares one address, so these are generous;
  // guessing is stopped per account instead (wrong-password lockout, code tries, wait between codes).
  api.use(limit(600));
  api.get("/", (_req, res) => res.json({ name: "SkillRadius API", version: "v1", payments: razorpay.enabled }));
  // Everything below reads or writes data
  api.use((_req, _res, next) => next(store.ready() ? undefined : new ApiError(503, "db_unavailable", "The service is starting up. Please try again in a moment.")));
  api.use(sess.load);
  const authLimit = limit(60);
  api.use("/auth", (req, res, next) => (req.method === "GET" ? next() : authLimit(req, res, next)), authRoutes(ctx));
  api.post("/leads", limit(10));
  api.use(leadRoutes(ctx));
  api.use(orders.router);
  // Invitations send email, so sending them and trying invitation links are both limited per address
  api.post(["/org/invites", "/admin/orgs/:id/invites"], limit(10));
  api.use("/invites", limit(60));
  api.post("/connect", limit(30));
  api.post("/admin/orgs/:id/connect-key", limit(10));
  api.use(connectRoutes(ctx));
  api.use(orgRoutes(ctx));
  app.use("/api/v1", api);

  app.use(notFound);
  app.use(errorHandler(config.isProd, log));
  return app;
}
