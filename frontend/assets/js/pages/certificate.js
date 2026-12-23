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
  // Artwork, drawn on a 1000 x 707 sheet: engraved frame, scooped "radius" corners, rosette watermark
  const art = (() => {
    const W = 1000, H = 707, B = 30, R = 58;
    const paper = (i, r) => `M${B + i + r} ${B + i}H${W - B - i - r}A${r} ${r} 0 0 0 ${W - B - i} ${B + i + r}V${H - B - i - r}A${r} ${r} 0 0 0 ${W - B - i - r} ${H - B - i}H${B + i + r}A${r} ${r} 0 0 0 ${B + i} ${H - B - i - r}V${B + i + r}A${r} ${r} 0 0 0 ${B + i + r} ${B + i}z`;
    const wave = (from, to, mid, phase, vertical) => {
      const n = Math.round((to - from) / 2), k = Math.round((to - from) / 26) * Math.PI * 2; let q = "";
      for (let i = 0; i <= n; i++) { const t = i / n, u = (from + (to - from) * t).toFixed(1), v = (mid + 8.5 * Math.sin(k * t + phase)).toFixed(1); q += `${i ? "L" : "M"}${vertical ? v + " " + u : u + " " + v}`; }
      return q;
    };
    let weave = "";
    for (let i = 0; i < 6; i++) { const f = i * Math.PI / 3; weave += wave(B + R, W - B - R, B / 2, f) + wave(B + R, W - B - R, H - B / 2, f) + wave(B + R, H - B - R, B / 2, f, 1) + wave(B + R, H - B - R, W - B / 2, f, 1); }
    const corner = [[B, B], [W - B, B], [B, H - B], [W - B, H - B]].map(([x, y]) => [10, 19, 28, 37, 46].map((r, i) => i ? `<circle cx="${x}" cy="${y}" r="${r}"/>` : `<circle cx="${x}" cy="${y}" r="10" fill="#bd9343" stroke="none"/><circle cx="${x}" cy="${y}" r="7.4" fill="#e9cf86" stroke="none"/>`).join("")).join("");
    const rosette = Array.from({ length: 30 }, (_, i) => `<ellipse cx="500" cy="345" rx="262" ry="118" transform="rotate(${i * 6} 500 345)"/>`).join("");
    return `<svg class="dp-art" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <defs>
        <linearGradient id="dp-navy" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a48c4"/><stop offset=".5" stop-color="#14287a"/><stop offset="1" stop-color="#2a48c4"/></linearGradient>
        <linearGradient id="dp-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#9a7228"/><stop offset=".28" stop-color="#f0dc9c"/><stop offset=".5" stop-color="#bd9343"/><stop offset=".74" stop-color="#f7ebbd"/><stop offset="1" stop-color="#97702a"/></linearGradient>
      </defs>
      <path d="M0 0H${W}V${H}H0z" fill="url(#dp-navy)"/>
      <path d="${weave}" fill="none" stroke="#c4d0ff" stroke-opacity=".55" stroke-width=".6"/>
      <path d="${paper(0, R)}" fill="#fff"/>
      <g fill="none" stroke="#3c5ac7" stroke-opacity=".085" stroke-width=".8">${rosette}</g>
      <g fill="none" stroke="#c4d0ff" stroke-opacity=".6" stroke-width=".8">${corner}</g>
      <path d="${paper(0, R)}" fill="none" stroke="url(#dp-gold)" stroke-width="2.4"/>
      <path d="${paper(8, R)}" fill="none" stroke="#14287a" stroke-opacity=".45" stroke-width=".8"/>
    </svg>`;
  })();
  const seal = `<svg class="dp-seal" viewBox="0 0 200 236" aria-hidden="true">
      <defs><path id="dp-arc" d="M100 100m-69 0a69 69 0 1 1 138 0a69 69 0 1 1 -138 0"/></defs>
      <path d="M58 150L40 232l28-16 18 20 16-78z" fill="#14287a"/><path d="M142 150l18 82-28-16-18 20-16-78z" fill="#2a48c4"/>
      <path d="${Array.from({ length: 96 }, (_, i) => { const a = i / 96 * Math.PI * 2, r = i % 2 ? 93 : 99; return `${i ? "L" : "M"}${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`; }).join("")}z" fill="url(#dp-gold)"/>
      <circle cx="100" cy="100" r="87" fill="none" stroke="#fff8dc" stroke-width="1.4"/>
      <circle cx="100" cy="100" r="57" fill="url(#dp-navy)" stroke="#fff8dc" stroke-width="2"/>
      <circle cx="100" cy="100" r="50" fill="none" stroke="#c4d0ff" stroke-opacity=".5" stroke-width=".8"/>
      <text font-size="14" font-weight="700" fill="#14287a"><textPath href="#dp-arc" textLength="425" lengthAdjust="spacing">SKILLRADIUS • ${isCert ? "CERTIFIED PROFESSIONAL" : "COURSE COMPLETED"} • ${new Date(d.issued).getFullYear()} • </textPath></text>
      <circle cx="100" cy="100" r="37" fill="#fff"/>
      <svg x="77" y="77" width="46" height="46" viewBox="0 0 51 51">${SR.logo().replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>
    </svg>`;
  const sign = g => `<div class="dp-sign">${g.sign ? `<img src="${esc(g.sign)}" alt="">` : `<i>${esc(g.short)}</i>`}<b>${esc(g.name)}</b><span>${esc(g.role)}</span></div>`;
  const fresh = mine && Date.now() - mine.issued < 2 * 864e5;
  document.title = `${d.program} · Certificate · SkillRadius`;

  $("#main").innerHTML = `
  <div class="wrap" style="max-width:1000px">
    ${user && mine ? `<ol class="crumbs"><li><a href="dashboard.html">My Learning</a></li><li><a href="dashboard.html#certificates">Certificates</a></li><li>${esc(id)}</li></ol>` : ""}
    ${fresh ? `<div class="center congrats" style="margin-bottom:22px"><h1 style="font-size:clamp(22px,3vw,28px);font-weight:600">🎉 Congratulations! Your Certificate is Ready</h1><p class="muted" style="margin-top:6px">You have successfully ${prog ? `passed the ${esc(prog.title)} exam with ${esc(passed.split(" ")[0])} score` : `completed ${esc(d.program)}`}.</p></div>` : ""}

    <div class="cx-view" id="view"><div class="dp" id="sheet" role="img" aria-label="${isCert ? "Certification" : "Course completion"} certificate for ${esc(d.name)}, ${esc(d.program)}, ID ${esc(id)}">
      ${art}
      <div class="dp-in">
        <div class="dp-top">
          <div class="dp-brand">${SR.logo()}<span>SkillRadius</span></div>
          <div class="dp-check"><div><span>Scan to verify</span><b>${esc(id)}</b><span>skillradius.in/verify</span></div><div class="dp-qr">${qr}</div></div>
        </div>
        <div class="dp-mid">
          <h2>${isCert ? "Certificate of Achievement" : "Certificate of Completion"}</h2>
          <p>This is to certify that</p>
          <div class="dp-name" style="font-size:${fit(d.name, 6.9, 168)}cqw">${esc(d.name)}</div>
          <svg class="dp-rule" viewBox="0 0 400 12" aria-hidden="true"><path d="M0 6h184M216 6h184" stroke="#bd9343" stroke-width="1"/><path d="M200 0l6 6-6 6-6-6z" fill="#bd9343"/></svg>
          <p>${isCert ? "has passed the certification exam and is awarded the title" : "has successfully completed the course"}</p>
          <div class="dp-prog" style="font-size:${fit(d.program, 2.9, 128)}cqw">${esc(d.program)}</div>
          ${d.level || d.code ? `<div class="dp-lvl">${[d.level, d.code].filter(Boolean).map(esc).join(" · ")}</div>` : ""}
          ${d.skills.length ? `<div class="dp-skills">${d.skills.map(esc).join("<i></i>")}</div>` : ""}
          <dl class="dp-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        </div>
        <div class="dp-end">${sign(issuer.signers[0])}${seal}${sign(issuer.signers[1])}</div>
        <div class="dp-foot">Issued by ${esc(issuer.company)}</div>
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
