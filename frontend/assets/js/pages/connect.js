/* =====================================================================
   Connect — connect.html#o=<organisation>&t=<signed link>
   The door from a partner's own platform (the ecosystem page in LogicVeda or Zidio). Their server signs a short
   link for the person logged in there; opening it here finds or makes their SkillRadius account in that organisation.
   Demo mode (no API): t=sample is a first visit, t=returning a later visit, t=existing an email that already has
   a SkillRadius account, anything else a dead link.
===================================================================== */
(function () {
  const { $, esc } = SR, body = $("#jn-body"), H = new URLSearchParams(location.hash.slice(1)), org = H.get("o") || "", token = H.get("t") || "";
  const set = (title, sub) => { $("#jn-title").textContent = title; $("#jn-sub").textContent = sub; };
  const DEMO_ORG = { zidio: "Zidio Development" }[org] || "LogicVeda Technologies";
  const SAMPLE = { email: "ravi.kumar@example.com", name: "Ravi Kumar", batch: "Web Development · January", org: { name: DEMO_ORG } };
  const send = (agree) => SR.live ? SR.api("POST", "/connect", { org, token, ...(agree ? { agree: true } : {}) })
    : token === "sample" ? Promise.resolve(agree ? { next: "enter", org: SAMPLE.org } : { next: "confirm", ...SAMPLE })
    : token === "returning" ? Promise.resolve({ next: "enter", org: SAMPLE.org })
    : token === "existing" ? Promise.resolve({ next: "login", email: SAMPLE.email, org: SAMPLE.org })
    : Promise.reject({ message: "This link has expired or was already used. Go back to your organisation's platform and open SkillRadius again." });

  const dead = (msg) => { set("This link can't be used", "These links work once and only for a few minutes."); body.innerHTML = `<div class="jn-state"><p>${esc(msg)}</p><a class="btn lg block" href="login.html">Go to log in</a></div>`; };
  const card = (v) => `<div class="jn-org"><span class="ic">${esc(SR.initials(v.org.name))}</span><div><b>${esc(v.org.name)}</b>${v.name ? `<span style="display:block">${esc(v.name)}${v.batch ? " · " + esc(v.batch) : ""}</span>` : ""}${v.email ? `<span style="display:block">${esc(v.email)}</span>` : ""}</div></div>`;

  async function enter(v) {
    if (SR.live) { SR.auth.signIn(v.user); SR.seedLearner(true); await SR.pull().catch(() => {}); location.replace(SR.homeFor(v.user)); return; }
    set("You're in", `You're connected to SkillRadius through ${v.org.name}.`);
    body.innerHTML = `<div class="jn-state"><p>Your training is on your dashboard.</p><a class="btn lg block" href="dashboard.html">Go to my dashboard</a><p class="jn-note">Preview only: nothing was saved.</p></div>`;
  }
  function confirm(v) {
    set(`Continue to SkillRadius`, `${v.org.name} runs its training here. We'll set up your training account with these details.`);
    body.innerHTML = `${card(v)}
      <label class="checkbox"><input type="checkbox" id="agree"><span>I agree to the <a class="link" href="terms.html">Terms</a> and <a class="link" href="privacy.html">Privacy Policy</a></span></label>
      <div id="jn-error"></div>
      <button class="btn lg block" id="jn-go">Continue</button>
      <p class="jn-note">No password needed. Open SkillRadius from ${esc(v.org.name)} whenever you want to come back.</p>`;
    $("#jn-go").addEventListener("click", async (e) => {
      if (!$("#agree").checked) { $("#jn-error").innerHTML = `<p class="jn-err">Please accept the Terms and Privacy Policy to continue.</p>`; $("#agree").focus(); return; }
      e.target.disabled = true;
      try { step(await send(true)); } catch (x) { dead(x.message || "This link can't be used."); }
    });
  }
  function login(v) {
    // After logging in they come straight back to this link, which then joins the two accounts
    if (SR.live) SR.session.set("next", "connect.html" + location.hash);
    set("Log in once to connect", "You already have a SkillRadius account with this email.");
    body.innerHTML = `${card(v)}<a class="btn lg block" href="login.html">Log in to SkillRadius</a><p class="jn-note">This is needed only the first time. If the link has run out by then, open SkillRadius from ${esc(v.org.name)} again.</p>`;
  }
  const step = (v) => v.next === "enter" ? enter(v) : v.next === "confirm" ? confirm(v) : login(v);

  window.addEventListener("hashchange", () => location.reload());
  if (!org || !token) return dead("This page opens from your organisation's own platform.");
  send(false).then(step, e => dead(e.message || "This link can't be used."));
})();
