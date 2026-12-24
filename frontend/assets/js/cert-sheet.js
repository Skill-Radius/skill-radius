/* The SkillRadius certificate as one reusable drawing: the certificate page,
   and the previews on the certification pages, all come from here.
   Needs vendor/qrcode.js and certificate.css. Names and company: SR.certIssuer. */
(function () {
  const { esc, fmtDate } = SR; let made = 0;
  SR.certSheet = function (d, domId) {
  const { id, isCert } = d, u = "cx" + (++made);
  const issuer = SR.certIssuer;
  const day = v => fmtDate(v, { day: "numeric", month: "short", year: "numeric" });
  const facts = [["Issued", day(d.issued)], ["Expires", d.valid ? day(d.valid) : "Does not expire"], d.exam && ["Examination", `Proctored, ${d.exam.questions} questions, ${d.exam.minutes} min`], !isCert && d.duration && ["Course length", d.duration], d.score && ["Result", d.score]].filter(Boolean);
  // A hairline made of tiny repeated text: sharp in a real print, blurred in a photocopy
  const micro = `SKILLRADIUS ${id} `.repeat(14);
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
      <defs><path id="${u}-arc" d="M100 100m-67 0a67 67 0 1 1 134 0a67 67 0 1 1 -134 0"/></defs>
      <defs><linearGradient id="${u}-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#c3cfff"/><stop offset=".6" stop-color="#fff"/><stop offset="1" stop-color="#aab9f7"/></linearGradient><linearGradient id="${u}-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3c5ac7"/><stop offset="1" stop-color="#14287a"/></linearGradient></defs>
      <path d="${Array.from({ length: 96 }, (_, i) => { const a = i / 96 * Math.PI * 2, r = i % 2 ? 95 : 99.5; return `${i ? "L" : "M"}${(100 + r * Math.cos(a)).toFixed(1)} ${(100 + r * Math.sin(a)).toFixed(1)}`; }).join("")}z" fill="url(#${u}-rim)"/>
      <circle cx="100" cy="100" r="88" fill="url(#${u}-ring)"/>
      <circle cx="100" cy="100" r="84.5" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".9"/>
      <circle cx="100" cy="100" r="59" fill="#fff"/>
      <circle cx="100" cy="100" r="54.5" fill="none" stroke="#3c5ac7" stroke-opacity=".35" stroke-width=".9"/>
      <text font-size="14" font-weight="700" fill="#fff"><textPath href="#${u}-arc" textLength="418" lengthAdjust="spacing">SKILLRADIUS • ${isCert ? "CERTIFIED PROFESSIONAL" : "COURSE COMPLETED"} • ${new Date(d.issued).getFullYear()} • </textPath></text>
      <svg x="70" y="70" width="60" height="60" viewBox="0 0 51 51">${SR.logo().replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>
    </svg>`;
  return `<div class="cx" ${domId ? `id="${domId}"` : ""} role="img" aria-label="${isCert ? "Certification" : "Course completion"} certificate for ${esc(d.name)}, ${esc(d.program)}, ID ${esc(id)}">
      <div class="cx-side">
        <svg class="cx-art" viewBox="0 0 290 707" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="${u}-bg" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#2f4ecb"/><stop offset=".6" stop-color="#1c37a0"/><stop offset="1" stop-color="#101f63"/></linearGradient></defs>
          <path d="M0 0H290V707H0z" fill="url(#${u}-bg)"/>
          <g fill="none" stroke="#fff" stroke-width=".7">${Array.from({ length: 14 }, (_, i) => `<circle cx="145" cy="330" r="${124 + i * 24}" stroke-opacity="${(.17 - i * .009).toFixed(3)}"/>`).join("")}</g>
        </svg>
        <div class="cx-brand"><span>${SR.logo()}</span>SkillRadius</div>
        ${seal}
        <div class="cx-check"><div class="cx-qr">${qr}</div><div><b>Scan to verify</b><span>skillradius.in/verify</span></div></div>
      </div>
      <div class="cx-main">
        <div class="cx-head"><h2>${isCert ? "Professional Certification" : "Certificate of Completion"}</h2><div class="cx-id"><span>Credential ID</span><b>${esc(id)}</b></div></div>
        <div class="cx-body">
          <p>This certifies that</p>
          <div class="cx-name" style="font-size:${fit(d.name, 6.4, 122)}cqw">${esc(d.name)}</div>
          <div class="cx-micro" aria-hidden="true">${esc(micro)}</div>
          <p>${isCert ? `has met the requirements of the ${esc(issuer.company)} certification programme, including a proctored examination, and has earned the credential` : d.live ? `has completed the ${esc(issuer.company)} industrial training, including its final project` : `has completed every lesson and assessment of the ${esc(issuer.company)} course`}</p>
          <div class="cx-prog" style="font-size:${fit(d.program, 3.4, 124)}cqw">${esc(d.program)}</div>
          ${d.level || d.code ? `<div class="cx-lvl">${[d.level, d.code && "Program code " + d.code].filter(Boolean).map(esc).join("<i></i>")}</div>` : ""}
          ${isCert && d.skills.length ? `<p class="cx-skills"><b>Skills assessed:</b> ${d.skills.map(esc).join(", ")}</p>` : ""}
        </div>
        <dl class="cx-facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
        <div class="cx-signs">${issuer.signers.map(g => `<div>${g.sign ? `<img src="${esc(g.sign)}" alt="">` : `<i>${esc(g.short)}</i>`}<b>${esc(g.name)}</b><span>${esc(g.role)}</span></div>`).join("")}</div>
        <div class="cx-foot"><span>Check that this credential is current at <b>skillradius.in/verify</b></span><span>Issued by ${esc(issuer.company)}</span></div>
      </div>
    </div>`;
  };

  // Digital badge for LinkedIn, CVs and email signatures, drawn on a canvas so it saves as a PNG
  SR.certBadge = async function (cv, d) {
    const S = 800, c = cv.getContext("2d"), F = '"Instrument Sans", Arial, sans-serif', mid = S / 2; cv.width = cv.height = S;
    try { await Promise.all([600, 700].map(w => document.fonts.load(`${w} 40px "Instrument Sans"`))); } catch { }
    const disc = (r, fill) => { c.beginPath(); c.arc(mid, mid, r, 0, Math.PI * 2); c.fillStyle = fill; c.fill(); };
    const grad = (a, b) => { const g = c.createLinearGradient(100, 60, 700, 740); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
    c.beginPath(); for (let i = 0; i < 120; i++) { const a = i / 120 * Math.PI * 2, r = i % 2 ? 380 : 394; c[i ? "lineTo" : "moveTo"](mid + r * Math.cos(a), mid + r * Math.sin(a)); } c.closePath(); c.fillStyle = grad("#e6ecff", "#9fb0f5"); c.fill();
    disc(360, grad("#3c5ac7", "#101f63")); disc(264, "#fff");
    c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 2.5; c.beginPath(); c.arc(mid, mid, 346, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = "rgba(60,90,199,.35)"; c.beginPath(); c.arc(mid, mid, 250, 0, Math.PI * 2); c.stroke();
    c.textAlign = "center"; c.textBaseline = "middle";
    // Words that follow the ring; lower text runs the other way so it reads upright
    const around = (t, r, low) => { c.font = `700 44px ${F}`; c.fillStyle = "#fff"; const gap = 7, w = [...t].map(x => c.measureText(x).width + gap), sum = w.reduce((x, y) => x + y, 0); let at = -sum / 2; [...t].forEach((x, i) => { const a = (at + w[i] / 2) / r; c.save(); c.translate(mid, mid); c.rotate(low ? -a : a); c.translate(0, low ? r : -r); c.fillText(x, 0, 0); c.restore(); at += w[i]; }); };
    around("SKILLRADIUS", 305); around(d.isCert ? "CERTIFIED PROFESSIONAL" : "COURSE COMPLETED", 305, true);
    const logo = new Image(); await new Promise(ok => { logo.onload = logo.onerror = ok; logo.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="104" height="104" viewBox="0 0 51 51">${SR.logo().replace(/^<svg[^>]*>|<\/svg>$/g, "")}</svg>`); });
    try { c.drawImage(logo, mid - 46, 196, 92, 92); } catch { }
    const words = d.program.replace(/^Certified\s+/, "").split(" "); let size = 58, lines;
    do { c.font = `700 ${size}px ${F}`; lines = [""]; words.forEach(w => { const t = (lines[lines.length - 1] + " " + w).trim(); if (c.measureText(t).width > 400 && lines[lines.length - 1]) lines.push(w); else lines[lines.length - 1] = t; }); size -= 3; } while ((lines.length > 3 || lines.some(l => c.measureText(l).width > 430)) && size > 26);
    const lh = (size + 3) * 1.12, top = 408 - (lines.length - 1) * lh / 2; c.fillStyle = "#14287a"; lines.forEach((l, i) => c.fillText(l, mid, top + i * lh));
    c.font = `600 30px ${F}`; c.fillStyle = "#3c5ac7"; c.fillText(d.isCert ? `Valid to ${fmtDate(d.valid, { month: "short", year: "numeric" })}` : `Issued ${fmtDate(d.issued, { month: "short", year: "numeric" })}`, mid, 556);
  };
})();
