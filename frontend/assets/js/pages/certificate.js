/* Certificate — certificate.html#<CERT-ID>
   Renders the learner's own certificates, plus any public record in the
   registry (so a shared link works for employers too). */
(function () {
  const { $, esc, icon, fmtDate } = SR;
  const id = SR.hashId().toUpperCase();
  const user = SR.auth.user();
  const mine = user ? (SR.store.get("certificates", []) || []).find(c => c.id === id) : null;
  const reg = SR.registry[id];
  if (!mine && !reg) {
    $("#main").innerHTML = `<div class="wrap narrow"><div class="empty" style="margin-top:40px">${icon("file")}<h3>Certificate not found</h3><p>We couldn't find a certificate with the ID “${esc(id)}”.</p><div class="btn-row"><a class="btn" href="verify.html">Verify another ID</a>${user ? `<a class="btn ghost" href="dashboard.html#certificates">My certificates</a>` : ""}</div></div></div>`;
    return;
  }

  const prog = mine && mine.kind === "Certification" ? SR.cert(mine.ref) : null;
  const course = mine && mine.kind === "Course" ? SR.course(mine.ref) : null;
  const regCert = reg && !mine ? SR.certifications.find(c => c.code === reg.code) : null;
  const isCert = mine ? mine.kind === "Certification" : !!regCert;
  const p = prog || regCert;
  const passed = (mine || reg).score || "";
  const d = {
    name: mine ? `${user.firstName} ${user.lastName || ""}`.trim() : reg.name,
    program: mine ? mine.title : reg.program,
    code: p ? p.code : reg && !mine ? reg.code : "",
    level: p ? p.level : "",
    issued: mine ? mine.issued : reg.issued,
    score: /\d/.test(passed) ? passed : "",
    exam: p ? p.exam : null,
    duration: p ? "" : course ? `${course.hours} hours` : "",
    skills: (p ? p.skills : course ? course.outcomes.map(o => o.split(" ").slice(0, 3).join(" ")) : []).slice(0, 4),
    valid: mine ? (mine.validYears ? new Date(new Date(mine.issued).setFullYear(new Date(mine.issued).getFullYear() + mine.validYears)) : null) : reg.valid
  };
  const ym = (k, v) => { const t = new Date(v); return `&${k}Year=${t.getFullYear()}&${k}Month=${t.getMonth() + 1}`; };
  const fresh = mine && Date.now() - mine.issued < 2 * 864e5;
  document.title = `${d.program} · Certificate · SkillRadius`;

  $("#main").innerHTML = `
  <div class="wrap" style="max-width:1000px">
    ${user && mine ? `<ol class="crumbs"><li><a href="dashboard.html">My Learning</a></li><li><a href="dashboard.html#certificates">Certificates</a></li><li>${esc(id)}</li></ol>` : ""}
    ${fresh ? `<div class="center congrats" style="margin-bottom:22px"><h1 style="font-size:clamp(22px,3vw,28px);font-weight:600">🎉 Congratulations! Your Certificate is Ready</h1><p class="muted" style="margin-top:6px">You have successfully ${prog ? `passed the ${esc(prog.title)} exam with ${esc(passed.split(" ")[0])} score` : `completed ${esc(d.program)}`}.</p></div>` : ""}

    <div class="cx-view" id="view">${SR.certSheet({ ...d, id, isCert }, "sheet")}</div>
    <button class="cx-zoom no-print" id="zoom" type="button" aria-pressed="false">${icon("search")}<span>View larger</span></button>

    <div class="cert-actions no-print">
      <button class="btn" id="pdf">${icon("download")}Download PDF</button>
      <a class="btn ghost" target="_blank" rel="noopener" href="https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(d.program)}&organizationName=SkillRadius${ym("issue", d.issued)}${d.valid ? ym("expiration", d.valid) : ""}&certUrl=${encodeURIComponent(SR.certIssuer.verifyUrl + id)}&certId=${encodeURIComponent(id)}">${icon("share")}Add to LinkedIn</a>
      <a class="btn ghost" href="verify.html#${encodeURIComponent(id)}">${icon("search")}Verify Certificate</a>
      <button class="btn plain" id="copy">${icon("copy")}Copy link</button>
      ${user ? `<a class="btn plain" href="dashboard.html#certificates">${icon("arrowl")}Back to Hub</a>` : ""}
    </div>
    <section class="cx-badge no-print"><canvas id="badge" role="img" aria-label="Digital badge for ${esc(d.program)}"></canvas><div><h2>Digital badge</h2><p>Use it on your CV, portfolio or email signature, and link it to the Verify page so people can check it.</p><button class="btn" id="badge-dl" type="button">${icon("download")}Download badge</button></div></section>
    <p class="tiny muted center no-print" style="margin-top:14px">Your certificate is permanently stored in your SkillRadius account and can be verified at skillradius.in/verify.</p>
  </div>`;

  SR.certBadge($("#badge"), { ...d, isCert });
  $("#badge-dl").addEventListener("click", () => $("#badge").toBlob(b => { const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `SkillRadius badge ${id}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }));
  $("#zoom").addEventListener("click", e => {
    const on = $("#view").classList.toggle("big"), b = e.currentTarget;
    b.setAttribute("aria-pressed", on); b.querySelector("span").textContent = on ? "Fit to screen" : "View larger";
  });
  $("#pdf").addEventListener("click", () => {
    // Opens the browser's print dialog; choose "Save as PDF". The print CSS prints only the certificate.
    try { window.print(); } catch { }
    setTimeout(() => SR.toast("Choose “Save as PDF” in the print dialog to download"), 300);
  });
  $("#copy").addEventListener("click", () => (navigator.clipboard ? navigator.clipboard.writeText(location.href) : Promise.reject()).then(() => SR.toast("Certificate link copied"), () => SR.toast("Copy this link: " + location.href)));
})();
addEventListener("hashchange", () => location.reload());
