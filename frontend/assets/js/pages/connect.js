/* =====================================================================
   Connect — connect.html#o=<organisation>&t=<signed link>
   The door from a partner's own platform (the ecosystem page in LogicVeda or Zidio). Their server signs a short
   link for the person logged in there; opening it here finds or makes their SkillRadius account in that organisation.
   Add &m=popup when opening it in a small window: after connecting it tells the first page and closes.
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

  // Opened as a small window from the partner's page (like "Connect GitHub"): tell that page, then close.
  // The message carries no personal details; the partner's page should still check it came from skillradius.in.
  const popup = H.get("m") === "popup" && !!window.opener;
  if (popup) { const back = document.querySelector(".auth-bar .back"); if (back) back.style.visibility = "hidden"; }
  async function enter(v) {
    if (SR.live) { SR.auth.signIn(v.user); SR.seedLearner(true); await SR.pull().catch(() => {}); }
    if (popup) {
      try { window.opener.postMessage({ source: "skillradius", status: "connected", org }, "*"); } catch { /* the first page has gone */ }
      set("Connected", `${v.org.name} is now connected to SkillRadius.`);
      body.innerHTML = `<div class="jn-state"><p>This window will close by itself.</p><button class="btn lg block" id="jn-close">Close</button></div>`;
      $("#jn-close").addEventListener("click", () => window.close()); setTimeout(() => window.close(), 1500);
      return;
    }
    if (SR.live) { location.replace(SR.homeFor(v.user)); return; }
    set("You're in", `You're connected to SkillRadius through ${v.org.name}.`);
    body.innerHTML = `<div class="jn-state"><p>Your training is on your dashboard.</p><a class="btn lg block" href="dashboard.html">Go to my dashboard</a><p class="jn-note">Preview only: nothing was saved.</p></div>`;
  }
  function confirm(v) {
    set("Connect to SkillRadius", `${v.org.name} runs its training on SkillRadius. Connect to see yours.`);
    body.innerHTML = `${card(v)}
      <div id="jn-error"></div>
      <button class="btn lg block" id="jn-go">Connect</button>
      ${popup ? `<button class="btn ghost lg block" id="jn-cancel" style="margin-top:10px">Cancel</button>` : ""}
      <p class="jn-note">By connecting, you agree to the SkillRadius <a class="link" href="terms.html" target="_blank" rel="noopener">Terms</a> and <a class="link" href="privacy.html" target="_blank" rel="noopener">Privacy Policy</a>. No password needed.</p>`;
    if (popup) $("#jn-cancel").addEventListener("click", () => window.close());
    $("#jn-go").addEventListener("click", async (e) => {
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
