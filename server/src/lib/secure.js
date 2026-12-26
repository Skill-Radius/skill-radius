// Passwords, one-time codes and session tokens. Nothing secret is stored as plain text.
import { scrypt, randomBytes, randomInt, timingSafeEqual, createHmac, createHash, randomUUID, createCipheriv, createDecipheriv } from "node:crypto";
import { promisify } from "node:util";
const scryptP = promisify(scrypt);
const N = 16384, R = 8, P = 1, LEN = 64;

export const newId = () => randomUUID();
export const sha256 = (s) => createHash("sha256").update(s).digest("hex");
export const hmac = (secret, s) => createHmac("sha256", secret).update(s).digest("hex");
export const safeEqual = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };
export const newToken = () => randomBytes(32).toString("base64url");
export const newCode = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

export async function hashPassword(pw) {
  const salt = randomBytes(16);
  return `scrypt$${N}$${R}$${P}$${salt.toString("base64")}$${(await scryptP(pw, salt, LEN, { N, r: R, p: P })).toString("base64")}`;
}
export async function checkPassword(pw, stored) {
  const [alg, n, r, p, salt, hash] = String(stored || "").split("$");
  if (alg !== "scrypt" || !hash) return false;
  const want = Buffer.from(hash, "base64");
  return timingSafeEqual(want, await scryptP(pw, Buffer.from(salt, "base64"), want.length, { N: +n, r: +r, p: +p }));
}
// The same rules the sign-up page shows
export const passwordProblem = (v) => typeof v !== "string" ? "Enter a password." : v.length < 8 ? "Use at least 8 characters." : v.length > 200 ? "Use at most 200 characters." : !/\d/.test(v) ? "Add at least one number." : !/[^\w\s]/.test(v) ? "Add at least one symbol, like @ or #." : "";

// Locks a value we must be able to read back (a partner's connect key), so the database alone doesn't reveal it
const sealKey = (secret) => createHash("sha256").update(secret + ":seal").digest();
export function seal(secret, text) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", sealKey(secret), iv), body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64url")).join(".");
}
export function unseal(secret, sealed) {
  try {
    const [iv, tag, body] = String(sealed || "").split(".").map((x) => Buffer.from(x, "base64url"));
    const d = createDecipheriv("aes-256-gcm", sealKey(secret), iv); d.setAuthTag(tag);
    return Buffer.concat([d.update(body), d.final()]).toString("utf8");
  } catch { return null; }
}
// A signed token (JWT, HS256): header.payload.signature. Returns the payload, or null if the signature is wrong.
export function signToken(key, payload) {
  const head = Buffer.from('{"alg":"HS256","typ":"JWT"}').toString("base64url"), body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${head}.${body}.${createHmac("sha256", key).update(`${head}.${body}`).digest("base64url")}`;
}
export function readToken(key, token) {
  if (typeof token !== "string" || token.length > 4000) return null;
  const parts = token.split("."); if (parts.length !== 3) return null;
  try {
    if (JSON.parse(Buffer.from(parts[0], "base64url").toString()).alg !== "HS256") return null;
    if (!safeEqual(createHmac("sha256", key).update(`${parts[0]}.${parts[1]}`).digest("base64url"), parts[2])) return null;
    const p = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    return p && typeof p === "object" && !Array.isArray(p) ? p : null;
  } catch { return null; }
}
