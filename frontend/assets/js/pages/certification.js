/* Certification detail — certification.html#<cert-id>
   Follows the Figma "Course Page" frame: hero + stat bar, course preview, what you'll get,
   career benefits, certificate banner, about the domain, curriculum.
   Enrolled learners see "Enrolled" with Take Test / View Notes (Figma "post Enrollment"). */
(function () {
  const { $, $$, esc, icon, inr, pct } = SR;
  const fi = (n, a = "") => SR.ficon(n, a);

  const LESSONS = ["Concepts & walkthrough video", "Hands-on exercise", "Module notes", "Module quiz"];

  let onScroll = () => {}; addEventListener("scroll", () => onScroll(), { passive: true });

  function render() {
    const [, id, spot] = location.hash.split("#"), c = SR.cert((id || "").split("/")[0]);  // #python#preview opens at the video
    if (!c) { location.replace(location.hash.length > 1 ? "404.html" : "certifications.html"); return; }
    document.title = c.title + " · SkillRadius";
    const enrolled = SR.isEnrolled("certs", c.id);
    const done = Math.min((SR.store.get("certprog", {}) || {})[c.id] || 0, c.modules.length);
    const ready = done >= c.modules.length;
    const certificate = (SR.store.get("certificates", []) || []).find(x => x.ref === c.id);
    const attempts = ((SR.store.get("attempts", {}) || {})[c.id]) || [];
    const passed = attempts.some(a => SR.examPassed(c, a));
    const mock = (SR.store.get("mocks", {}) || {})[c.id];
    const area = c.title.replace(/^Certified (Advanced )?/, "");
    const short = area.replace(/ Development$| Design$/, (m) => m);

    const wait = c.exam.retakeDays;
    const related = SR.publicCerts().filter(x => x.id !== c.id && !SR.isEnrolled("certs", x.id)).sort((x, y) => (y.cat === c.cat) - (x.cat === c.cat)).slice(0, 3);

    const video = `data-video data-v-title="${esc(c.title)}" data-v-sub="Course preview · Industrial Certification in ${esc(area)}" data-v-poster="${c.img}" data-v-mins="3" data-v-src="${esc(c.video || "")}"`;
    const cta = enrolled
      ? `<p class="en">Enrolled ${fi("check")}</p><p class="small muted">Certificate valid for ${c.validity} years from completion date${ready ? "" : ` · ${done}/${c.modules.length} modules complete`}</p>
         <div class="cd-btns">
           ${ready ? `<a class="btn" href="exam-rules.html#${c.id}">Take Test</a>` : `<a class="btn" href="cert-notes.html#${c.id}/${done}" data-lock="1">Take Test</a>`}
           <a class="btn qt" href="cert-notes.html#${c.id}/${Math.min(done, c.modules.length - 1)}">View Notes</a>
           ${certificate ? `<a class="btn green" href="certificate.html#${certificate.id}">View Your Certificate</a>` : ""}
           <button class="btn qt" type="button" ${video}>${icon("playf")}Watch preview</button></div>`
      : `<div class="pr"><b>${inr(c.price)}</b><s>${inr(c.mrp)}</s></div>
         <div class="cd-btns"><a class="btn" href="checkout.html#cert/${c.id}">Enroll now</a><button class="btn qt" type="button" ${video}>${icon("playf")}Watch preview</button></div>
         <ul class="tk sm"><li>${icon("check")}7-day refund before your first attempt</li><li>${icon("check")}Free retakes${wait ? `, ${wait} days apart` : ""}</li><li>${icon("check")}Certificate with a unique ID</li></ul>`;
    const FAQ = [
      ["What happens if I fail the exam?", `You can retake it as many times as you need at no extra cost${wait ? `, with a ${wait}-day wait between attempts` : ""}. Your best score is the one that appears on your certificate.`],
      ["Who is this certification for?", `Professionals and final-year students who want to prove ${c.skills.slice(0, 3).join(", ")} skills to employers.`],
      ["How long do I have to finish?", `You get ${c.months} months of access to the study material and can sit the exam any time in that window.`],
      ["How do employers verify my certificate?", "Every certificate has a unique ID. Employers enter it on our Verify page to see your name, program, score and validity."],
      ["Can I get a refund?", "Yes. You can get a full refund within 7 days of purchase if you haven't attempted the proctored exam."],
      ["Do I need a course first?", "No. Study notes and mock tests are included with every certification."]
    ];

    $("#main").innerHTML = `
    <section class="hr dt"><div class="w">
      <div class="t">
        <nav class="crumb" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><a href="certifications.html">Certifications</a><span>/</span>${esc(short)}</nav>
        <h1>${esc(c.title)}</h1>
        <p class="lv">${esc(c.level)} (${esc(c.code)})</p>
        <p class="ld">${esc(c.summary)}</p>
        <dl class="ft"><div><dt>exam questions</dt><dd>${c.exam.questions}</dd></div><div><dt>time limit</dt><dd>${c.exam.minutes} min</dd></div><div><dt>study access</dt><dd>${c.months} months</dd></div><div><dt>certificate valid</dt><dd>${c.validity} years</dd></div></dl>
        <p class="nt">${c.enrolled ? `Rated ${c.rating} out of 5. ${c.enrolled.toLocaleString("en-IN")} learners enrolled. ` : ""}${c.passRate ? `${c.passRate}% pass rate.` : ""}<br>Updated ${esc(c.updated || "Jan 2026")}. First released ${esc(c.created || "Jan 2025")}.</p>
      </div>
      <div class="side"><svg class="dash" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="49.7"/></svg>
        <aside class="buy" aria-label="${enrolled ? "Your enrolment" : "Enrol"}"><img src="${c.img}" alt="" width="400" height="200"><div class="bb">${cta}</div></aside></div>
    </div></section>

    <div class="cd-bar"><div class="w">
      <nav class="cd-tabs" aria-label="On this page">${[["syllabus", "Syllabus"], ["exam", "Exam"], ["included", "What you get"], ["certificate", "Certificate"], ["faq", "Questions"]].map(([k, t]) => `<button type="button" data-go="${k}">${t}</button>`).join("")}</nav>
      ${enrolled ? "" : `<div class="cd-buy" id="buy"><b>${inr(c.price)}<s>${inr(c.mrp)}</s></b><a class="btn" href="checkout.html#cert/${c.id}">Enroll now</a></div>`}
    </div></div>

    ${enrolled ? `<section class="cd-hub"><div class="w">
      <div class="hub-card">
        <div class="hh"><h2>Your study modules</h2><span class="cd-pill ${ready ? "ok" : ""}">${done}/${c.modules.length} complete</span></div>
        <div class="bar" style="margin:12px 0 16px"><span style="width:${pct(done, c.modules.length)}%"></span></div>
        <ol class="hub-mods">${c.modules.map((m, i) => `<li class="${i < done ? "done" : i === done ? "cur" : ""}"><span class="n">${i < done ? fi("check") : i + 1}</span><a href="cert-notes.html#${c.id}/${i}/0">${esc(m)}</a><span class="st">${i < done ? "Done" : i === done ? "Continue →" : fi("lock")}</span></li>`).join("")}</ol>
      </div>
      <div class="hub-card">
        <div class="hh"><h2>Proctored exam</h2><span class="cd-pill ${passed ? "ok" : ""}">${passed ? "Passed" : ready ? "Unlocked" : "Locked"}</span></div>
        <div class="exam4"><div><b>${c.exam.questions}</b><span>Questions</span></div><div><b>${c.exam.minutes} min</b><span>Duration</span></div><div><b>${SR.passMark(c)}</b><span>Pass score</span></div><div><b>${c.exam.retakeDays ? c.exam.retakeDays + " days" : "∞"}</b><span>${c.exam.retakeDays ? "Retake wait" : "Attempts"}</span></div></div>
        ${attempts.length ? `<table class="att"><thead><tr><th>Attempt</th><th>Date</th><th>Score</th><th>Result</th></tr></thead><tbody>${attempts.map((a, i) => { const p = SR.examScore(c, a), ok = SR.examPassed(c, a); return `<tr><td>#${i + 1}</td><td>${SR.fmtDate(a.date, { day: "numeric", month: "short" })}</td><td>${a.score}/${a.total}</td><td><span class="pill ${ok ? "green" : "red"}">${ok ? "Passed" : "Failed"} · ${p}</span></td></tr>`; }).join("")}</tbody></table>`
          : `<p class="small muted">${ready ? "You've finished every module. Read the rules, then start when you're ready." : `Finish all ${c.modules.length} modules in the notes to unlock the exam.`}</p>`}
        <div class="cd-btns" style="margin-top:6px">
          ${ready ? `<a class="btn" href="exam-rules.html#${c.id}">${attempts.length ? "Retake test" : "Take Test"} ${icon("arrow")}</a>` : `<a class="btn" href="cert-notes.html#${c.id}/${done}/0">Continue module ${icon("arrow")}</a>`}
          <a class="btn ghost" href="mock-test.html#${c.id}">${c.exam.bank ? "Practice exam" : "Mock test"}${mock != null ? ` · best ${mock}%` : ""}</a>
        </div>
      </div>
    </div></section>` : ""}

    <section class="sc sy" id="syllabus" data-sec><div class="w">
      <div><h2>What you'll learn</h2><p class="bd2">${c.modules.length} modules and ${c.modules.length * LESSONS.length} lessons. Each module has a video, an exercise, notes and a quiz.</p>
        <h3>Skills you'll prove</h3><ul class="chips">${c.skills.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
        <h3>Who it's for</h3><p class="bd2">Working professionals and final-year students who want employers to see proof of ${esc(c.skills.slice(0, 2).join(" and "))} skills.</p></div>
      <div class="mods">${c.modules.map((m, i) => `<details><summary><span class="n"><span class="sr-only">Module </span>${i + 1}</span><span class="m">${esc(m)}</span><span class="q">${LESSONS.length} lessons</span>${fi("keyboard_arrow_down")}</summary>
        <div class="body"><ul>${LESSONS.map((l, j) => `<li>${fi(j === 3 ? "quiz" : j === 2 ? "description" : j === 1 ? "edit" : "play_circle")}Lesson ${i + 1}.${j + 1} · ${esc(l)}</li>`).join("")}</ul></div></details>`).join("")}</div>
    </div></section>

    <section class="sc so ex" id="exam" data-sec><div class="w"><h2>One exam, taken online</h2>
      <dl class="fig"><div><dt>${c.exam.pro ? "Scenario-based questions" : "Multiple-choice questions"}</dt><dd>${c.exam.questions}</dd></div><div><dt>Time limit</dt><dd>${c.exam.minutes} min</dd></div><div><dt>Score to pass</dt><dd>${SR.passMark(c)}</dd></div><div><dt>${wait ? "Between free retakes" : "Unlimited retakes"}</dt><dd>${wait ? wait + " days" : "Free"}</dd></div></dl>
      <p class="bd2">You take it online with webcam proctoring, any time within your ${c.months} months of access.</p><a class="tl" href="exam-rules.html#${c.id}">Read the exam rules</a>
    </div></section>

    <section class="sc gt" id="included" data-sec><div class="w">
      <div><h2>What you'll get</h2><ul class="ln">${SR.certWhatYouGet.map(x => `<li>${icon("check")}${esc(x.replace("{v}", c.validity))}</li>`).join("")}</ul></div>
      <div><h2>How it helps your career</h2><ul class="ln">${SR.certBenefits.map(([, t]) => `<li>${icon("check")}${esc(t)}</li>`).join("")}</ul></div>
    </div></section>

    <section class="ck so" id="certificate" data-sec><div class="w">
    <div class="cv"><svg viewBox="0 0 610 470" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><path d="M0 0h150a150 150 0 0 1-150 150z" fill="#7693ff"/><path d="M610 470H460a150 150 0 0 1 150-150z" fill="#3c5ac7"/><path d="M460 470a150 150 0 0 0-150-150v150z" fill="#c9d5ff"/><circle cx="575" cy="35" r="75" fill="#c9d5ff"/></svg><div class="cf"><svg class="cnr" viewBox="0 0 120 120" aria-hidden="true"><path d="M60 0h60v60a60 60 0 0 1-60-60z" fill="#3c5ac7"/><path d="M0 0h60v60A60 60 0 0 1 0 0z" fill="#c9d5ff"/><path d="M60 60h60v60a60 60 0 0 1-60-60z" fill="#7693ff"/></svg><img src="assets/img/logo-full.svg" alt="SkillRadius"><small>This certifies that</small><b>Your name</b><strong>${esc(c.title)}</strong><dl><div><dt>Certificate ID</dt><dd>Sample</dd></div><div><dt>Valid for</dt><dd>${c.validity} years</dd></div></dl></div></div>
    <div><h2>A certificate anyone can check</h2><p class="ld">Every certificate has its own ID. An employer types it in and sees your name, program, score and validity.</p>
      <form class="pill-form" id="vf" novalidate><input id="vi" aria-label="Certificate ID" placeholder="Certificate ID" autocomplete="off" autocapitalize="characters"><button class="btn" type="submit">Check</button></form><p class="vm" id="vm" role="status"></p>
      <a class="tl" href="certificate.html#CERT-SR-PD-2026-001">See a sample certificate</a></div>
  </div></section>

    <section class="sc gk" id="faq" data-sec><div class="w"><h2>Good to know</h2><dl class="qa">${FAQ.map(([q, x]) => `<div><dt>${esc(q)}</dt><dd>${esc(x)}</dd></div>`).join("")}</dl></div></section>

    ${related.length ? `<section class="sc ot"><div class="w"><div class="hd2"><h2>Other certifications</h2><a class="tl" href="certifications.html">See all certifications</a></div><div class="cg">${related.map(x => SR.certCard(x)).join("")}</div></div></section>` : ""}

    ${enrolled ? "" : `<section class="cz"><svg viewBox="0 0 215 430" aria-hidden="true"><path d="M0 430V215a215 215 0 0 1 215 215z" fill="#1a3ebe"/><path d="M0 0h215a215 215 0 0 1-215 215z" fill="#7693ff"/></svg><svg viewBox="0 0 215 430" aria-hidden="true"><path d="M215 0v215A215 215 0 0 1 0 0z" fill="#1a3ebe"/><path d="M215 430H0a215 215 0 0 1 215-215z" fill="#7693ff"/></svg><div class="c"><h2>Ready to get certified?</h2><p>${c.months} months of access and free retakes${wait ? `, ${wait} days apart` : ""}.</p><div class="cta-btns"><a class="btn" href="checkout.html#cert/${c.id}">Enroll now</a><a class="btn gh" href="compare.html#${[c.id, ...related.slice(0, 1).map(x => x.id)].join(",")}">Compare certifications</a></div></div></section>`}`;

    const go = (k) => $("#" + k).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    $$("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));
    // Tabs follow the scroll. The buy button shows once the one in the header has gone, and hides again near the last one
    const secs = $$("[data-sec]"), buy = $("#buy"), top = $(".cd-btns"), last = $(".cz .cta-btns");
    onScroll = () => {
      const line = $(".cd-bar").getBoundingClientRect().bottom + 60; let cur = null; secs.forEach(x => { if (x.getBoundingClientRect().top <= line) cur = x.id; });
      $$("[data-go]").forEach(b => { const on = b.dataset.go === cur; if ((b.getAttribute("aria-current") === "true") === on) return; b.setAttribute("aria-current", String(on)); if (on) { const n = b.parentElement; n.scrollLeft = b.offsetLeft - n.offsetLeft - 40; } });
      if (buy) { const t = top.getBoundingClientRect(), show = (t.bottom < 0 || t.top > innerHeight) && last.getBoundingClientRect().top > innerHeight - 40; buy.classList.toggle("show", show); document.body.classList.toggle("has-buy", show); }
    };
    onScroll(); if (spot === "preview") $("[data-video]").focus();
    $("#vf").addEventListener("submit", e => { e.preventDefault(); const v = $("#vi").value.trim().toUpperCase(); if (!v) { $("#vm").textContent = "Enter the ID printed on the certificate."; $("#vi").focus(); return; } location.href = "verify.html#" + encodeURIComponent(v); });
    const lock = $("[data-lock]"); if (lock) lock.addEventListener("click", () => SR.toast(`Finish all ${c.modules.length} modules in the notes to unlock the test. You're on module ${done + 1}.`));
  }
  addEventListener("hashchange", () => { scrollTo(0, 0); render(); });
  render();
})();
