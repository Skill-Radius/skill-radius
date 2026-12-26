/* =====================================================================
   Accept an invitation — join.html#t=<token>
   The link comes by email from an organisation's coordinator. A new person sets a password here and is in;
   someone who already has a SkillRadius account is added to the organisation and logs in as usual.
   Demo mode (no API): #t=sample shows a new person, #t=existing an existing account, anything else a dead link.
===================================================================== */
(function () {
  const { $, esc, icon } = SR, body = $("#jn-body"), token = (location.hash.match(/t=([\w-]+)/) || [])[1] || "";
  const set = (title, sub) => { $("#jn-title").textContent = title; $("#jn-sub").textContent = sub; };
  const SAMPLE = { org: { name: "LogicVeda Technologies" }, email: "ravi.kumar@example.com", name: "Ravi Kumar", role: "member", batch: "Web Development · January", hasAccount: false };
  const look = () => SR.live ? SR.api("GET", "/invites/" + encodeURIComponent(token))
    : token === "sample" ? Promise.resolve(SAMPLE) : token === "existing" ? Promise.resolve({ ...SAMPLE, hasAccount: true }) : Promise.reject({ message: "This invitation link has expired or was already used. Ask your coordinator to send a new one." });

  const dead = (msg) => { set("This link can't be used", "Invitation links work once and for 14 days."); body.innerHTML = `<div class="jn-state"><p>${esc(msg)}</p><a class="btn lg block" href="login.html">Go to log in</a></div>`; };
  const orgCard = (v) => `<div class="jn-org"><span class="ic">${esc(SR.initials(v.org.name))}</span><div><b>${esc(v.org.name)}</b><span style="display:block">${v.role === "coordinator" ? "You're invited as a coordinator" : v.batch ? esc(v.batch) : "You're invited as a trainee"}</span><span style="display:block">${esc(v.email)}</span></div></div>`;

  function existing(v) {
    set(`Join ${v.org.name}`, "You already have a SkillRadius account with this email.");
    body.innerHTML = `${orgCard(v)}<div id="jn-error"></div><button class="btn lg block" id="jn-add">Add ${esc(v.org.name)} to my account</button><p class="jn-note">Your password stays the same. You'll log in as usual afterwards.</p>`;
    $("#jn-add").addEventListener("click", async (e) => {
      e.target.disabled = true;
      try { if (SR.live) await SR.api("POST", `/invites/${encodeURIComponent(token)}/accept`, {}); done(v, true); }
      catch (err) { e.target.disabled = false; $("#jn-error").innerHTML = `<p class="jn-err">${esc(err.message || "Something went wrong. Please try again.")}</p>`; }
    });
  }
  function done(v, login) {
    set("You're in", `You've joined ${v.org.name} on SkillRadius.`);
    body.innerHTML = `<div class="jn-state"><p>${login ? "Log in with your usual password to see your training." : "Your training is on your dashboard."}</p><a class="btn lg block" href="${login ? "login.html" : "dashboard.html"}">${login ? "Log in" : "Go to my dashboard"}</a>${SR.live ? "" : `<p class="jn-note">Preview only: nothing was saved.</p>`}</div>`;
  }

  function fresh(v) {
    const [first, ...rest] = v.name.split(/\s+/);
    set(`Join ${v.org.name}`, "Set a password to see your training. It takes a minute.");
    body.innerHTML = `${orgCard(v)}
      <form id="jn-form" novalidate>
        <div class="form-grid">
          <div class="field"><label for="first">First Name<span class="req">*</span></label><div class="ic-in"><span class="lead">${icon("user")}</span><input id="first" autocomplete="given-name" value="${esc(first || "")}"></div></div>
          <div class="field"><label for="last">Last Name<span class="req">*</span></label><div class="ic-in"><span class="lead">${icon("user")}</span><input id="last" autocomplete="family-name" value="${esc(rest.join(" "))}"></div></div>
        </div>
        <div class="field"><label for="phone">Phone number<span class="req">*</span></label><div class="ic-in pre"><span class="lead pre-t">+91</span><input id="phone" type="tel" inputmode="numeric" maxlength="11" placeholder="98765 43210" autocomplete="tel-national"></div><span class="hint">For batch reminders.</span></div>
        <div class="field"><label for="password">Create password<span class="req">*</span></label><div class="pw ic-in"><span class="lead">${icon("lock")}</span><input id="password" type="password" placeholder="At least 8 characters" autocomplete="new-password"><button type="button" aria-label="Show password">${icon("eye")}</button></div><span class="hint">8 or more characters, with a number and a symbol like @ or #.</span></div>
        <div class="field"><label for="confirm">Confirm password<span class="req">*</span></label><div class="pw ic-in"><span class="lead">${icon("lock")}</span><input id="confirm" type="password" placeholder="Type it again" autocomplete="new-password"><button type="button" aria-label="Show password">${icon("eye")}</button></div></div>
        <label class="checkbox"><input type="checkbox" id="agree"><span>I agree to the <a class="link" href="terms.html">Terms</a> and <a class="link" href="privacy.html">Privacy Policy</a></span></label>
        <div id="jn-error"></div>
        <button class="btn lg block" type="submit" id="jn-go">Join ${esc(v.org.name)}</button>
      </form>`;
    SR.bindPasswordToggles(body);
    const err = (id, msg) => { document.querySelectorAll("#jn-form .field").forEach(f => f.classList.remove("invalid")); const f = id && $("#" + id); if (f) { f.closest(".field, .checkbox").classList.add("invalid"); f.focus(); } $("#jn-error").innerHTML = msg ? `<p class="jn-err">${esc(msg)}</p>` : ""; return false; };
    $("#jn-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const val = (id) => $("#" + id).value.trim(), pw = $("#password").value, phone = val("phone").replace(/\D/g, "").slice(-10);
      if (!val("first")) return err("first", "Enter your first name.");
      if (!val("last")) return err("last", "Enter your last name.");
      if (!/^[6-9]\d{9}$/.test(phone)) return err("phone", "Enter a 10-digit mobile number.");
      if (pw.length < 8) return err("password", "Use at least 8 characters.");
      if (!/\d/.test(pw)) return err("password", "Add at least one number.");
      if (!/[^\w\s]/.test(pw)) return err("password", "Add at least one symbol, like @ or #.");
      if (pw !== $("#confirm").value) return err("confirm", "The two passwords don't match.");
      if (!$("#agree").checked) return err("agree", "Please accept the Terms and Privacy Policy to continue.");
      err(null, ""); const btn = $("#jn-go"); btn.disabled = true;
      try {
        if (SR.live) {
          const r = await SR.api("POST", `/invites/${encodeURIComponent(token)}/accept`, { firstName: val("first"), lastName: val("last"), phone, password: pw, agree: true });
          if (r.next === "login") return done(v, true);
          SR.auth.signIn(r.user); SR.seedLearner(true); await SR.pull().catch(() => {});
          location.replace(SR.homeFor(r.user)); return;
        }
        done(v, false);
      } catch (x) { btn.disabled = false; err({ firstName: "first", lastName: "last", phone: "phone", password: "password", agree: "agree" }[x.field], x.message || "Something went wrong. Please try again."); }
    });
  }

  window.addEventListener("hashchange", () => location.reload()); // a different link pasted into the same tab
  if (!token) return dead("This page opens from the link in your invitation email.");
  look().then(v => v.hasAccount ? existing(v) : fresh(v), e => dead(e.message || "This invitation link can't be used."));
})();
