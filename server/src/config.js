// Reads and checks settings from environment variables once, at start-up.
// Anything secret (database password, keys) lives only in the environment, never in this repo.
import { randomBytes } from "node:crypto";

const list = (v) => String(v || "").split(",").map((s) => s.trim()).filter(Boolean);

export function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || "development", isProd = nodeEnv === "production";
  const port = Number(env.PORT || 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error(`PORT must be a number between 1 and 65535, got "${env.PORT}"`);

  const mongoUri = (env.MONGODB_URI || "").trim();
  if (mongoUri && !/^mongodb(\+srv)?:\/\//.test(mongoUri)) throw new Error("MONGODB_URI must start with mongodb:// or mongodb+srv://");

  const corsOrigins = list(env.CORS_ORIGINS);
  if (!corsOrigins.length) corsOrigins.push("https://skillradius.in", "https://www.skillradius.in");
  if (!isProd) corsOrigins.push("http://localhost:8080", "http://localhost:8765");

  // Signs login codes and reset links. Sessions survive a restart only if this stays the same.
  let sessionSecret = (env.SESSION_SECRET || "").trim();
  if (sessionSecret && sessionSecret.length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  if (!sessionSecret && isProd && mongoUri) throw new Error("SESSION_SECRET is required in production");
  if (!sessionSecret) sessionSecret = randomBytes(32).toString("hex");

  const razorpay = { keyId: (env.RAZORPAY_KEY_ID || "").trim(), keySecret: (env.RAZORPAY_KEY_SECRET || "").trim(), webhookSecret: (env.RAZORPAY_WEBHOOK_SECRET || "").trim(), // Only local work and tests may point at a stand-in for Razorpay
    api: ((!isProd && env.RAZORPAY_API) || "https://api.razorpay.com").replace(/\/$/, "") };
  if (!!razorpay.keyId !== !!razorpay.keySecret) throw new Error("Set both RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET, or neither");

  const smtpUrl = (env.SMTP_URL || "").trim();
  if (smtpUrl && !/^smtps?:\/\//.test(smtpUrl)) throw new Error("SMTP_URL must start with smtp:// or smtps://");
  // Amazon SES and most others: host, user and password as separate values, so odd characters in the password are safe
  const smtp = { host: (env.SMTP_HOST || "").trim(), port: Number(env.SMTP_PORT || 465), user: (env.SMTP_USER || "").trim(), pass: env.SMTP_PASS || "" };
  if (smtp.host && (!smtp.user || !smtp.pass)) throw new Error("SMTP_HOST needs SMTP_USER and SMTP_PASS too");
  if (smtp.host && ![465, 587, 2465, 2587].includes(smtp.port)) throw new Error("SMTP_PORT must be 465 or 587");

  return Object.freeze({
    nodeEnv, isProd, port, mongoUri, corsOrigins: [...new Set(corsOrigins)], sessionSecret,
    siteUrl: (env.SITE_URL || "https://skillradius.in").replace(/\/$/, ""),
    razorpay: Object.freeze(razorpay),
    mail: Object.freeze({ smtpUrl, smtp: smtp.host ? Object.freeze(smtp) : null, from: env.MAIL_FROM || "SkillRadius <support@skillradius.in>", team: (env.MAIL_TEAM || "").trim() })
  });
}
