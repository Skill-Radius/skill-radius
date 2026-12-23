/* Public learner profile — learner.html#<handle>
   Off until the learner turns it on, and it never shows email or phone.
   → With a backend, load it from GET /api/profiles/<handle>. In this static build only the
   signed-in learner's own profile and the sample learner can be opened. */
(function () {
  const { $, esc, icon } = SR;
  const host = $("#main"), slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const u = SR.auth.user(), learner = u && (!u.role || u.role === "learner");
  const mine = learner ? slug(u.firstName + " " + (u.lastName || "")) : "";
  if (learner) SR.seedLearner(!SR.auth.isDemo());
  const sample = slug(SR.DEMO.firstName + " " + SR.DEMO.lastName);
  let handle = SR.hashId(), preview = false;
  if (!handle) { if (!u) { SR.auth.require(); return; } if (!learner) { location.replace(SR.homeFor(u)); return; } handle = mine; history.replaceState(null, "", "#" + mine); }

  const DEF = { on: false, certs: true, courses: true, projects: true, skills: true };
  const settings = () => ({ ...DEF, on: SR.auth.isDemo(), ...(SR.store.get("publicProfile", {}) || {}) });
  const own = () => learner && handle === mine;

  function data() {
    if (own()) {
      const done = SR.enrolled().courses.filter(id => SR.progressOf(id).complete).map(SR.course).filter(Boolean);
      return { name: `${u.firstName} ${u.lastName || ""}`.trim(), img: SR.avatarURL(u), role: u.jobTitle, city: u.city, bio: u.bio, certs: (SR.store.get("certificates", []) || []).slice().sort((a, b) => b.issued - a.issued), courses: done, projects: SR.store.get("projects", []) || [], set: settings() };
    }
    if (handle === sample) {
      const certs = Object.entries(SR.registry).filter(([, r]) => slug(r.name) === handle).map(([id, r]) => { const c = SR.certifications.find(x => x.code === r.code); return { id, kind: "Certification", ref: c && c.id, title: r.program, issued: r.issued, validYears: c && c.validity, score: r.score }; });
      return { name: `${SR.DEMO.firstName} ${SR.DEMO.lastName}`, img: "assets/img/avatar.jpg", certs, courses: ["mobile-cine", "portfolio"].map(SR.course).filter(Boolean), projects: [], set: { ...DEF, on: true } };
    }
    return null;
  }
  const until = (c) => { if (!c.validYears) return "No expiry"; const d = new Date(c.issued); d.setFullYear(d.getFullYear() + c.validYears); return "Valid until " + SR.fmtDate(d); };

  function render() {
    const p = data();
    if (!p || (!p.set.on && !own())) {
      host.innerHTML = `<div class="lp-none"><span class="ic">${icon("lock")}</span><h1>This profile isn't available</h1><p class="muted">The learner may have made it private, or the link may be incorrect. If you have a certificate ID, you can still check it.</p><a class="btn" href="verify.html">Verify a certificate</a></div>`;
      return;
    }
    const edit = own() && !preview, s = p.set, first = p.name.split(" ")[0];
    const skills = [...new Set(p.certs.map(c => SR.cert(c.ref)).filter(Boolean).flatMap(c => c.skills))];
    const certs = !s.certs ? "" : `<section class="card lp-sec"><h2>Verified certificates</h2>${p.certs.length ? p.certs.map(c => { const src = SR.cert(c.ref) || SR.course(c.ref); return `<article class="lp-cert"><img src="${src ? src.img : "assets/img/cert-python.jpg"}" alt=""><div><span class="pill green">${icon("shield")}${esc(c.kind)}</span><h3>${esc(c.title)}</h3><p>${esc(c.score)}</p><p>Issued ${SR.fmtDate(c.issued)} · ${until(c)}</p><p>ID ${esc(c.id)}</p><a class="link" href="verify.html#${esc(c.id)}">Verify this certificate ${icon("arrow")}</a></div></article>`; }).join("") : `<div class="empty"><h3>No certificates yet</h3><p>${edit ? "Pass an exam or finish a course and it appears here automatically." : `${esc(first)} hasn't earned a certificate yet.`}</p>${edit ? `<a class="btn sm" href="certifications.html">See certifications</a>` : ""}</div>`}</section>`;
    const projects = !s.projects || (!p.projects.length && !edit) ? "" : `<section class="card lp-sec"><div class="lp-sh"><h2>Projects</h2>${edit ? `<button class="btn ghost sm" id="add">${icon("plus")}Add project</button>` : ""}</div>${p.projects.length ? p.projects.map((x, i) => `<article class="lp-proj"><h3><a href="${esc(x.link)}" target="_blank" rel="noopener nofollow">${esc(x.title)}</a></h3>${edit ? `<button data-del="${i}" aria-label="Remove ${esc(x.title)}">${icon("x")}</button>` : ""}<p>${esc(x.about)}</p></article>`).join("") : `<div class="empty"><h3>Show your work</h3><p>Add a link to an app, design or report you made while learning.</p></div>`}</section>`;
    const side = `${edit ? `<section class="card lp-sec"><h2 style="margin-bottom:8px">Who can see this</h2><div class="lp-set">${[["on", "Profile is public"], ["certs", "Certificates"], ["skills", "Skills"], ["projects", "Projects"], ["courses", "Completed courses"]].map(([k, l]) => `<label class="${k !== "on" && !s.on ? "off" : ""}">${l}<span class="switch"><input type="checkbox" data-set="${k}" ${s[k] ? "checked" : ""} ${k !== "on" && !s.on ? "disabled" : ""}><span></span></span></label>`).join("")}</div><p class="small muted" style="margin-top:12px">Your email and phone number are never shown.</p></section>` : ""}
      ${s.skills && skills.length ? `<section class="card lp-sec"><h2>Certified skills</h2><div class="lp-skills">${skills.map(x => `<span>${esc(x)}</span>`).join("")}</div></section>` : ""}
      ${s.courses && p.courses.length ? `<section class="card lp-sec"><h2>Completed courses</h2><ul class="lp-courses">${p.courses.map(c => `<li>${icon("checkc")}<span>${esc(c.title)}</span></li>`).join("")}</ul></section>` : ""}`;
    host.innerHTML = `<div class="lp">
      ${own() ? `<div class="lp-own"><span>${preview ? "This is what other people see." : s.on ? "Your profile is public. Anyone with the link can open it." : "Your profile is private. Only you can see it."}</span><div class="btn-row"><button class="btn ghost sm" id="pv">${icon(preview ? "edit" : "eye")}${preview ? "Back to editing" : "View as others"}</button>${preview ? "" : `<a class="btn ghost sm" href="profile.html">${icon("edit")}Edit details</a>`}</div></div>` : ""}
      <section class="lp-head"><div class="lp-ban" aria-hidden="true"><i></i><i></i><i></i></div>
        <div class="lp-id"><img src="${p.img}" alt=""><div class="tx"><h1>${esc(p.name)}</h1><p class="role">${esc([p.role || "SkillRadius learner", p.city].filter(Boolean).join(" · "))}</p></div>${s.on ? `<div class="btn-row"><button class="btn" id="copy">${icon("copy")}Copy link</button><a class="btn ghost" target="_blank" rel="noopener" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(location.href)}">${icon("share")}LinkedIn</a></div>` : ""}</div>
        ${p.bio ? `<p class="lp-bio">${esc(p.bio)}</p>` : edit ? `<p class="lp-bio">Tell people who you are and what you're learning. <a class="link" href="profile.html">Add a short bio</a></p>` : ""}</section>
      <div class="lp-grid"><div>${certs}${projects}</div><div>${side}</div></div></div>`;
  }
  host.addEventListener("change", e => { const k = e.target.dataset.set; if (!k) return; SR.store.set("publicProfile", { ...settings(), [k]: e.target.checked }); render(); const i = $(`[data-set="${k}"]`); i && i.focus(); if (k === "on") SR.toast(e.target.checked ? "Your profile is public" : "Your profile is private"); });
  host.addEventListener("click", e => {
    if (e.target.closest("#pv")) { preview = !preview; render(); }
    if (e.target.closest("#copy")) (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(() => SR.toast("Profile link copied"), () => SR.toast("Copy the link from your browser's address bar"));
    const d = e.target.closest("[data-del]"); if (d) { const a = SR.store.get("projects", []); a.splice(+d.dataset.del, 1); SR.store.set("projects", a); render(); SR.toast("Project removed"); }
    if (e.target.closest("#add")) SR.modal(`<h2>Add a project</h2><form class="stack" novalidate><div class="field"><label for="pj-t">Project name <span class="req">*</span></label><input id="pj-t" maxlength="80"></div><div class="field"><label for="pj-l">Link <span class="req">*</span></label><input id="pj-l" type="url" placeholder="https://"></div><div class="field"><label for="pj-a">What did you build?</label><textarea id="pj-a" maxlength="240" style="min-height:80px"></textarea></div><div class="btn-row"><button class="btn plain" type="button" data-close>Cancel</button><button class="btn" type="submit">Add project</button></div></form>`, m => {
      const t = m.querySelector("#pj-t"), l = m.querySelector("#pj-l"), okT = !!t.value.trim(), okL = /^https?:\/\/\S+\.\S+/.test(l.value.trim());
      SR.fieldError(t, okT ? "" : "Enter a project name."); SR.fieldError(l, okL ? "" : "Enter a full link starting with https://"); if (!okT || !okL) return false;
      SR.store.set("projects", [...(SR.store.get("projects", []) || []), { title: t.value.trim(), link: l.value.trim(), about: m.querySelector("#pj-a").value.trim() }]); render(); SR.toast("Project added");
    });
  });
  addEventListener("hashchange", () => location.reload());
  render();
})();
