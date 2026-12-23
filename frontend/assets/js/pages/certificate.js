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
    duration: p ? `${p.months} months` : course ? `${course.hours} hours` : "",
    skills: (p ? p.skills : course ? course.outcomes.map(o => o.split(" ").slice(0, 3).join(" ")) : []).slice(0, 4),
    valid: mine ? (mine.validYears ? new Date(new Date(mine.issued).setFullYear(new Date(mine.issued).getFullYear() + mine.validYears)) : null) : reg.valid
  };
  const issuer = SR.certIssuer;
  const day = v => fmtDate(v, { day: "numeric", month: "short", year: "numeric" });
  const facts = [["Issued on", day(d.issued)], d.score && ["Result", d.score], d.duration && ["Duration", d.duration], ["Valid until", d.valid ? day(d.valid) : "No expiry"]].filter(Boolean);
  // Long names and titles step down in size so they never wrap badly or overflow
  const fit = (t, max, room) => Math.min(max, room / Math.max(t.length, 1)).toFixed(2);
  const qr = (() => {
    const q = qrcode(0, "M"); q.addData(issuer.verifyUrl + encodeURIComponent(id)); q.make();
    const n = q.getModuleCount(); let path = "";
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) path += `M${c} ${r}h1v1h-1z`;
    return `<svg viewBox="-2 -2 ${n + 4} ${n + 4}" shape-rendering="crispEdges" aria-hidden="true"><path d="${path}" fill="#14287a"/></svg>`;
  })();
  const rings = (cx, cy, list, extra = "") => list.map(r => `<circle cx="${cx}" cy="${cy}" r="${r}" ${extra}/>`).join("");
  const seal = `<svg class="cx-seal" viewBox="0 0 200 200" aria-hidden="true">
      <defs><path id="cx-arc" d="M100 100m-67 0a67 67 0 1 1 134 0a67 67 0 1 1 -134 0"/></defs>
      <defs><linearGradient id="cx-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#c3cfff"/><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#aab9f7"/></linearGradient><linearGradient id="cx-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3c5ac7"/><stop offset="1" stop-color="#14287a"/></linearGradient></defs>
      <path d="${Array.from({ length: 96 }, (_, i) => { const a = i / 96 * Math.PI * 2, r = i % 2 ? 95 : 99.5; return `${i ? "L" : "M"}${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`; }).join("")}z" fill="url(#cx-rim)"/>
      <circle cx="100" cy="100" r="88" fill="url(#cx-ring)"/>
      <circle cx="100" cy="100" r="84.5" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".9"/>
      <circle cx="100" cy="100" r="59" fill="#fff"/>
      <circle cx="100" cy="100" r="54.5" fill="none" stroke="#3c5ac7" stroke-opacity=".35" stroke-width=".9"/>
      <text font-size="14" font-weight="700" fill="#fff"><textPath href="#cx-arc" textLength="418" lengthAdjust="spacing">SKILLRADIUS • ${isCert ? "CERTIFIED PROFESSIONAL" : "COURSE COMPLETED"} • ${new Date(d.issued).getFullYear()} • </textPath></text>
      <svg x="70" y="70" width="60" height="60" viewBox="0 0 51 51">${SR.logo().replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>
    </svg>`;
  const fresh = mine && Date.now() - mine.issued < 2 * 864e5;
  document.title = `${d.program} · Certificate · SkillRadius`;

  $("#main").innerHTML = `
  <div class="wrap" style="max-width:1000px">
    ${user && mine ? `<ol class="crumbs"><li><a href="dashboard.html">My Learning</a></li><li><a href="dashboard.html#certificates">Certificates</a></li><li>${esc(id)}</li></ol>` : ""}
    ${fresh ? `<div class="center congrats" style="margin-bottom:22px"><h1 style="font-size:clamp(22px,3vw,28px);font-weight:600">🎉 Congratulations! Your Certificate is Ready</h1><p class="muted" style="margin-top:6px">You have successfully ${prog ? `passed the ${esc(prog.title)} exam with ${esc(passed.split(" ")[0])} score` : `completed ${esc(d.program)}`}.</p></div>` : ""}

    <div class="cx-view" id="view"><div class="cx" id="sheet" role="img" aria-label="${isCert ? "Certification" : "Course completion"} certificate for ${esc(d.name)}, ${esc(d.program)}, ID ${esc(id)}">
      <div class="cx-side">
        <svg class="cx-art" viewBox="0 0 290 707" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="cx-bg" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#4a68e0"/><stop offset=".5" stop-color="#2a48c4"/><stop offset="1" stop-color="#14287a"/></linearGradient></defs>
          <path d="M0 0H290V707H0z" fill="url(#cx-bg)"/>
          <g fill="none" stroke="#fff" stroke-width=".8">${Array.from({ length: 26 }, (_, i) => `<circle cx="145" cy="330" r="${112 + i * 12}" stroke-opacity="${(.24 - i * .0075).toFixed(3)}"/>`).join("")}</g>
          <path d="M290 0v96A96 96 0 0 1 194 0z" fill="#fff" fill-opacity=".12"/><path d="M0 707V600a107 107 0 0 1 107 107z" fill="#fff" fill-opacity=".08"/>
        </svg>
        <div class="cx-brand"><span>${SR.logo()}</span>SkillRadius</div>
        ${seal}
        <div class="cx-check"><div class="cx-qr">${qr}</div><div><b>Scan to verify</b><span>or visit skillradius.in/verify</span></div></div>
      </div>
      <div class="cx-main">
        <svg class="cx-lines" viewBox="0 0 710 707" aria-hidden="true"><g fill="none" stroke="#3c5ac7" stroke-opacity=".12">${rings(710, 0, [70, 96, 122, 148, 174])}</g><path d="M710 0v52A52 52 0 0 1 658 0z" fill="#3c5ac7"/><path d="M0 0h5v707H0z" fill="#96a7ff"/></svg>
        <div class="cx-head"><small>${isCert ? "Professional certification" : "Course certificate"}</small><h2>${isCert ? "Certificate of Achievement" : "Certificate of Completion"}</h2></div>
        <div class="cx-body">
          <p>This is to certify that</p>
          <div class="cx-name" style="font-size:${fit(d.name, 6.2, 116)}cqw">${esc(d.name)}</div>
          <p>${isCert ? "has passed the certification exam and is awarded the title" : "has successfully completed the course"}</p>
          <div class="cx-prog" style="font-size:${fit(d.program, 3.1, 118)}cqw">${esc(d.program)}</div>
          ${d.level || d.code ? `<div class="cx-lvl">${[d.level, d.code].filter(Boolean).map(esc).join(" · ")}</div>` : ""}
          ${d.skills.length ? `<div class="cx-skills">${d.skills.map(s => `<span>${esc(s)}</span>`).join("")}</div>` : ""}
        </div>
        <dl class="cx-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        <div class="cx-signs">${issuer.signers.map(g => `<div>${g.sign ? `<img src="${esc(g.sign)}" alt="">` : `<i>${esc(g.short)}</i>`}<b>${esc(g.name)}</b><span>${esc(g.role)}</span></div>`).join("")}</div>
        <div class="cx-foot"><span>Certificate ID <b>${esc(id)}</b></span><span>Issued by ${esc(issuer.company)}</span></div>
      </div>
    </div></div>
    <button class="cx-zoom no-print" id="zoom" type="button" aria-pressed="false">${icon("search")}<span>View larger</span></button>

    <div class="cert-actions no-print">
      <button class="btn" id="pdf">${icon("download")}Download PDF</button>
      <a class="btn ghost" target="_blank" rel="noopener" href="https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(d.program)}&organizationName=SkillRadius&certId=${encodeURIComponent(id)}">${icon("share")}Share to LinkedIn</a>
      <a class="btn ghost" href="verify.html#${encodeURIComponent(id)}">${icon("search")}Verify Certificate</a>
      <button class="btn plain" id="copy">${icon("copy")}Copy link</button>
      ${user ? `<a class="btn plain" href="dashboard.html#certificates">${icon("arrowl")}Back to Hub</a>` : ""}
    </div>
    <p class="tiny muted center no-print" style="margin-top:14px">Your certificate is permanently stored in your SkillRadius account and can be verified at skillradius.in/verify.</p>
  </div>`;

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
