/* Certification detail — certification.html#<cert-id>
   Same layout as the course and batch pages (.tb in courses.css): title and key facts with the price
   box beside them, then the sections. Enrolled learners get their modules and exam first. */
(function () {
  const { $, $$, esc, icon, inr, pct } = SR;
  const fi = (n, a = "") => SR.ficon(n, a);

  // "The X Industry Professional is a premium…" or "… helps you validate…" depending on how the summary starts
  const descOf = (c, suffix = "") => /^(A|An) /.test(c.summary) ? `The ${c.title} ${c.level}${suffix} is ${c.summary.charAt(0).toLowerCase() + c.summary.slice(1)}` : c.summary;
  const LESSONS = ["Concepts & walkthrough video", "Hands-on exercise", "Module notes", "Module quiz"];

  let seen = [];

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

    const buyBox = enrolled
      ? `<div class="prog"><div class="row"><span class="pill green">${icon("check")}${certificate ? "Certified" : "You're enrolled"}</span><b>${done} of ${c.modules.length} modules</b></div><div class="bar"><span style="width:${pct(done, c.modules.length)}%"></span></div></div>
         ${certificate ? `<a class="btn block buy" href="certificate.html#${certificate.id}">View your certificate ${icon("arrow")}</a>`
           : ready ? `<a class="btn block buy" href="exam-rules.html#${c.id}">${attempts.length ? "Retake the exam" : "Take the exam"} ${icon("arrow")}</a>`
           : `<a class="btn block buy" href="cert-notes.html#${c.id}/${done}/0">${done ? "Continue" : "Start"} module ${done + 1} ${icon("arrow")}</a>`}
         <a class="btn ghost block" href="mock-test.html#${c.id}">${c.exam.bank ? "Practice exam" : "Mock test"}${mock != null ? `, best ${mock}%` : ""}</a>
         <ul><li>${icon("notes")}<a class="link" href="cert-notes.html#${c.id}/${Math.min(done, c.modules.length - 1)}">Study notes</a></li><li>${icon(ready ? "check" : "lock")}${ready ? "Exam unlocked" : `Exam opens after all ${c.modules.length} modules`}</li><li>${icon("cert")}Certificate valid for ${c.validity} years</li></ul>`
      : `<div class="price"><b>${inr(c.price)}</b>${c.mrp ? `<s>${inr(c.mrp)}</s><span class="off">${SR.off(c.price, c.mrp)}% OFF</span>` : ""}</div>
         <a class="btn block buy" href="checkout.html#cert/${c.id}">Enroll Now</a>
         <ul class="assure"><li>${fi("check_circle")}7-day refund before your first attempt</li><li>${fi("check_circle")}Free retakes${wait ? `, ${wait} days apart` : ""}</li></ul>
         <ul><li>${icon("book")}${c.modules.length} modules with notes and mock tests</li><li>${icon("video")}Online exam, webcam proctored</li><li>${icon("cert")}Certificate valid for ${c.validity} years</li></ul>
         <div class="cb-acts"><a class="btn plain" href="compare.html#${[c.id, ...related.slice(0, 1).map(x => x.id)].join(",")}">Compare</a><button class="btn plain" type="button" id="share">${icon("share")}Share</button></div>`;

    const nav = [...(enrolled ? [["study", "Your modules"], ["exam", "Exam"]] : [["how", "Steps"], ["skills", "Skills"], ["syllabus", "Syllabus"], ["exam", "Exam"], ["included", "Included"]]), ["certificate", "Certificate"], ["about", "About"], ["faq", "FAQ"]];
    const dom = (c.exam.domains || []).filter(d => Array.isArray(d) && typeof d[1] === "number"), domSum = dom.reduce((a, d) => a + d[1], 0);
    const examBox = `<div class="ce-x">${[[c.exam.questions, c.exam.pro ? "Scenario questions" : "Multiple-choice questions"], [c.exam.minutes + " min", "Time limit"], [SR.passMark(c), "Score to pass"], [wait ? wait + " days" : "Free", wait ? "Between free retakes" : "Unlimited retakes"]].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join("")}</div>
          ${dom.length ? `<h3 class="ce-h">What the exam covers</h3><ul class="ce-dom">${dom.map(([n, v]) => `<li><span>${esc(n)}</span><i><u style="width:${Math.round(v / Math.max(...dom.map(d => d[1])) * 100)}%"></u></i><b>${Math.round(v / domSum * 100)}%</b></li>`).join("")}</ul>` : ""}`;

    const study = `
        <section id="s-study"><h2>Your study modules</h2>
          <ol class="hub-mods">${c.modules.map((m, i) => `<li class="${i < done ? "done" : i === done ? "cur" : ""}"><span class="n">${i < done ? fi("check") : i + 1}</span><a href="cert-notes.html#${c.id}/${i}/0">${esc(m)}</a><span class="st">${i < done ? "Done" : i === done ? "Continue →" : fi("lock")}</span></li>`).join("")}</ol>
        </section>
        <section id="s-exam"><div class="ce-hh"><h2>Proctored exam</h2><span class="pill ${passed ? "green" : "blue"}">${passed ? "Passed" : ready ? "Unlocked" : "Locked"}</span></div>
          ${examBox}
          ${attempts.length ? `<table class="att"><thead><tr><th>Attempt</th><th>Date</th><th>Score</th><th>Result</th></tr></thead><tbody>${attempts.map((a, i) => { const p = SR.examScore(c, a), ok = SR.examPassed(c, a); return `<tr><td>#${i + 1}</td><td>${SR.fmtDate(a.date, { day: "numeric", month: "short" })}</td><td>${a.score}/${a.total}</td><td><span class="pill ${ok ? "green" : "red"}">${ok ? "Passed" : "Failed"} · ${p}</span></td></tr>`; }).join("")}</tbody></table>`
            : `<p class="ce-p">${ready ? "You've finished every module. Read the rules, then start when you're ready." : `Finish all ${c.modules.length} modules in the notes to unlock the exam.`}</p>`}
          <p class="ce-p"><a class="link" href="exam-rules.html#${c.id}">Read the exam rules</a></p>
        </section>`;

    const sell = `
        <section class="tb-in" id="s-how"><h2>How you get certified</h2>
          <ol class="ce-how">${[["Study", `Work through ${c.modules.length} modules at your own pace.`], ["Practise", "Take mock tests until you feel ready."], ["Sit the exam", `${c.exam.questions} questions, ${c.exam.minutes} minutes, from home.`], ["Get certified", "Share a certificate employers can check."]].map(([h, t], i) => `<li><i>${i + 1}</i><b>${h}</b><span>${t}</span></li>`).join("")}</ol>
        </section>
        <section id="s-skills"><h2>Skills you'll prove</h2>
          <ul class="ce-sk">${c.skills.map(x => `<li>${fi("check")}${esc(x)}</li>`).join("")}</ul>
          <p class="ce-p"><b>Who it's for:</b> working professionals and final-year students who want employers to see proof of ${esc(c.skills.slice(0, 2).join(" and "))} skills.</p>
        </section>
        <section id="s-syllabus"><h2>What you'll learn</h2>
          <p class="ce-p top">${c.modules.length} modules · ${c.modules.length * LESSONS.length} lessons · videos, exercises, notes and quizzes</p>
          <div class="mods${c.modules.length > 7 ? " cut" : ""}">${c.modules.map((m, i) => `<details><summary><span class="n"><span class="sr-only">Module </span>${i + 1}</span><span class="m">${esc(m)}</span><span class="q">${LESSONS.length} lessons</span>${fi("keyboard_arrow_down")}</summary>
            <div class="body"><ul>${LESSONS.map((l, j) => `<li>${fi(j === 3 ? "quiz" : j === 2 ? "description" : j === 1 ? "edit" : "play_circle")}Lesson ${i + 1}.${j + 1} · ${esc(l)}</li>`).join("")}</ul></div></details>`).join("")}</div>
          ${c.modules.length > 7 ? `<button class="btn ghost ce-all" type="button" id="all-mods">Show all ${c.modules.length} modules</button>` : ""}
        </section>
        <section id="s-exam"><h2>The exam</h2>
          ${examBox}
          <p class="ce-p">You take it online with webcam proctoring, any time within your ${c.months} months of access. <a class="link" href="exam-rules.html#${c.id}">Read the exam rules</a></p>
        </section>
        <section id="s-included"><h2>What you'll get</h2>
          <ul class="ce-ticks cut">${SR.certWhatYouGet.map(x => `<li>${fi("check_circle")}${esc(x.replace("{v}", c.validity))}</li>`).join("")}</ul><button class="ce-more" type="button">Show all ${SR.certWhatYouGet.length}</button>
        </section>
        <section class="tb-in"><h2>How it helps your career</h2>
          <ul class="ce-ticks ic cut">${SR.certBenefits.map(([ic, t]) => `<li>${fi(ic)}${esc(t)}</li>`).join("")}</ul><button class="ce-more" type="button">Show all ${SR.certBenefits.length}</button>
        </section>`;
    const now = new Date(), end = new Date(now); end.setFullYear(end.getFullYear() + c.validity);

    $("#main").innerHTML = `
    <section class="tb"><div class="wrap tb-g">
      <header class="tb-h">
        <ol class="crumbs"><li><a href="index.html">Home</a></li><li><a href="certifications.html">Certifications</a></li><li>${esc(short)}</li></ol>
        <div class="tb-tags"><span class="pill violet">Industrial certification</span><span class="pill violet">${esc(c.code)}</span></div>
        <h1>${esc(c.title)}</h1>
        <p class="ce-lvl"><b>${esc(c.level)}</b>${c.rating ? `<span><i aria-hidden="true">★</i>${c.rating} rating</span>` : ""}${c.enrolled ? `<span>${c.enrolled.toLocaleString("en-IN")} enrolled</span>` : ""}${c.passRate ? `<span>${c.passRate}% pass rate</span>` : ""}</p>
        <p class="lead">${esc(descOf(c))}</p>
        <dl class="tb-f">
          <div>${icon("quiz")}<dt>Exam</dt><dd>${c.exam.questions} questions, ${c.exam.minutes} min</dd></div>
          <div>${icon("target")}<dt>Pass mark</dt><dd>${SR.passMark(c)}</dd></div>
          <div>${icon("clock")}<dt>Study access</dt><dd>${c.months} months</dd></div>
          <div>${icon("cert")}<dt>Certificate</dt><dd>Valid for ${c.validity} years</dd></div>
        </dl>
      </header>
      <article class="tb-b">
        <nav class="tb-n" aria-label="On this page">${nav.map(([k, l]) => `<button type="button" data-to="${k}">${l}</button>`).join("")}</nav>
        ${enrolled ? study : sell}
      </article>
      <aside class="buy-box">
        <button class="cb-pic" id="preview" type="button" data-video data-v-title="${esc(c.title)}" data-v-sub="Course preview · Industrial Certification in ${esc(area)}" data-v-poster="${c.img}" data-v-mins="3" data-v-src="${esc(c.video || "")}"><img src="${c.img}" alt=""><span class="cb-play"><i>${icon("play")}</i>Watch the preview</span></button>
        <div class="b">${buyBox}</div>
      </aside>
    </div></section>
    ${enrolled ? "" : `<div class="kd-buy" id="buybar"><span><b>${inr(c.price)}</b>${c.mrp ? `<s>${inr(c.mrp)}</s>` : ""}</span><a class="btn" href="checkout.html#cert/${c.id}">Enroll Now</a></div>`}

    <section class="wrap" id="s-certificate"><div class="kc">
      <div class="kc-l"><span class="eyebrow">Your certificate</span><h2>${c.validity}-year valid certificate</h2>
        <p>Valid for ${c.validity} years from the day you pass, with a unique ID for easy checking.</p>
        <ul class="ce-cv">
          <li><i>${fi("local_police")}</i><b>Secure Verification</b><span>Unique ID for instant verification</span></li>
          <li><i>${fi("captive_portal")}</i><b>Globally Recognised</b><span>Accepted by employers worldwide</span></li>
          <li><i>${fi("cards_stack")}</i><b>Digital &amp; Print</b><span>Digital and printable formats</span></li>
        </ul>
        <div class="ce-lk"><a href="certificate.html#CERT-SR-PD-2026-001">See a sample certificate</a><a href="verify.html">How employers check it</a></div></div>
      <div class="kc-r"><span class="kc-s" aria-hidden="true"></span><span class="kc-s" aria-hidden="true"></span><div class="kc-p">${SR.certSheet({ id: "CERT-SR-PD-2026-001", isCert: true, name: "Your Name", program: c.title, code: c.code, level: c.level, issued: now, valid: end, score: "80% · Distinction", exam: c.exam, skills: c.skills.slice(0, 4)  })}</div></div>
    </div></section>

    <section class="wrap ce-about" id="s-about">
      <div>
        <h2>About the Domain</h2>
        <p class="lv">${esc(c.title)} ${esc(c.level)} (${esc(c.code)})</p>
        <p class="p">${esc(descOf(c, " certification"))} This certification validates advanced expertise in ${esc(c.skills.slice(0, -1).join(", "))} and ${esc(c.skills[c.skills.length - 1])}.</p>
        <p class="p" id="more-text" hidden>You'll study ${c.modules.length} modules over ${c.months} months at your own pace, practise with module quizzes and mock tests, then sit a ${c.exam.minutes}-minute proctored exam. Score ${c.exam.scaled ? c.exam.scaled.pass + " out of " + c.exam.scaled.max : c.exam.pass + "%"} or more to earn a certificate with a unique ID that employers can verify online.</p>
        <button class="link more" type="button" id="read-more" aria-expanded="false" aria-controls="more-text">Read More →</button>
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
    </section>

    <section class="wrap ce-faq" id="s-faq">
      <h2>Frequently asked questions</h2>
      <div class="acc faq">${SR.faqHTML([
        ["Who is this certification for?", `Professionals and final-year students who want to prove ${c.skills.slice(0, 3).join(", ")} skills to employers.`],
        ["How long do I have to finish?", `You get ${c.months} months of access to the study material and can sit the exam any time in that window.`],
        ["What happens if I fail the exam?", `You can retake it as many times as you need at no extra cost${wait ? `, with a ${wait}-day wait between attempts` : ""}. Your best score is the one that appears on your certificate.`],
        ["How do employers verify my certificate?", "Every certificate has a unique ID. Employers enter it on our Verify page to see your name, program, score and validity."],
        ["Can I get a refund?", "Yes. You can get a full refund within 7 days of purchase if you haven't attempted the proctored exam."]
      ])}</div>
    </section>

    ${related.length ? `<section class="cd-more"><div class="in"><div class="hd2"><h2>Other certifications</h2><a href="certifications.html">See all certifications</a></div><div class="grid-4">${related.map(x => SR.certCard(x)).join("")}</div></div></section>` : ""}

    ${enrolled ? "" : `<section class="s-cta cd-cta">
      <img class="arc" src="assets/img/deco/cta-arc.svg" alt="" aria-hidden="true">
      <div class="in"><h2>Ready to get <span class="hl">certified?</span></h2><p>${inr(c.price)} · ${c.months} months access · ${wait ? "Free retakes, " + wait + " days apart" : "Unlimited exam attempts"}</p>
      <div class="cta-btns"><a class="btn" href="checkout.html#cert/${c.id}">Enroll Now</a><a class="btn ghost" href="compare.html#${[c.id, ...related.slice(0, 1).map(x => x.id)].join(",")}">Compare certifications</a></div></div>
    </section>`}`;

    const go = (e) => e.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
    $$(".tb-n [data-to]").forEach(b => b.addEventListener("click", () => go($("#s-" + b.dataset.to))));
    // Phones: the price bar appears once the main button has scrolled away, and leaves at the closing buttons
    seen.forEach(o => o.disconnect()); seen = []; document.body.classList.remove("has-kbuy");
    const bar = $("#buybar"), main = $(".buy-box .buy"), last = $(".cd-cta .cta-btns");
    if (bar && window.IntersectionObserver) {
      let past = false, end = false; const show = () => { bar.classList.toggle("on", past && !end); document.body.classList.toggle("has-kbuy", past && !end); };
      const see = (el, rootMargin, f) => { const o = new IntersectionObserver(xs => { f(xs[xs.length - 1].isIntersecting); show(); }, { rootMargin }); o.observe(el); seen.push(o); };
      see(main, "0px 0px 99999px 0px", v => { past = !v; }); see(last, "99999px 0px 0px 0px", v => { end = v; });
    }
    if (spot === "preview") requestAnimationFrame(() => { $("#preview").scrollIntoView({ block: "center" }); $("#preview").focus({ preventScroll: true }); });
    const all = $("#all-mods"); if (all) all.addEventListener("click", () => { const m = $(".mods"); m.classList.remove("cut"); all.remove(); $$("summary", m)[matchMedia("(max-width: 640px)").matches ? 4 : 6].focus({ preventScroll: true }); });
    $$(".ce-more").forEach(b => b.addEventListener("click", () => { b.previousElementSibling.classList.remove("cut"); }));
    const sh = $("#share"); if (sh) sh.addEventListener("click", () => { const url = location.href; (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => SR.toast("Link copied"), () => SR.toast("Copy this link: " + url)); });
    const rm = $("#read-more"); rm.addEventListener("click", () => { const t = $("#more-text"), open = t.hidden; t.hidden = !open; rm.textContent = open ? "Read Less ←" : "Read More →"; rm.setAttribute("aria-expanded", String(open)); });
  }
  addEventListener("hashchange", () => { scrollTo(0, 0); render(); });
  render();
})();
