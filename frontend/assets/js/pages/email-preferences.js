/* Email preferences and unsubscribe. Emails link here as email-preferences.html#e=<address> (add &off=1 to unsubscribe in one click).
   Logged-in learners share these choices with Profile > Notifications. */
(function () {
  const { $, $$, esc, icon } = SR, u = SR.auth.user();
  const TYPES = [["digest", "Newsletter", "New batches, career tips and articles, every two weeks."], ["events", "Free events", "The webinar schedule, a week ahead."], ["course", "Course updates", "New lessons and replies in programs you've joined."], ["offers", "Offers", "Discounts and scholarship dates."]];
  const p = new URLSearchParams(location.hash.slice(1));
  let email = u ? u.email : (p.get("e") || "").trim();
  const load = () => { const base = { course: true, live: true, digest: true, offers: false, events: true }; return u ? { ...base, ...SR.store.get("prefs", {}) } : { ...base, ...((SR.store.get("emailPrefs", {}) || {})[email.toLowerCase()] || {}) }; };
  // Replace with PUT /api/email-preferences
  const store = (v) => { if (u) SR.store.set("prefs", { ...SR.store.get("prefs", {}), ...v }); else { const m = SR.store.get("emailPrefs", {}) || {}; m[email.toLowerCase()] = v; SR.store.set("emailPrefs", m); } };
  function form(v) {
    $("#ep").innerHTML = `<div class="field"><label for="ep-e">Email address <span class="req">*</span></label><input id="ep-e" type="email" autocomplete="email" value="${esc(email)}" ${u ? "readonly" : ""} placeholder="you@example.com"></div>
      <fieldset><legend>Send me</legend>${TYPES.map(([k, t, d]) => `<label class="ep-row"><span><b>${t}</b><small>${d}</small></span><input type="checkbox" name="${k}" ${v[k] ? "checked" : ""}></label>`).join("")}</fieldset>
      <div class="ep-go"><button class="btn lg" type="submit">Save choices</button><button class="btn ghost lg" type="button" id="off">Unsubscribe from all</button></div>`;
    $("#off").addEventListener("click", () => save(Object.fromEntries(TYPES.map(([k]) => [k, false]))));
  }
  const save = (v) => {
    const f = $("#ep-e"); email = f ? f.value.trim() : email;
    if (!SR.validEmail(email)) { if (!f) form(load()); SR.fieldError($("#ep-e"), "Enter a valid email address."); $("#ep-e").focus(); return; }
    store({ ...load(), ...v }); const on = TYPES.filter(([k]) => v[k]);
    $("#ep").innerHTML = `<div class="ep-ok" role="status"><span>${icon("check")}</span><h2>${on.length ? "Your choices are saved" : "You're unsubscribed"}</h2><p>${on.length ? `We'll send <b>${esc(email)}</b>: ${on.map(x => x[1].toLowerCase()).join(", ")}.` : `We won't send newsletters, event news, updates or offers to <b>${esc(email)}</b>.`}</p><div class="ep-go"><button class="btn ghost" type="button" id="again">Change my choices</button><a class="btn plain" href="index.html">Go to home</a></div></div>`;
    $("#again").addEventListener("click", () => { form(load()); $("#ep-e").focus(); });
    $("#ep").scrollIntoView({ block: "center" });
  };
  $("#ep").addEventListener("submit", e => { e.preventDefault(); save(Object.fromEntries(TYPES.map(([k]) => [k, $(`[name="${k}"]`).checked]))); });
  $("#always").innerHTML = `${icon("info")}<p>We still send emails you need: order receipts, class reminders for batches you've joined, exam results and password codes. ${u ? `<a class="link" href="profile.html#notifications">All notification settings</a>` : ""}</p>`;
  if (p.get("off") === "1" && SR.validEmail(email)) save(Object.fromEntries(TYPES.map(([k]) => [k, false]))); else form(load());
})();
