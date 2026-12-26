// Login sessions. The browser holds a random token in an HttpOnly cookie, so page scripts can't read it;
// the database holds only its hash.
import { ApiError, wrap } from "./errors.js";
import { newId, newToken, sha256 } from "../lib/secure.js";

const COOKIE = "sr_sid", DAY = 864e5;
const readCookie = (req) => { const m = (req.headers.cookie || "").match(/(?:^|;\s*)sr_sid=([\w-]{20,})/); return m ? m[1] : ""; };
const cookie = (config, value, maxAgeMs) => `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax${config.isProd ? "; Secure" : ""}; Max-Age=${Math.round(maxAgeMs / 1000)}`;

export const publicUser = (u) => ({ id: u.id, firstName: u.firstName, lastName: u.lastName, email: u.email, phone: u.phone, role: u.role, verified: !!u.verified, refCode: u.refCode, orgId: u.orgId || null, orgRole: u.orgId ? u.orgRole || "member" : null });

export function sessions(config, store) {
  return {
    async start(res, user, remember = true) {
      const token = newToken(), life = (remember ? 30 : 1) * DAY;
      await store.sessions.insert({ id: newId(), tokenHash: sha256(token), userId: user.id, createdAt: new Date(), expireAt: new Date(Date.now() + life) });
      res.setHeader("Set-Cookie", cookie(config, token, life));
    },
    async end(req, res) { const t = readCookie(req); if (t) await store.sessions.remove({ tokenHash: sha256(t) }); res.setHeader("Set-Cookie", cookie(config, "", 0)); },
    endAll: (userId) => store.sessions.remove({ userId }),
    // Adds req.user when the cookie belongs to a live session
    load: wrap(async (req, _res, next) => {
      const t = readCookie(req); if (!t) return next();
      const s = await store.sessions.findOne({ tokenHash: sha256(t) });
      if (s && s.expireAt > new Date()) req.user = await store.users.findOne({ id: s.userId });
      next();
    }),
    required: (req, _res, next) => next(req.user ? undefined : new ApiError(401, "login_required", "Log in to continue.")),
    role: (role) => (req, _res, next) => next(!req.user ? new ApiError(401, "login_required", "Log in to continue.") : req.user.role !== role ? new ApiError(403, "forbidden", "Your account can't do this.") : undefined)
  };
}
