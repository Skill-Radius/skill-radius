/* Training batch detail — training.html#<training-id> */
(function () {
  const { $, esc, icon, inr, off, fmtDate } = SR;
  // Hours of teaching, from the session times (10:00–12:00 x sessions)
  const hoursOf = (t, n) => { const m = t.time.match(/(\d{1,2}):(\d{2})/g).map(x => { const [h, k] = x.split(":"); return +h + k / 60; }); return Math.round((m[1] - m[0]) * n); };
  // Month grids with every session day marked
  const calendar = (ss) => { const months = [...new Set(ss.map(d => d.getFullYear() * 12 + d.getMonth()))], on = new Map(ss.map((d, i) => [d.toDateString(), i + 1]));
    return months.map(k => { const y = Math.floor(k / 12), m = k % 12, first = new Date(y, m, 1), n = new Date(y, m + 1, 0).getDate(), pad = (first.getDay() + 6) % 7, name = first.toLocaleDateString("en-IN", { month: "long", year: "numeric" }), days = [];
      for (let i = 0; i < pad; i++) days.push("<span></span>");
      for (let i = 1; i <= n; i++) { const s = on.get(new Date(y, m, i).toDateString()); days.push(s ? `<b title="Session ${s}">${i}</b>` : `<span>${i}</span>`); }
      return `<div class="mcal" role="img" aria-label="${name}: sessions on ${ss.filter(d => d.getMonth() === m && d.getFullYear() === y).map(d => d.getDate()).join(", ")}"><h3>${name}</h3><div>${["M", "T", "W", "T", "F", "S", "S"].map(x => `<i>${x}</i>`).join("")}${days.join("")}</div></div>`; }).join(""); };
  // Phones: the price bar appears once the main button has scrolled away
  let io;
  const watch = () => { if (io) io.disconnect(); const b = $(".buy-box .btn.block"), bar = $("#buybar"); if (!b || !bar || !window.IntersectionObserver) return; io = new IntersectionObserver(([x]) => { const on = !x.isIntersecting && x.boundingClientRect.top < 0; bar.classList.toggle("on", on); document.body.classList.toggle("has-kbuy", on); }, { rootMargin: "0px 0px 99999px 0px" }); io.observe(b); };
  // A real calendar file with every session, in Indian time
  const icsFile = (t, ss) => { const p = (n) => String(n).padStart(2, "0"), end = t.time.match(/(\d{1,2}):(\d{2})/g)[1].split(":"), day = (d) => `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`, txt = (x) => x.replace(/([,;\\])/g, "\\$1");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//SkillRadius//Live trainings//EN", "BEGIN:VTIMEZONE", "TZID:Asia/Kolkata", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0530", "TZOFFSETTO:+0530", "TZNAME:IST", "END:STANDARD", "END:VTIMEZONE",
      ...ss.flatMap((d, i) => ["BEGIN:VEVENT", `UID:${t.id}-${day(d)}@skillradius.in`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, `DTSTART;TZID=Asia/Kolkata:${day(d)}T${p(d.getHours())}${p(d.getMinutes())}00`, `DTEND;TZID=Asia/Kolkata:${day(d)}T${p(end[0])}${p(end[1])}00`, `SUMMARY:${txt(t.title)} (${i + 1} of ${ss.length})`, `LOCATION:${txt(t.mode === "online" ? "Online, join from your SkillRadius dashboard" : "SkillRadius " + t.batch)}`, "END:VEVENT"]), "END:VCALENDAR"].join("\r\n"); };

  function render() {
    const t = SR.training(SR.hashId());
    if (!t) { location.replace(location.hash.length > 1 ? "404.html" : "trainings.html"); return; }
    document.title = t.title + " · SkillRadius";
    const tr = SR.trainer(t.trainer), left = t.seats - t.taken, enrolled = SR.isEnrolled("trainings", t.id);
    const ss = SR.sessionsOf(t);
    const others = SR.openTrainings().filter(x => x.id !== t.id).slice(0, 2);

    $("#main").innerHTML = `
    <section class="tb">
      <div class="wrap tb-g">
        <header class="tb-h">
          <ol class="crumbs"><li><a href="index.html">Home</a></li><li><a href="trainings.html">Industrial Training</a></li><li>${esc(t.cat)}</li></ol>
          <div class="tb-tags"><span class="pill violet">${t.mode === "online" ? "Live online" : "In-person"}</span><span class="pill violet">${esc(t.batch)}</span>${left <= 5 && !t.closed ? `<span class="pill red">Only ${left} seats left</span>` : ""}</div>
          <h1>${esc(t.title)}</h1>
          <p class="lead">${esc(t.summary)}</p>
          <dl class="tb-f">
            <div>${icon("cal")}<dt>Starts</dt><dd>${fmtDate(t.start, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</dd></div>
            <div>${icon("clock")}<dt>Timing</dt><dd>${esc(t.days)}, ${esc(t.time)}</dd></div>
            <div>${icon("training")}<dt>Length</dt><dd>${t.weeks ? t.weeks + " weeks, " + ss.length + " sessions" : "2-day workshop"}</dd></div>
            ${t.rating ? `<div>${icon("star")}<dt>Batch rating</dt><dd>${t.rating} out of 5</dd></div>` : `<div>${icon("users")}<dt>Batch size</dt><dd>Up to ${t.seats} learners</dd></div>`}
          </dl>
        </header>
        <article class="tb-b detail-b">
          <nav class="tb-n" aria-label="On this page">${[["included", "What's included"], ["syllabus", "Syllabus"], ["schedule", "Schedule"], ["trainer", "Trainer"], ["certificate", "Certificate"], ["faq", "FAQ"]].map(([k, l]) => `<button type="button" data-to="${k}">${l}</button>`).join("")}</nav>
          <section class="tb-in" id="s-included">
            <h2>What's included</h2>
            <ul class="check-list outcomes">${t.includes.map(x => `<li>${icon("checkc")}${esc(x)}</li>`).join("")}</ul>
          </section>

          <section id="s-syllabus">
            <h2>Syllabus</h2>
            <ol class="timeline">${t.syllabus.map(([w, h, d]) => `<li><span class="when">${esc(w)}</span><span class="dot"></span><div><b>${esc(h)}</b><span>${esc(d)}</span></div></li>`).join("")}</ol>
          </section>

          <section id="s-schedule">
            <h2>Session calendar</h2>
            <p class="cal-n">${ss.length} sessions, ${fmtDate(ss[0], { day: "numeric", month: "long" })} to ${fmtDate(ss[ss.length - 1], { day: "numeric", month: "long", year: "numeric" })}. Each one runs ${esc(t.time)}.</p>
            <div class="mcals">${calendar(ss)}</div>
          </section>

          <section id="s-trainer">
            <h2>Your trainer</h2>
            <div class="card instructor">
              <span class="avatar-i" style="background:${tr.color}">${SR.face(tr)}</span>
              <div><h3>${esc(tr.name)}</h3><p class="small muted">${esc(tr.role)}</p><p style="margin-top:10px">${esc(tr.bio)}</p>${SR.instructors && SR.instructors[t.trainer] ? `<a class="link small" href="instructor.html#${t.trainer}" style="display:inline-block;margin-top:8px">View profile →</a>` : ""}</div>
            </div>
          </section>

          ${t.mode === "in-person" ? `<section><h2>Venue</h2><div class="card row" style="gap:14px;align-items:flex-start">${icon("pin", 'width="22" height="22" style="color:var(--primary)"')}<div><b>SkillRadius ${esc(t.batch)}</b><p class="muted small" style="margin-top:4px">${t.batch.startsWith("Bengaluru") ? "Cinnabar Hills, Embassy Golf Links Business Park, Challaghatta, Bengaluru 560071" : "Address shared with registered learners one week before the workshop."}</p></div></div></section>` : ""}

        </article>

        <aside class="buy-box">
          ${SR.batchPhoto(t)}
          <div class="b">
            ${enrolled ? `
              <span class="pill green" style="justify-self:start">${icon("check")}Your seat is reserved</span>
              <p class="small muted">First session: <b style="color:var(--ink)">${fmtDate(ss[0], { weekday: "short", day: "numeric", month: "short" })}, ${esc(t.time)}</b>. The join link appears on your dashboard 15 minutes before each session.</p>
              <a class="btn lg block" href="dashboard.html#trainings">Open in My Learning</a>
              <button class="btn ghost block" id="ics">${icon("cal")}Add sessions to calendar</button>
            ` : t.closed ? `
              <span class="pill grey" style="justify-self:start">Enrolment closed</span>
              <p class="small muted">This batch is already running. The next one starts ${SR.training(t.next) ? fmtDate(SR.training(t.next).start, { day: "numeric", month: "long" }) : "soon"}.</p>
              <a class="btn lg block" href="training.html#${t.next}">See the next batch</a>
            ` : `
              <div class="price"><b>${inr(t.price)}</b><s>${inr(t.mrp)}</s><span class="off">${off(t.price, t.mrp)}% OFF</span></div>
              <div class="seats">${t.taken} of ${t.seats} seats filled, <b style="color:${left <= 5 ? "var(--danger-ink)" : "var(--ink)"}">${left} left</b><div class="bar"><span style="width:${SR.pct(t.taken, t.seats)}%"></span></div></div>
              <a class="btn lg block" href="checkout.html#training/${t.id}">Reserve a seat</a>
              <ul class="assure"><li>${SR.ficon("check_circle")}Pay in 3 interest-free instalments</li><li>${SR.ficon("check_circle")}Full refund up to 3 days before the start</li></ul>
            `}
            <ul>
              <li>${icon("cal")}${fmtDate(t.start, { day: "numeric", month: "long" })}${" – " + fmtDate(ss[ss.length - 1], { day: "numeric", month: "long" })}</li>
              <li>${icon("clock")}${esc(t.days)}, ${esc(t.time)}</li>
              <li>${icon(t.mode === "online" ? "video" : "pin")}${t.mode === "online" ? "Live online, with recordings" : "In person at our " + esc(t.batch)}</li>
              <li>${icon("users")}Max ${t.seats} learners</li>
            </ul>
          </div>
        </aside>
      </div>
    </section>

    <section class="band" id="s-certificate"><div class="wrap"><div class="kc">
      <div class="kc-l"><span class="eyebrow">Your certificate</span><h2>Finish with proof of your work</h2><p>Attend at least 75% of the sessions and submit your project to get this certificate with your name on it.</p><ul class="kd-ticks"><li>${SR.ficon("check_circle")}Employers can check it by scanning the QR code</li><li>${SR.ficon("check_circle")}Download it as a PDF or add it to LinkedIn</li></ul></div>
      <div class="kc-r"><span class="kc-s" aria-hidden="true"></span><span class="kc-s" aria-hidden="true"></span><div class="kc-p">${SR.courseCert({ title: t.title, hours: hoursOf(t, ss.length), live: true })}</div></div>
    </div></div></section>

    <section class="band section"><div class="wrap lv-prep detail">
          <section>
            <h2>Before you join</h2>
            <ul class="kd-ticks">${(t.mode === "online" ? ["A laptop with a camera, a microphone and a modern browser", "A steady internet connection", t.cat === "Development" ? "Your setup guide, sent a week before the first session" : "Nothing to install, because sessions run in the browser", "The join link, on your dashboard 15 minutes before each session"] : [t.cat === "Creative" ? "Your phone, because you'll shoot and edit on it" : "A laptop, for the hands-on work", t.batch.startsWith("Bengaluru") ? "The studio address, shown above" : "The venue details, sent a week before the workshop", `Time for both full days, ${t.time}`]).map(x => `<li>${SR.ficon("check_circle")}${esc(x)}</li>`).join("")}</ul>
          </section>
          <section id="s-faq">
            <h2>Batch FAQ</h2>
            <div class="acc faq">${SR.faqHTML([
              t.mode === "online" ? ["What if I miss a session?", "Every session is recorded and posted to your dashboard within a few hours."] : ["What if I can't come on the day?", "Write to support@skillradius.in. You can move to a later workshop once, free of charge, up to 3 days before the start."],
              ["Can I switch batches?", "Yes, once, free of charge, up to 3 days before the start date."],
              ["How do I get the certificate?", "Attend at least 75% of sessions and submit the capstone project."]
            ], false)}</div>
          </section>
    </div></section>

    <section class="band section tight alt">
      <div class="wrap">
        <div class="sec-head left" style="margin-bottom:24px"><h2 style="font-size:26px">Other upcoming batches</h2></div>
        <div class="grid-2">${others.map(o => SR.trainingCard(o)).join("")}</div>
      </div>
    </section>
    ${t.closed && !enrolled ? "" : `<div class="kd-buy" id="buybar">${enrolled ? `<span><small>Starts ${fmtDate(ss[0], { day: "numeric", month: "short" })}</small></span><a class="btn" href="dashboard.html#trainings">My Learning</a>` : `<span><b>${inr(t.price)}</b><s>${inr(t.mrp)}</s></span><a class="btn" href="checkout.html#training/${t.id}">Reserve a seat</a>`}</div>`}`;
    watch(); if (SR.tickCountdowns) SR.tickCountdowns();

    SR.$$(".tb-n [data-to]").forEach(b => b.addEventListener("click", () => { const e = $("#s-" + b.dataset.to); e.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" }); }));
    const ics = $("#ics");
    if (ics) ics.addEventListener("click", () => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([icsFile(t, ss)], { type: "text/calendar" })); a.download = `SkillRadius ${t.title.replace(/[^\w ]+/g, "")}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); SR.toast("Calendar file downloaded. Open it to add every session."); });
  }
  addEventListener("hashchange", () => { render(); scrollTo(0, 0); });
  render();
})();
