// Passwords, one-time codes and session tokens. Nothing secret is stored as plain text.
import { scrypt, randomBytes, randomInt, timingSafeEqual, createHmac, createHash, randomUUID } from "node:crypto";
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
