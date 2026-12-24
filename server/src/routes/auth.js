// Accounts: sign up, email codes, log in, forgotten password, profile.
import { Router } from "express";
import { ApiError, wrap } from "../middleware/errors.js";
import { publicUser } from "../middleware/session.js";
import { newId, newCode, newToken, hmac, safeEqual, hashPassword, checkPassword, passwordProblem } from "../lib/secure.js";
import { DuplicateError } from "../store/schema.js";
import * as check from "../lib/check.js";

const CODE_MINUTES = 10, CODE_TRIES = 5, RESEND_SECONDS = 45, LOCK_AFTER = 5, LOCK_MINUTES = 15;
const PURPOSES = ["signup", "login", "reset"];
// A friend's code looks like REF-ASHA1234
const refCode = (first) => "REF-" + ((first || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6) || "SR") + String(1000 + Math.floor(Math.random() * 9000));

export function authRoutes({ config, store, mailer, sess }) {
  const r = Router();
  const sign = (s) => hmac(config.sessionSecret, s);

  async function sendCode(user, purpose) {
    const key = `${purpose}:${user.email}`, old = await store.codes.findOne({ key });
    if (old && Date.now() - old.createdAt.getTime() < RESEND_SECONDS * 1000) throw new ApiError(429, "wait", `Please wait ${RESEND_SECONDS} seconds before asking for another code.`);
    const code = newCode();
    await store.codes.remove({ key });
    await store.codes.insert({ id: newId(), key, hash: sign(key + ":" + code), tries: 0, createdAt: new Date(), expireAt: new Date(Date.now() + CODE_MINUTES * 60000) });
    await mailer.template(user.email, purpose === "reset" ? "reset-password" : "verify-email", { first_name: user.firstName, code, minutes: CODE_MINUTES });
  }
  async function useCode(email, purpose, code) {
    const key = `${purpose}:${email}`, wrong = new ApiError(400, "wrong_code", "That code isn't right. Check the latest email from us, or resend the code.");
    // Count the try first, so two guesses sent at once can't both slip through
    const c = await store.codes.update({ key }, { inc: { tries: 1 } });
    if (!c || c.expireAt < new Date()) throw new ApiError(400, "code_expired", "That code has expired. Ask for a new one.");
    if (c.tries > CODE_TRIES) { await store.codes.remove({ key }); throw new ApiError(400, "code_expired", "Too many wrong tries. Ask for a new code."); }
    if (!safeEqual(c.hash, sign(key + ":" + code))) throw wrong;
    await store.codes.remove({ key });
  }

  r.post("/signup", wrap(async (req, res) => {
    const b = check.body(req);
    const doc = { firstName: check.text(b.firstName, "firstName", { max: 60, message: "Enter your first name." }), lastName: check.text(b.lastName, "lastName", { max: 60, message: "Enter your last name." }), email: check.email(b.email), phone: check.phone(b.phone) };
    const pw = passwordProblem(b.password); if (pw) throw check.bad("password", pw);
    if (b.agree !== true) throw check.bad("agree", "Please accept the Terms and Privacy Policy to continue.");
    const passwordHash = await hashPassword(b.password);
    let user = await store.users.findOne({ email: doc.email });
    if (user && user.verified) throw new ApiError(409, "email_taken", "An account with this email already exists.", { field: "email" });
    if (user) user = await store.users.update({ id: user.id }, { set: { ...doc, passwordHash } }); // signed up before but never entered the code
    else {
      for (let i = 0; !user; i++) {
        try { user = await store.users.insert({ id: newId(), ...doc, passwordHash, role: "learner", verified: false, refCode: refCode(doc.firstName), failed: 0, agreedAt: new Date(), createdAt: new Date() }); }
        catch (e) { if (!(e instanceof DuplicateError) || i > 4) throw e; if (await store.users.findOne({ email: doc.email })) throw new ApiError(409, "email_taken", "An account with this email already exists.", { field: "email" }); }
      }
    }
    await sendCode(user, "signup");
    res.status(201).json({ next: "verify", email: user.email });
  }));

  // One answer whether or not the account exists, so nobody can test which emails are registered
  r.post("/login-code", wrap(async (req, res) => {
    const email = check.email(check.body(req).email), user = await store.users.findOne({ email });
    if (user) await sendCode(user, user.verified ? "login" : "signup").catch((e) => { if (e.code !== "wait") throw e; });
    res.json({ next: "verify", email });
  }));
  r.post("/forgot", wrap(async (req, res) => {
    const email = check.email(check.body(req).email), user = await store.users.findOne({ email });
    if (user) await sendCode(user, "reset").catch((e) => { if (e.code !== "wait") throw e; });
    res.json({ next: "verify", email });
  }));
  r.post("/resend", wrap(async (req, res) => {
    const b = check.body(req), email = check.email(b.email), purpose = PURPOSES.includes(b.purpose) ? b.purpose : "signup", user = await store.users.findOne({ email });
    if (user) await sendCode(user, purpose === "login" && !user.verified ? "signup" : purpose);
    res.json({ sent: true });
  }));

  r.post("/verify", wrap(async (req, res) => {
    const b = check.body(req), email = check.email(b.email), code = check.code(b.code), purpose = PURPOSES.includes(b.purpose) ? b.purpose : "signup";
    let user = await store.users.findOne({ email });
    if (!user) throw new ApiError(400, "wrong_code", "That code isn't right. Check the latest email from us, or resend the code.");
    await useCode(email, purpose === "login" && !user.verified ? "signup" : purpose, code);
    if (purpose === "reset") {
      // A short-lived pass for the next page, where the new password is typed
      const token = newToken(), key = `reset-pass:${email}`;
      await store.codes.remove({ key });
      await store.codes.insert({ id: newId(), key, hash: sign(key + ":" + token), tries: 0, createdAt: new Date(), expireAt: new Date(Date.now() + 15 * 60000) });
      return res.json({ next: "reset", resetToken: token });
    }
    user = await store.users.update({ id: user.id }, { set: { verified: true, failed: 0 }, unset: ["lockUntil"] });
    await sess.start(res, user);
    res.json({ user: publicUser(user) });
  }));

  r.post("/reset", wrap(async (req, res) => {
    const b = check.body(req), email = check.email(b.email), key = `reset-pass:${email}`;
    const pw = passwordProblem(b.password); if (pw) throw check.bad("password", pw);
    const pass = await store.codes.findOne({ key }), user = await store.users.findOne({ email });
    if (!pass || !user || pass.expireAt < new Date() || typeof b.resetToken !== "string" || !safeEqual(pass.hash, sign(key + ":" + b.resetToken))) throw new ApiError(400, "reset_expired", "This reset link has expired. Start again from Forgot password.");
    await store.codes.remove({ key });
    // Getting the emailed code also proves the address, and every old login is closed
    await store.users.update({ id: user.id }, { set: { passwordHash: await hashPassword(b.password), verified: true, failed: 0 }, unset: ["lockUntil"] });
    await sess.endAll(user.id);
    res.json({ done: true });
  }));

  r.post("/login", wrap(async (req, res) => {
    const b = check.body(req), email = check.email(b.email), wrong = new ApiError(401, "wrong_login", "Incorrect email or password.");
    if (typeof b.password !== "string" || !b.password || b.password.length > 200) throw check.bad("password", "Enter your password.");
    const user = await store.users.findOne({ email });
    if (!user) { await hashPassword(b.password); throw wrong; } // same work either way, so timing doesn't reveal the account
    if (user.lockUntil && user.lockUntil > new Date()) throw new ApiError(429, "locked", `Too many wrong tries. Try again in ${LOCK_MINUTES} minutes, or reset your password.`);
    if (!(await checkPassword(b.password, user.passwordHash))) {
      const u = await store.users.update({ id: user.id }, { inc: { failed: 1 } });
      if (u.failed >= LOCK_AFTER) await store.users.update({ id: user.id }, { set: { failed: 0, lockUntil: new Date(Date.now() + LOCK_MINUTES * 60000) } });
      throw wrong;
    }
    if (!user.verified) { await sendCode(user, "signup").catch((e) => { if (e.code !== "wait") throw e; }); throw new ApiError(403, "not_verified", "Verify your email to finish creating your account. We've sent you a code.", { next: "verify", email }); }
    if (user.failed) await store.users.update({ id: user.id }, { set: { failed: 0 }, unset: ["lockUntil"] });
    await sess.start(res, user, b.remember !== false);
    res.json({ user: publicUser(user) });
  }));

  r.post("/logout", wrap(async (req, res) => { await sess.end(req, res); res.json({ done: true }); }));
  r.get("/me", sess.required, (req, res) => res.json({ user: publicUser(req.user) }));
  r.patch("/me", sess.required, wrap(async (req, res) => {
    const b = check.body(req), set = {};
    if (b.firstName !== undefined) set.firstName = check.text(b.firstName, "firstName", { max: 60, message: "Enter your first name." });
    if (b.lastName !== undefined) set.lastName = check.text(b.lastName, "lastName", { max: 60, message: "Enter your last name." });
    if (b.phone !== undefined) set.phone = check.phone(b.phone);
    res.json({ user: publicUser(Object.keys(set).length ? await store.users.update({ id: req.user.id }, { set }) : req.user) });
  }));
  // Changing the password while logged in: needs the current one, and closes every other login
  r.post("/password", sess.required, wrap(async (req, res) => {
    const b = check.body(req), pw = passwordProblem(b.password);
    if (typeof b.current !== "string" || !(await checkPassword(b.current.slice(0, 200), req.user.passwordHash))) throw check.bad("current", "That isn't your current password.");
    if (pw) throw check.bad("password", pw);
    await store.users.update({ id: req.user.id }, { set: { passwordHash: await hashPassword(b.password) } });
    await sess.endAll(req.user.id); await sess.start(res, req.user);
    res.json({ done: true });
  }));
  return r;
}
