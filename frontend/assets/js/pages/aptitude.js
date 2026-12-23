/* SkillRadius Aptitude Test — entry route for the Merit Scholarship.
   Questions, timer and score run in the browser for this static build.
   → Before launch, move the questions and scoring to the server: anyone can read them here. */
(function () {
  const { $, $$, esc, icon } = SR;
  const MIN = 20;
  const chart = `<div class="ap-chart" role="img" aria-label="Sign-ups: January 120, February 150, March 180, April 135">${[["Jan", 120], ["Feb", 150], ["Mar", 180], ["Apr", 135]].map(([m, v]) => `<div><b>${v}</b><i style="height:${v * .65}px"></i>${m}</div>`).join("")}</div>`;
  const PARTS = [["num", "Numbers", "Percentages, averages, speed and time", "trend"], ["logic", "Logic", "Patterns, order and deduction", "target"], ["data", "Reading data", "Four questions on one chart", "grid"], ["eng", "English", "Grammar, meaning and comprehension", "articles"]];
  // [part, question, options, correct index, why]
  const Q = [
    ["num", "A course costs ₹2,400 after a 20% discount. What was the original price?", ["₹2,880", "₹2,920", "₹3,000", "₹3,200"], 2, "₹2,400 is 80% of the original price, and 2,400 ÷ 0.8 = 3,000."],
    ["num", "Asha finishes a task in 6 days. Ben needs 12 days for the same task. How long do they take together?", ["4 days", "5 days", "8 days", "9 days"], 0, "Together they do 1/6 + 1/12 = 1/4 of the task each day, so 4 days."],
    ["num", "The average of five numbers is 18. One number is removed and the average becomes 16. Which number was removed?", ["20", "22", "24", "26"], 3, "The total falls from 90 to 64, so the removed number is 26."],
    ["num", "A train covers 240 km in 4 hours. At the same speed, how long does 330 km take?", ["5 hours", "5.5 hours", "6 hours", "6.5 hours"], 1, "The speed is 60 km/h, and 330 ÷ 60 = 5.5."],
    ["logic", "What comes next: 3, 6, 11, 18, 27, …?", ["34", "36", "38", "40"], 2, "The gaps are 3, 5, 7 and 9, so the next gap is 11. 27 + 11 = 38."],
    ["logic", "If it rains, the match is cancelled. The match was not cancelled. What must be true?", ["It did not rain", "It rained lightly", "The match was postponed", "Nothing can be concluded"], 0, "Rain always cancels the match, so if it went ahead, there was no rain."],
    ["logic", "In a code, CODE is written as DPEF. How is SKILL written?", ["RJHKK", "TKJMM", "TLJNN", "TLJMM"], 3, "Each letter moves one step forward: S→T, K→L, I→J, L→M, L→M."],
    ["logic", "Five people sit in a row. Asha is somewhere left of Ben. Chitra is right of Ben. Dev is left of Asha. Esha is right of Chitra. Who is in the middle?", ["Asha", "Ben", "Chitra", "Dev"], 1, "The only possible order is Dev, Asha, Ben, Chitra, Esha."],
    ["data", "The chart shows monthly sign-ups. By what percentage did they grow from January to February?", ["25%", "30%", "20%", "15%"], 0, "They rose by 30 on a base of 120, which is 25%."],
    ["data", "Which month changed the most compared with the month before?", ["January", "February", "March", "April"], 3, "April moved by 45. February and March each moved by 30."],
    ["data", "What was the average number of sign-ups per month, to the nearest whole number?", ["140", "143", "146", "150"], 2, "The total is 585, and 585 ÷ 4 = 146.25."],
    ["data", "If May is 20% higher than April, how many sign-ups does May have?", ["155", "162", "165", "170"], 1, "135 × 1.2 = 162."],
    ["eng", "Which sentence is correct?", ["Each of the students have submitted the form.", "Each of the student has submitted the form.", "Each of the students has submitted the form.", "Each of the students are submitted the form."], 2, "“Each” is singular, so it takes “has”."],
    ["eng", "Which word means the opposite of “scarce”?", ["Plentiful", "Rare", "Costly", "Careful"], 0, "“Scarce” means in short supply. “Plentiful” means more than enough."],
    ["eng", "“The team shipped late because the brief kept changing.” According to this sentence, what caused the delay?", ["A small team", "Slow testing", "Poor planning by the team", "Changing requirements"], 3, "The brief is the set of requirements, and it kept changing."]
  ];
  const host = $("#ap"), hero = $("#hero");
  let at = 0, ans = {}, ends = 0, tick;

  function intro() {
    host.innerHTML = `
    <section class="band section tight"><div class="wrap ap-intro">
      <div><h2>What you'll be asked</h2><div class="ap-parts">${PARTS.map(([k, t, d, ic]) => `<div><span class="ic">${icon(ic)}</span><div><b>${t}</b><span>${d}</span></div><em>${Q.filter(q => q[0] === k).length} questions</em></div>`).join("")}</div></div>
      <aside class="ap-start"><div class="nums"><div><b>${Q.length}</b><span>questions</span></div><div><b>${MIN}</b><span>minutes</span></div></div>
        <ul>${["No sign-up needed to start", "No marks lost for a wrong answer", "Skip a question and come back to it", "Your score appears as soon as you finish"].map(x => `<li>${icon("check")}${x}</li>`).join("")}</ul>
        <button class="btn lg" id="go">Start the test</button></aside>
    </div></section>
    <section class="band section alt"><div class="wrap narrow"><div class="sec-head"><h2>Before you start</h2></div><div class="acc faq">${SR.faqHTML([["Do I need to prepare?", "No. The test checks how you think, not what you have memorised. Keep a pen and paper nearby for the number questions."], ["What happens when time runs out?", "Your answers are submitted automatically and you see your score."], ["Can I use a phone?", "Yes. The test works on any modern phone or laptop."], ["Are there other scholarships?", "Yes. Student, Women in Tech and Defence Families scholarships don't need this test. You can find them on the Scholarships page."]])}</div>
      <div class="btn-row" style="margin-top:28px"><a class="btn ghost" href="scholarships.html">See all scholarships</a></div></div></section>`;
    $("#go").addEventListener("click", () => { at = 0; ans = {}; ends = Date.now() + MIN * 6e4; hero.hidden = true; document.body.classList.add("testing"); paint(); clearInterval(tick); tick = setInterval(clock, 500); scrollTo(0, 0); });
  }
  const left = () => Math.max(0, Math.round((ends - Date.now()) / 1000));
  function clock() {
    const el = $("#ap-t"); if (!el) return;
    const s = left(); el.lastChild.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; el.classList.toggle("low", s < 120);
    if (!s) finish();
  }
  function paint(focus) {
    const [part, q, opts] = Q[at], done = Object.keys(ans).length, last = at === Q.length - 1;
    host.innerHTML = `<section class="ap-test band"><div class="wrap">
      <div class="ap-bar"><span>${done} of ${Q.length} answered</span><span class="tr"><i style="width:${done / Q.length * 100}%"></i></span><span class="ap-time" id="ap-t" role="timer">${icon("timer")}<span></span></span></div>
      <div class="ap-grid">
        <form class="ap-q" id="ap-f"><span class="k">Question ${at + 1} · ${PARTS.find(p => p[0] === part)[1]}</span><h1 id="ap-h" tabindex="-1" style="outline:0">${esc(q)}</h1>${part === "data" ? chart : ""}
          <fieldset aria-labelledby="ap-h">${opts.map((o, i) => `<label><input type="radio" name="o" value="${i}" ${ans[at] === i ? "checked" : ""}><span>${esc(o)}</span></label>`).join("")}</fieldset>
          <div class="ap-nav"><button class="btn plain" type="button" data-go="${at - 1}" ${at ? "" : "disabled"}>Previous</button>${last ? `<button class="btn" type="submit">Finish test</button>` : `<button class="btn" type="button" data-go="${at + 1}">Next question</button>`}</div></form>
        <aside class="card ap-side"><h2>All questions</h2><div class="ap-pal">${Q.map((_, i) => `<button type="button" data-go="${i}" class="${i in ans ? "done" : ""}" ${i === at ? 'aria-current="true"' : ""} aria-label="Question ${i + 1}${i in ans ? ", answered" : ""}">${i + 1}</button>`).join("")}</div><button class="btn ghost sm" type="button" id="ap-end">Finish test</button></aside>
      </div></div></section>`;
    clock(); if (focus) $("#ap-h").focus({ preventScroll: true });
  }
  function ask() {
    const miss = Q.length - Object.keys(ans).length;
    if (!miss) return finish();
    SR.modal(`<h2>Finish with ${miss} unanswered?</h2><p class="muted">You still have ${Math.ceil(left() / 60)} min. Wrong answers don't cost marks, so a guess can only help.</p><form><div class="btn-row"><button class="btn plain" type="button" data-close>Keep going</button><button class="btn" type="submit">Finish test</button></div></form>`, () => finish());
  }
  function finish() {
    clearInterval(tick); document.body.classList.remove("testing"); $$(".modal-back").forEach(m => m.remove());
    const ok = Q.map((q, i) => ans[i] === q[3]), score = ok.filter(Boolean).length, used = MIN * 60 - left();
    SR.store.set("aptitude", { score, total: Q.length, date: Date.now() });
    const u = SR.auth.user() || {};
    host.innerHTML = `
    <section class="ap-test band"><div class="wrap">
      <div class="ap-res">
        <div class="card stack" style="gap:24px;padding:clamp(22px,3vw,36px)"><div><h1 style="font-size:26px;font-weight:600;margin-bottom:14px">Your result</h1><div class="ap-score"><b>${score}</b><span>out of ${Q.length}</span></div><p class="muted" style="margin-top:12px">Finished in ${Math.floor(used / 60)} min ${used % 60} sec.</p></div>
          <div class="ap-secs">${PARTS.map(([k, t]) => { const ix = Q.map((q, i) => q[0] === k ? i : -1).filter(i => i >= 0), r = ix.filter(i => ok[i]).length; return `<div><span>${t}</span><b>${r}/${ix.length}</b><span class="t"><i style="width:${r / ix.length * 100}%"></i></span></div>`; }).join("")}</div></div>
        <div class="card stack" id="ap-send" style="padding:clamp(22px,3vw,36px)"><div><h2 style="font-size:22px;font-weight:600">Enter your score for the scholarship</h2><p class="muted" style="margin-top:8px">The top 25 scorers each month win. We'll email you if you're one of them.</p></div>
          <form class="stack" id="ap-lead" novalidate>
            <div class="field"><label for="a-name">Full name <span class="req">*</span></label><input id="a-name" name="name" data-req autocomplete="name" value="${esc([u.firstName, u.lastName].filter(Boolean).join(" "))}"></div>
            <div class="field"><label for="a-email">Email <span class="req">*</span></label><input id="a-email" name="email" type="email" data-req data-kind="email" autocomplete="email" value="${esc(u.email || "")}"></div>
            <div class="field"><label for="a-phone">Phone <span class="req">*</span></label><input id="a-phone" name="phone" data-req data-kind="phone" inputmode="numeric" autocomplete="tel" value="${esc(u.phone || "")}"></div>
            <button class="btn lg" type="submit">Submit my score</button></form></div>
      </div>
      <div style="margin-top:44px"><h2 style="font-size:24px;font-weight:600;margin-bottom:16px">Review your answers</h2><div class="ap-rev">${Q.map((q, i) => `<details class="${ok[i] ? "ok" : "no"}"><summary>${icon(ok[i] ? "checkc" : "x")}<span>${esc(q[1])}</span></summary><p>${ok[i] ? "" : `You ${i in ans ? `chose “${esc(q[2][ans[i]])}”` : "skipped this one"}. `}The answer is <b>${esc(q[2][q[3]])}</b>. ${esc(q[4])}</p></details>`).join("")}</div></div>
    </div></section>`;
    scrollTo(0, 0);
    SR.leadForm($("#ap-lead"), { type: "scholarship", extra: { program: "merit", score: `${score}/${Q.length}` }, onDone: () => {
      $("#ap-send").innerHTML = `<span class="pill green" style="justify-self:start">${icon("check")}Submitted</span><h2 style="font-size:22px;font-weight:600">You're in this month's ranking</h2><p class="muted">Your score of ${score} out of ${Q.length} is saved. While you wait, look at the programs you could use the scholarship on.</p><div class="btn-row" style="justify-content:flex-start"><a class="btn" href="certifications.html">See certifications</a><a class="btn ghost" href="paths.html">See learning paths</a></div>`;
    } });
  }
  host.addEventListener("change", e => { if (e.target.name !== "o") return; ans[at] = +e.target.value; const v = e.target.value; paint(); const r = $(`input[name=o][value="${v}"]`); r && r.focus({ preventScroll: true }); });
  host.addEventListener("click", e => { const g = e.target.closest("[data-go]"); if (g && !g.disabled) { at = +g.dataset.go; paint(true); } if (e.target.id === "ap-end") ask(); });
  host.addEventListener("submit", e => { if (e.target.id === "ap-f") { e.preventDefault(); ask(); } });
  intro();
})();
