/* Certification detail — certification.html#<cert-id>
   Follows the Figma "Course Page" frame: hero + stat bar, course preview, what you'll get,
   career benefits, certificate banner, about the domain, curriculum.
   Enrolled learners see "Enrolled" with Take Test / View Notes (Figma "post Enrollment"). */
(function () {
  const { $, $$, esc, icon, inr, pct } = SR;
  const fi = (n, a = "") => SR.ficon(n, a);

  // "The X Industry Professional is a premium…" or "… helps you validate…" depending on how the summary starts
  const descOf = (c, suffix = "") => /^(A|An) /.test(c.summary) ? `The ${c.title} ${c.level}${suffix} is ${c.summary.charAt(0).toLowerCase() + c.summary.slice(1)}` : c.summary;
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
    const related = SR.publicCerts().filter(x => x.id !== c.id && !SR.isEnrolled("certs", x.id)).sort((x, y) => (y.cat === c.cat) - (x.cat === c.cat)).slice(0, 4);

    const cta = enrolled
      ? `<div class="cd-enrolled"><b>Enrolled ${fi("check")}</b><span class="cd-note" style="margin:0">Certificate valid for ${c.validity} years from completion date${ready ? "" : ` · ${done}/${c.modules.length} modules complete`}</span></div>
         <div class="cd-btns">
           ${ready ? `<a class="btn" href="exam-rules.html#${c.id}">Take Test ${icon("arrow")}</a>`
             : `<a class="btn" href="cert-notes.html#${c.id}/${done}" data-lock="1">Take Test ${icon("arrow")}</a>`}
           <a class="btn ghost" href="cert-notes.html#${c.id}/${Math.min(done, c.modules.length - 1)}">View Notes ${fi("arrow_outward", 'style="width:16px;height:16px"')}</a>
           ${certificate ? `<a class="btn green" href="certificate.html#${certificate.id}" style="width:auto;padding:0 26px">View Your Certificate ${icon("arrow")}</a>` : ""}
         </div>`
      : `<div class="cd-price"><s>${inr(c.mrp)}</s><b>${inr(c.price)}</b><span class="cd-pill">Valid ${c.validity} years</span></div>
         <p class="cd-note">Certificate valid for ${c.validity} years from completion date</p>
         <div class="cd-btns"><a class="btn" href="checkout.html#cert/${c.id}">Enroll Now ${icon("arrow")}</a><button class="btn ghost" type="button" id="to-syllabus">View Syllabus ${icon("arrow", 'style="transform:rotate(90deg)"')}</button></div>
         <ul class="cd-assure"><li>${fi("check_circle")}7-day refund before your first exam attempt</li><li>${fi("check_circle")}Free retakes${wait ? `, ${wait} days apart` : ""}</li></ul>`;

    $("#main").innerHTML = `
    <section class="cd-hero">
      <div class="in">
        <div class="txt">
          <nav class="cd-crumb" aria-label="Breadcrumb"><a href="index.html">Home</a><span>/</span><a href="certifications.html">Certifications</a><span>/</span>${esc(short)}</nav>
          <span class="cd-eyebrow">Certification</span>
          <h1>${esc(c.title)}</h1>
          <p class="lvl">${esc(c.level)}  (${esc(c.code)})</p>
          <p class="desc">${esc(descOf(c))}</p>
          ${cta}
          <p class="cd-badges">ISO CERTIFIED  ·  MSME REGISTERED  ·  GDPR COMPLIANT  ·  AI-PROCTORED</p>
        </div>
        <div class="cd-img"><img src="${c.img}" alt=""></div>
      </div>
    </section>
    <div class="cd-stats"><div class="in">
      ${c.enrolled ? `<div><b>${c.enrolled.toLocaleString("en-IN")}</b><span>Students Enrolled</span></div><div><b>${c.rating} ★</b><span>Average Rating</span></div>` : `<div><b>${c.exam.questions}</b><span>Exam Questions</span></div><div><b>${c.validity} yrs</b><span>Certificate Validity</span></div>`}<div><b>${c.months}</b><span>Months Access</span></div><div><b>${c.passRate ? c.passRate + "%" : "New"}</b><span>${c.passRate ? "Pass Rate" : "Program"}</span></div>
    </div></div>

    <div class="cd-bar"><div class="in">
      <nav class="cd-tabs" aria-label="On this page">${[["exam", "Exam"], ["syllabus", "Syllabus"], ["preview", "Preview"], ["included", "What you get"], ["certificate", "Certificate"], ["faq", "FAQ"]].map(([k, t]) => `<button type="button" data-go="${k}">${t}</button>`).join("")}</nav>
      ${enrolled ? "" : `<div class="cd-buy" id="buy"><b>${inr(c.price)}<s>${inr(c.mrp)}</s></b><a class="btn" href="checkout.html#cert/${c.id}">Enroll Now</a></div>`}
    </div></div>

    ${enrolled ? `<section class="cd-hub"><div class="in">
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

    <section class="cd-sec cd-extra" id="exam" data-sec><div class="in">
      <div class="ex-card"><h3>Exam format</h3><div class="exam4"><div><b>${c.exam.questions}</b><span>${c.exam.pro ? "Scenario-based questions" : "Multiple-choice questions"}</span></div><div><b>${c.exam.minutes} min</b><span>Time limit</span></div><div><b>${SR.passMark(c)}</b><span>Score to pass</span></div><div><b>${wait ? wait + " days" : "Free"}</b><span>${wait ? "Between free retakes" : "Unlimited retakes"}</span></div></div><p class="ln">You take it online with webcam proctoring, any time within your ${c.months} months of access. <a class="link" href="exam-rules.html#${c.id}">Read the exam rules</a></p></div>
      <div class="ex-card"><h3>Skills you'll prove</h3><div class="skills">${c.skills.map(x => `<span class="cd-pill">${esc(x)}</span>`).join("")}</div>
        <h3 style="margin-top:22px">Who it's for</h3><p class="small muted">Working professionals and final-year students who want employers to see proof of ${esc(c.skills.slice(0, 2).join(" and "))} skills.</p></div>
    </div></section>

    <section class="cd-sec cd-learn" id="syllabus" data-sec><div class="in">
      <h2>What You'll Learn</h2><p class="sub">Explore the comprehensive curriculum designed to transform your skills and advance your career.</p>
      <div class="tiles"><div><b>${c.modules.length}</b><span>Learning Modules</span></div><div><b>${c.modules.length * LESSONS.length}</b><span>Total Lessons</span></div><div><b>3</b><span>Content Types</span></div></div>
      <div class="mods">${c.modules.map((m, i) => `<details><summary><span class="n"><span class="sr-only">Module </span>${i + 1}</span><span class="m">${esc(m)}</span><span class="q">${LESSONS.length} lessons</span>${fi("keyboard_arrow_down")}</summary>
        <div class="body"><ul>${LESSONS.map((l, j) => `<li>${fi(j === 3 ? "quiz" : j === 2 ? "description" : j === 1 ? "edit" : "play_circle")}Lesson ${i + 1}.${j + 1} · ${esc(l)}</li>`).join("")}</ul></div></details>`).join("")}</div>
    </div></section>

    <section class="cd-sec cd-prev" id="preview" data-sec><div class="in">
      <span class="k">Course Preview</span>
      <h2>Get a glimpse of what you'll learn in this certification program.</h2>
      <div class="cd-video"><img src="${c.img}" alt="">
        <div class="t"><small>SkillRadius</small><h3>Industrial Certification in ${esc(area)} for Real-World Applications</h3><p>This comprehensive certification program equips you with advanced ${esc(c.skills[0])} skills.</p></div>
        <button type="button" aria-label="Play the preview video" data-video data-v-title="${esc(c.title)}" data-v-sub="Course preview · Industrial Certification in ${esc(area)}" data-v-poster="${c.img}" data-v-mins="3" data-v-src="${esc(c.video || "")}">${fi("play_circle")}</button>
      </div>
    </div></section>

    <section class="cd-sec cd-get" id="included" data-sec><div class="in">
      <h2>What You'll Get</h2><p class="sub">Everything you need to succeed in your certification journey.</p>
      <div class="tick3">${SR.certWhatYouGet.map(x => `<div><i>${fi("check")}</i>${esc(x.replace("{v}", c.validity))}</div>`).join("")}</div>
    </div></section>

    <section class="cd-sec cd-ben"><div class="in">
      <h2>How It Benefits Your Career</h2><p class="sub">Unlock new opportunities and accelerate your professional growth.</p>
      <div class="ben2">${SR.certBenefits.map(([ic, t]) => `<div><i>${fi(ic)}</i>${esc(t)}</div>`).join("")}</div>
    </div></section>

    <section class="cd-cert" id="certificate" data-sec><div class="in">
      <div class="l">
        <h2>${c.validity}-Year Valid Certificate</h2>
        <p>Your certification is valid for ${c.validity} years from the date of completion. Each certificate comes with a unique ID for easy verification.</p>
        <ul>
          <li><i>${fi("local_police")}</i><b>Secure Verification</b><span>Unique ID for instant verification</span></li>
          <li><i>${fi("captive_portal")}</i><b>Globally Recognised</b><span>Accepted by employers worldwide</span></li>
          <li><i>${fi("cards_stack")}</i><b>Digital &amp; Print</b><span>Digital and printable formats</span></li>
        </ul>
        <div class="lk"><a href="certificate.html#CERT-SR-PD-2026-001">See a sample certificate</a><a href="verify.html">How employers check it</a></div>
      </div>
      <div class="r"><span class="sh" aria-hidden="true"></span><span class="sh" aria-hidden="true"></span><span class="sh" aria-hidden="true"></span>
        <div class="cc"><img src="assets/img/logo-full.svg" alt="SkillRadius"><span class="ok">${fi("check_circle")}Valid</span><small>This certifies that</small><b>Your name</b><strong>${esc(c.title)}</strong><div class="ft"><span>Valid for ${c.validity} years</span><span>Sample</span></div></div>
      </div>
    </div></section>

    <section class="cd-about"><div class="in">
      <div>
        <h2>About the Domain</h2>
        <p class="lv">${esc(c.title)} ${esc(c.level)} (${esc(c.code)})</p>
        <p class="p">${esc(descOf(c, " certification"))} This certification validates advanced expertise in ${esc(c.skills.slice(0, -1).join(", "))} and ${esc(c.skills[c.skills.length - 1])}.</p>
        <p class="p" id="more-text" hidden>You'll study ${c.modules.length} modules over ${c.months} months at your own pace, practise with module quizzes and mock tests, then sit a ${c.exam.minutes}-minute proctored exam. Score ${c.exam.scaled ? c.exam.scaled.pass + " out of " + c.exam.scaled.max : c.exam.pass + "%"} or more to earn a certificate with a unique ID that employers can verify online.</p>
        <button class="more" type="button" id="read-more" aria-expanded="false" aria-controls="more-text">Read More →</button>
        <ul>
          <li>High demand for certified professionals in the industry</li>
          <li>Rapidly growing field with excellent career prospects</li>
          <li>Competitive salaries for skilled professionals</li>
          <li>Global recognition and career opportunities</li>
          <li>Essential skills for modern technology landscape</li>
        </ul>
      </div>
      <aside class="ind">
        <h3>Industry Benefits</h3>
        ${fi("business_center")}
        <div class="g">
          <div><b>Skill Validation</b><span>Validates professional expertise in domain</span>${fi("verified")}</div>
          <div><b>Career Growth</b><span>Opens new professional opportunities</span>${fi("show_chart")}</div>
          <div><b>Global Recognition</b><span>Recognised across the industry</span>${fi("captive_portal")}</div>
          <div><b>Industry Trust</b><span>Trusted by leading employers</span>${fi("security")}</div>
        </div>
      </aside>
    </div></section>

    <section class="cd-sec cd-faq" id="faq" data-sec><div class="in" style="max-width:900px">
      <h2>Frequently asked questions</h2>
      <div class="acc faq" style="margin-top:24px;text-align:left">${SR.faqHTML([
        ["Who is this certification for?", `Professionals and final-year students who want to prove ${c.skills.slice(0, 3).join(", ")} skills to employers.`],
        ["How long do I have to finish?", `You get ${c.months} months of access to the study material and can sit the exam any time in that window.`],
        ["What happens if I fail the exam?", `You can retake it as many times as you need at no extra cost${wait ? `, with a ${wait}-day wait between attempts` : ""}. Your best score is the one that appears on your certificate.`],
        ["How do employers verify my certificate?", "Every certificate has a unique ID. Employers enter it on our Verify page to see your name, program, score and validity."],
        ["Can I get a refund?", "Yes. You can get a full refund within 7 days of purchase if you haven't attempted the proctored exam."]
      ])}</div>
    </div></section>

    ${related.length ? `<section class="cd-more"><div class="in"><div class="hd2"><h2>Other certifications</h2><a href="certifications.html">See all certifications</a></div><div class="grid-4">${related.map(x => SR.certCard(x)).join("")}</div></div></section>` : ""}

    ${enrolled ? "" : `<section class="s-cta cd-cta">
      <img class="arc" src="assets/img/deco/cta-arc.svg" alt="" aria-hidden="true">
      <div class="in"><h2>Ready to get <span class="hl">certified?</span></h2><p>${inr(c.price)} · ${c.months} months access · ${wait ? "Free retakes, " + wait + " days apart" : "Unlimited exam attempts"}</p>
      <div class="cta-btns"><a class="btn" href="checkout.html#cert/${c.id}">Enroll Now</a><a class="btn ghost" href="compare.html#${[c.id, ...related.slice(0, 1).map(x => x.id)].join(",")}">Compare certifications</a></div></div>
    </section>`}`;

    const go = (k) => $("#" + k).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    $$("[data-go]").forEach(b => b.addEventListener("click", () => go(b.dataset.go)));
    // Tabs follow the scroll. The buy button shows once the one in the header has gone, and hides again near the last one
    const secs = $$("[data-sec]"), buy = $("#buy"), top = $(".cd-btns"), last = $(".cd-cta .cta-btns");
    onScroll = () => {
      const line = $(".cd-bar").getBoundingClientRect().bottom + 60; let cur = null; secs.forEach(x => { if (x.getBoundingClientRect().top <= line) cur = x.id; });
      $$("[data-go]").forEach(b => { const on = b.dataset.go === cur; if ((b.getAttribute("aria-current") === "true") === on) return; b.setAttribute("aria-current", String(on)); if (on) { const n = b.parentElement; n.scrollLeft = b.offsetLeft - n.offsetLeft - 40; } });
      if (buy) { const show = top.getBoundingClientRect().bottom < 0 && last.getBoundingClientRect().top > innerHeight - 40; buy.classList.toggle("show", show); document.body.classList.toggle("has-buy", show); }
    };
    onScroll(); if (spot === "preview") requestAnimationFrame(() => go("preview"));
    const ts = $("#to-syllabus"); if (ts) ts.addEventListener("click", () => { go("syllabus"); });
    const rm = $("#read-more"); rm.addEventListener("click", () => { const t = $("#more-text"), open = t.hidden; t.hidden = !open; rm.textContent = open ? "Read Less ←" : "Read More →"; rm.setAttribute("aria-expanded", String(open)); });
    const lock = $("[data-lock]"); if (lock) lock.addEventListener("click", () => SR.toast(`Finish all ${c.modules.length} modules in the notes to unlock the test. You're on module ${done + 1}.`));
  }
  addEventListener("hashchange", () => { scrollTo(0, 0); render(); });
  render();
})();
