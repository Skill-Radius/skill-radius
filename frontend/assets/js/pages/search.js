/* Site search: search.html#q=python&in=Courses */
(function () {
  const { $, esc, icon, inr } = SR;
  const go = (k, ic, t, s, href, img, more) => ({ k, ic, t, s, href, img, hay: [t, s, more || ""].join(" ").toLowerCase(), tl: t.toLowerCase() });
  const pages = [["Compare certifications", "See two or three side by side", "compare.html"], ["Verify a certificate", "Check a certificate ID", "verify.html"], ["For colleges", "Industrial training for your students", "colleges.html"], ["For business", "Train your team", "business.html"], ["Placements", "Resume, mock interviews and referrals", "placements.html"], ["Scholarships", "Student discount and financial aid", "scholarships.html"], ["Aptitude test", "Free test for the merit scholarship", "aptitude.html"], ["Refer & earn", "Invite a friend", "refer.html"], ["Become a trainer", "Teach with SkillRadius", "teach.html"], ["Careers", "Open roles and jobs", "careers.html"], ["Contact us", "Phone, email and address", "contact.html"], ["Support tickets", "Raise or track a ticket", "support.html"], ["Email preferences", "Choose emails or unsubscribe", "email-preferences.html"], ["Refund policy", "When you can get your money back", "refund-policy.html"], ["Privacy policy", "How we use your data", "privacy.html"], ["Terms & conditions", "Rules for using SkillRadius", "terms.html"], ["Grievance redressal", "Raise an unresolved complaint", "grievance.html"], ["About us", "Who we are", "about.html"]];
  const all = [
    ...SR.openTrainings().map(t => go("Industrial training", "training", t.title, `${t.batch} · ${t.days} · ${inr(t.price)}`, "training.html#" + t.id, SR.batchPic ? SR.batchPic(t) : t.img, [t.cat, t.summary, ...(t.topics || [])].join(" "))),
    ...SR.publicCerts().map(c => go("Certifications", "cert", c.title, `${c.code} · ${c.exam.questions} questions, ${c.exam.minutes} min · ${inr(c.price)}`, "certification.html#" + c.id, c.img, [...c.skills, ...c.modules].join(" "))),
    ...SR.publicCourses().map(c => go("Courses", "book", c.title, `${c.cat} · ${c.hours} hours · ${c.price ? inr(c.price) : "Free"}`, "course.html#" + c.id, c.img, [c.summary, c.sub, ...(c.skills || [])].join(" "))),
    ...SR.paths.map(p => go("Career paths", "target", p.title, `${p.months} months · ${inr(p.price)}`, "path.html#" + p.id, "", [p.summary, ...p.skills].join(" "))),
    ...Object.entries(SR.instructors).map(([id, t]) => ({ ...t, id })).map(t => go("Trainers", "userc", t.name, t.role || t.title || "SkillRadius trainer", "instructor.html#" + t.id, t.logo ? "" : t.photo, t.bio)),
    ...SR.events.map(e => go("Events", "cal", e.title, `${e.type} · Free`, "event.html#" + e.id, "", [e.desc, ...e.topics].join(" "))),
    ...SR.posts.map(p => go("Articles", "file", p.title, p.excerpt, "article.html#" + p.slug, "", p.cat)),
    ...SR.help.flatMap(c => c.items.map(([q, a]) => go("Help", "help", q, a, "help.html#q=" + encodeURIComponent(q), "", c.title))),
    ...pages.map(([t, s, h]) => go("Pages", "file", t, s, h))
  ];
  // Little words are ignored, so "how do I get a refund" finds refunds
  const STOP = new Set("a an the for and of in to on i me my is are do does you your have has get there any can will what which how want about with from".split(" "));
  const words = () => { const w = q.toLowerCase().split(/[^\p{L}\p{N}+#.]+/u).filter(Boolean), k = w.filter(x => !STOP.has(x)); return k.length ? k : w; };
  let q = "", kind = "";
  const mark = (s) => { const w = words().filter(x => x.length > 1).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); return w.length ? s.split(new RegExp(`(${w.join("|")})`, "ig")).map((x, i) => i % 2 ? `<mark>${esc(x)}</mark>` : esc(x)).join("") : esc(s); };
  // Every word must match. A word in the title counts more, and its start counts most.
  const find = () => { const w = words(); if (!w.length) return []; return all.map((x, i) => ({ x, i, n: w.every(v => x.hay.includes(v)) ? w.reduce((n, v) => n + (new RegExp("(^|\\W)" + v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(x.tl) ? 6 : x.tl.includes(v) ? 3 : 1), 0) : 0 })).filter(r => r.n).sort((a, b) => b.n - a.n || a.i - b.i).map(r => r.x); };
  const row = (x) => `<a class="sr-row" href="${x.href}">${x.img ? `<img src="${x.img}" alt="" loading="lazy">` : `<span class="ic">${icon(x.ic)}</span>`}<span class="tx"><small>${x.k}</small><b>${mark(x.t)}</b><span>${mark(x.s)}</span></span>${icon("chevr")}</a>`;
  function draw() {
    if (!q) {
      $("#count").textContent = ""; $("#kinds").innerHTML = "";
      $("#results").innerHTML = `<h2 class="sr-h">Popular searches</h2><div class="sr-pop">${["Python", "React", "Data analytics", "UI/UX", "Refund", "Certificate"].map(p => `<button type="button" data-q="${p}">${p}</button>`).join("")}</div><h2 class="sr-h">Starting soon</h2>${all.filter(x => x.k === "Industrial training").slice(0, 3).map(row).join("")}`; return;
    }
    const hits = find(), kinds = [...new Set(hits.map(x => x.k))]; if (kind && !kinds.includes(kind)) kind = "";
    const show = kind ? hits.filter(x => x.k === kind) : hits;
    $("#count").innerHTML = hits.length ? `<b>${show.length}</b> ${show.length === 1 ? "result" : "results"} for “${esc(q)}”` : "";
    $("#kinds").innerHTML = kinds.length > 1 ? ["", ...kinds].map(k => `<button type="button" class="bl-cat" aria-pressed="${k === kind}" data-k="${k}">${k || "All"}<span>${k ? hits.filter(x => x.k === k).length : hits.length}</span></button>`).join("") : "";
    $("#results").innerHTML = hits.length ? show.map(row).join("") : `<div class="sr-none"><h2>Nothing found for “${esc(q)}”</h2><p>Check the spelling, or try one word such as “Python” or “refund”.</p><div class="btn-row"><a class="btn" href="contact.html">Ask our team</a><a class="btn ghost" href="help.html">Help centre</a></div></div>`;
  }
  const read = () => { const p = new URLSearchParams(location.hash.slice(1)); q = (p.get("q") || "").trim().slice(0, 80); kind = p.get("in") || ""; $("#q").value = q; draw(); };
  const save = () => { const p = new URLSearchParams(); if (q) p.set("q", q); if (kind) p.set("in", kind); history.replaceState(null, "", location.pathname + (q ? "#" + p : "")); draw(); };
  $("#q").addEventListener("input", e => { q = e.target.value.trim().slice(0, 80); kind = ""; save(); });
  $("#sr-form").addEventListener("submit", e => { e.preventDefault(); $("#q").blur(); });
  document.addEventListener("click", e => { const k = e.target.closest("[data-k]"), p = e.target.closest("[data-q]"); if (k) { kind = k.dataset.k; save(); const b = document.querySelector('#kinds [aria-pressed="true"]'); if (b) b.focus({ preventScroll: true }); } else if (p) { q = $("#q").value = p.dataset.q; save(); } });
  addEventListener("hashchange", read); read();
  if (!q && matchMedia("(hover: hover)").matches) $("#q").focus({ preventScroll: true });
})();
