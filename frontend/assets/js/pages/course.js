/* Course detail — course.html#<course-id> */
(function () {
  const { $, esc, icon, inr, off, stars } = SR;

  // Phones: the price bar appears once the main button has scrolled away
  let io;
  const watch = () => { if (io) io.disconnect(); const b = $(".buy-box .buy"), bar = $("#buybar"); if (!b || !window.IntersectionObserver) return; io = new IntersectionObserver(([x]) => { const on = !x.isIntersecting && x.boundingClientRect.top < 0; bar.classList.toggle("on", on); document.body.classList.toggle("has-kbuy", on); }, { rootMargin: "0px 0px 99999px 0px" }); io.observe(b); };

  function render() {
    const c = SR.course(SR.hashId());
    if (!c) { location.replace(location.hash.length > 1 ? "404.html" : "courses.html"); return; }
    document.title = c.title + " · SkillRadius";
    const tr = SR.trainer(c.instructor);
    const enrolled = SR.isEnrolled("courses", c.id);
    const prog = enrolled ? SR.progressOf(c.id) : null;
    const lessons = SR.lessons(c);
    const counts = { video: lessons.filter(l => l.type === "video").length, notes: lessons.filter(l => l.type === "notes").length, quiz: lessons.filter(l => l.type === "quiz").length };
    const typeIcon = { video: "play", notes: "notes", quiz: "quiz" };
    const related = SR.courses.filter(x => x.id !== c.id && x.cat === c.cat).concat(SR.courses.filter(x => x.id !== c.id && x.cat !== c.cat)).slice(0, 3);
    const dist = [[5, 62], [4, 24], [3, 9], [2, 3], [1, 2]];
    const user = SR.auth.user();
    const learnerReviews = ((SR.store.get("reviews", {}) || {})[c.id] || []).filter(r => r.status !== "hidden");
    const myReview = user ? learnerReviews.find(r => r.email === user.email) : null;
    const canReview = enrolled && prog && prog.pct >= 20 && !myReview;
    const wished = SR.wishlist().includes(c.id);

    const fi = (n, a = "") => SR.ficon(n, a);
    const revSec = `
          <section class="sec rv-sec" id="s-reviews">
            <h2>Learner Reviews</h2>
            ${c.reviews ? `<div class="rating-summary">
              <div><div class="big">${c.rating}</div><div class="stars">${stars(c.rating)}</div><div class="tiny muted">Course rating · ${c.reviews.toLocaleString("en-IN")} ratings</div></div>
              <div class="bars">${dist.map(([st, p]) => `<div><span>${st} ★</span><span class="bar"><span style="width:${p}%"></span></span><span class="num">${p}%</span></div>`).join("")}</div>
            </div>` : learnerReviews.length ? "" : `<p class="muted">No reviews yet. Learners can leave one after they start the course.</p>`}
            ${canReview ? `<form class="card stack" id="review-form" style="margin-bottom:16px;background:var(--primary-softer);border-color:var(--primary-line)" novalidate>
              <b>How's the course going? Leave a review</b>
              <div class="star-input" role="radiogroup" aria-label="Your rating">${[5, 4, 3, 2, 1].map(n => `<input type="radio" name="rs" id="rs${n}" value="${n}"><label for="rs${n}" title="${n} star${n > 1 ? "s" : ""}">★</label>`).join("")}</div>
              <div class="field"><label for="rv-text" class="sr-only">Your review</label><textarea id="rv-text" placeholder="What did you like? What could be better?" style="min-height:90px"></textarea></div>
              <button class="btn sm" type="submit" style="justify-self:start">Post review</button>
            </form>` : enrolled && !myReview ? `<p class="small muted" style="margin-bottom:14px">You can review this course after completing 20% of it.</p>` : ""}
            <div class="review-list">${learnerReviews.slice().reverse().map(r => `
              <div class="review"><div class="top"><span class="avatar-i" style="background:#3c59c8">${SR.initials(r.name)}</span><div><b>${esc(r.name)}${r.email === (user || {}).email ? ' <span class="pill blue">You</span>' : ""}</b><span class="stars tiny">${stars(r.rating)}</span> <span class="tiny muted">${SR.fmtDate(r.at, { day: "numeric", month: "short" })} · verified learner</span></div></div><p>${esc(r.text)}</p></div>`).join("")}
              ${(c.reviews ? SR.reviews : []).map(r => `<div class="review"><div class="top"><span class="avatar-i" style="background:${r.color}">${SR.initials(r.name)}</span><div><b>${esc(r.name)}</b><span class="stars tiny">${stars(r.rating)}</span> <span class="tiny muted">${r.when}</span></div></div><p>${esc(r.text)}</p></div>`).join("")}</div>
          </section>`;

    $("#main").innerHTML = `
    <section class="tb"><div class="wrap tb-g">
      <header class="tb-h">
        <ol class="crumbs"><li><a href="index.html">Home</a></li><li><a href="courses.html">Courses</a></li><li><a href="courses.html#cat=${encodeURIComponent(c.cat)}">${esc(c.cat)}</a></li></ol>
        <div class="tb-tags"><span class="pill violet">Self-paced course</span><span class="pill violet">${esc(c.level)}</span>${c.bestseller ? `<span class="pill violet">${fi("check", 'width="15" height="15"')}Best Seller</span>` : ""}</div>
        <h1>${esc(c.title)}</h1>
        <p class="lead">${esc(c.subtitle)}</p>
        <dl class="tb-f">
          <div>${icon("clock")}<dt>Length</dt><dd>${c.hours} ${c.hours === 1 ? "hour" : "hours"} of video</dd></div>
          <div>${icon("book")}<dt>Lessons</dt><dd>${lessons.length} in ${c.modules.length} modules</dd></div>
          <div>${icon("star")}<dt>Rating</dt><dd>${c.reviews ? `${c.rating} out of 5 (${c.reviews.toLocaleString("en-IN")})` : "New course"}</dd></div>
          <div>${icon("training")}<dt>Created by</dt><dd>${esc(tr.name === "SkillRadius Studio" ? "SkillRadius" : tr.name)}</dd></div>
        </dl>
      </header>
      <article class="tb-b">
        <nav class="tb-n" aria-label="On this page">${[["overview", "Overview"], ["learn", "What you'll learn"], ["curriculum", "Curriculum"], ["instructor", "Instructor"], ["certificate", "Certificate"], ["reviews", "Reviews"], ["faq", "FAQ"]].map(([k, l]) => `<button type="button" data-to="${k}">${l}</button>`).join("")}</nav>
        <section class="sec ov" id="s-overview"><h2>Course Overview</h2>${c.overview.map(p => `<p>${esc(p)}</p>`).join("")}</section>
        <section class="sec tb-in" id="s-learn"><h2>What You'll Learn</h2><p class="note">By the end of this course, you will be able to:</p>
          <ul class="out">${c.outcomes.map(o => `<li><i>${fi("check")}</i>${esc(o)}</li>`).join("")}</ul>
        </section>
        <section class="sec"><h2>This Course Includes</h2>
          <ul class="inc">${[["schedule", `${c.hours} ${c.hours === 1 ? "hour" : "hours"} on-demand video`], ["description", `${c.articles} ${c.articles === 1 ? "article" : "articles"}`], ["download", `${c.resources} downloadable ${c.resources === 1 ? "resource" : "resources"}`], ["mobile", "Access on mobile and TV"], ["closed_caption", "Closed captions"], ["award_star", "Certificate of completion"]].map(([i, t]) => `<li>${fi(i)}${t}</li>`).join("")}</ul>
        </section>
        <section class="sec" id="s-curriculum"><h2>Curriculum</h2><p class="note">${c.modules.length} modules · ${counts.video} ${counts.video === 1 ? "video" : "videos"} · ${counts.notes} notes · ${counts.quiz} ${counts.quiz === 1 ? "quiz" : "quizzes"}</p>
          <div class="acc" style="margin-top:16px">${c.modules.map((m, mi) => `
            <details ${mi === 0 ? "open" : ""}>
              <summary>Module ${mi + 1}: ${esc(m.title)}<span class="meta">${m.lessons.length} lessons</span>${fi("keyboard_arrow_down")}</summary>
              <ul class="lessons">${m.lessons.map((l, li) => {
                const key = mi + "-" + li, open = enrolled || (mi === 0 && li === 0), done = prog && prog.done.includes(key);
                return `<li>${done ? fi("check_circle", 'style="color:var(--success)"') : fi(l[1] === "video" ? "play_circle" : l[1] === "quiz" ? "quiz" : "description")}
                  ${open ? `<a href="learn.html#${c.id}/${enrolled ? key : "0-0"}" style="text-decoration:none">${esc(l[0])}${!enrolled ? ' <span class="pill blue" style="margin-left:6px">Preview</span>' : ""}</a>` : `<span>${esc(l[0])}</span>`}
                  <span class="d">${open ? esc(l[2]) : fi("lock", 'width="15" height="15"')}</span></li>`; }).join("")}</ul>
            </details>`).join("")}</div>
        </section>
        ${c.requirements.length ? `<section class="sec"><h2>Requirements</h2><ul class="inc">${c.requirements.map(r => `<li>${fi("arrow_forward_ios", 'style="width:14px;height:14px;color:var(--primary)"')}${esc(r)}</li>`).join("")}</ul></section>` : ""}
        <section class="sec" id="s-instructor"><h2>Instructor</h2>
          <div class="card instructor" style="margin-top:16px">
            <span class="avatar-i" style="background:${tr.color}">${SR.face(tr)}</span>
            <div><h3>${esc(tr.name)}</h3><p class="small muted">${esc(tr.role)}</p><p style="margin-top:10px">${esc(tr.bio)}</p>${c.instructor !== "skillradius" ? `<a class="link small" href="instructor.html#${c.instructor}" style="display:inline-block;margin-top:8px">View profile →</a>` : ""}</div>
          </div>
        </section>
      </article>

      <aside class="buy-box">
        <a class="cb-pic" href="learn.html#${c.id}${enrolled ? "" : "/0-0"}"><img src="${c.img}" alt=""><span class="cb-play"><i>${icon("play")}</i>${enrolled ? "Open the course" : "Watch the first lesson free"}</span></a>
        <div class="b">
          ${enrolled ? `
            <div class="prog"><div class="row"><span class="pill green">${icon("check")}You're enrolled</span><b>${prog.pct}%</b></div><div class="bar"><span style="width:${prog.pct}%"></span></div><span class="small muted">${prog.doneCount} of ${prog.total} lessons complete</span></div>
            <a class="btn block buy" href="learn.html#${c.id}">${prog.doneCount ? "Continue learning" : "Start learning"} ${icon("arrow")}</a>`
          : `<div class="price"><b>${c.price ? inr(c.price) : "Free"}</b>${c.mrp ? `<s>${inr(c.mrp)}</s><span class="off">${off(c.price, c.mrp)}% OFF</span>` : ""}</div>
            <a class="btn block buy" href="checkout.html#course/${c.id}">${c.price === 0 ? "Enroll for free" : "Buy Now"}</a>
            ${c.mrp && SR.offerDaysLeft() ? `<p class="hurry">${SR.offerDaysLeft() === 1 ? "Last day at this price" : `${SR.offerDaysLeft()} days left at this price`}</p>` : ""}
            <ul class="assure">${c.price ? `<li>${fi("check_circle")}30-day money-back guarantee</li>` : ""}<li>${fi("check_circle")}Lifetime access${c.price ? ", price includes GST" : ""}</li></ul>
            <ul><li>${icon("cert")}Certificate of completion</li><li>${icon("download")}${c.resources} downloadable ${c.resources === 1 ? "resource" : "resources"}</li><li>${fi("mobile")}Learn on phone or laptop</li></ul>`}
          <div class="cb-acts">${user && !enrolled ? `<button class="btn plain" type="button" id="wish" aria-pressed="${wished}">${icon("heart", wished ? 'style="color:var(--live);fill:var(--live)"' : "")}${wished ? "Saved" : "Save"}</button>` : ""}<button class="btn plain" type="button" id="share">${icon("share")}Share</button></div>
          ${enrolled ? `<h3 class="mods">Your modules</h3><div class="pmods">${c.modules.map((m, mi) => `<details ${enrolled && prog && mi === Math.min(c.modules.length - 1, Math.floor(prog.doneCount / Math.max(1, m.lessons.length))) ? "open" : ""}>
              <summary>Module ${mi + 1}: ${esc(m.title)}${enrolled ? fi("keyboard_arrow_down", 'class="chev"') : fi("lock")}</summary>
              <ul>${m.lessons.map((l, li) => { const key = mi + "-" + li, done = prog && prog.done.includes(key), open = enrolled || (mi === 0 && li === 0);
                return `<li class="${done ? "done" : ""}">${open ? `<a href="learn.html#${c.id}/${enrolled ? key : "0-0"}">${esc(l[0])}</a>` : `<span>${esc(l[0])}</span>`}<span class="d">${done ? "✓" : open ? esc(l[2]) : ""}</span></li>`; }).join("")}</ul>
            </details>`).join("")}</div>` : ""}
        </div>
      </aside>
    </div></section>
    <section class="in kd-wide" id="s-certificate"><div class="kc">
      <div class="kc-l"><span class="eyebrow">Your certificate</span><h2>Finish the course, keep the proof</h2><p>Complete every lesson and quiz to get this certificate with your name on it. Employers can check it by scanning the QR code.</p><ul class="kd-ticks"><li>${fi("check_circle")}Download it as a PDF</li><li>${fi("check_circle")}Share it on LinkedIn</li><li>${fi("check_circle")}Never expires</li></ul></div>
      <div class="kc-r"><span class="kc-s" aria-hidden="true"></span><span class="kc-s" aria-hidden="true"></span><div class="kc-p">${SR.courseCert(c)}</div></div>
    </div></section>
    <div class="in kd-wide kd-two">${revSec}
        <section class="sec" id="s-faq"><h2>Frequently asked questions</h2>
          <div class="acc faq" style="margin-top:16px">${SR.faqHTML([
            ["How long do I have access?", "Once you enrol, the course stays in My Learning with lifetime access, including future updates to the lessons."],
            ["Do I get a certificate?", `Yes. Finish every lesson and quiz and a certificate of completion is issued in your dashboard, with an ID anyone can check on the Verify page.`],
            ["Can I learn on my phone?", "Yes. Lessons, notes and quizzes work in any modern browser on phone, tablet or laptop, and your progress syncs across devices."],
            ["What if the course isn't right for me?", "You can request a full refund within 30 days of purchase if you've completed less than 30% of the course. See the Refund Policy for details."],
            ["Who do I ask if I get stuck?", "Use the Q&A on each lesson, or raise a ticket from Help & support. Our team replies within one working day."]
          ], false)}</div>
        </section>
    </div>
    <section class="in kd-wide">
      <h2 style="font-size:clamp(22px,1.62vw,28px);font-weight:600;color:#202020;margin-bottom:24px">You might also like</h2>
      <div class="grid-3" style="gap:24px">${related.map(SR.courseCard).join("")}</div>
    </section>
    <div class="kd-buy" id="buybar">${enrolled ? `<span><small>${prog.pct}% complete</small></span><a class="btn" href="learn.html#${c.id}">${prog.doneCount ? "Continue learning" : "Start learning"}</a>` : `<span><b>${c.price ? inr(c.price) : "Free"}</b>${c.mrp ? `<s>${inr(c.mrp)}</s>` : ""}</span><a class="btn" href="checkout.html#course/${c.id}">${c.price ? "Buy now" : "Enroll for free"}</a>`}</div>`;
    watch();
    SR.$$(".tb-n [data-to]").forEach(b => b.addEventListener("click", () => $("#s-" + b.dataset.to).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" })));

    const w = $("#wish"); if (w) w.addEventListener("click", () => { const on = SR.toggleWish(c.id); SR.toast(on ? "Saved to your wishlist" : "Removed from wishlist"); const y = scrollY; render(); scrollTo(0, y); });
    const rf = $("#review-form");
    if (rf) rf.addEventListener("submit", e => {
      e.preventDefault();
      const r = rf.querySelector('input[name="rs"]:checked'), text = $("#rv-text").value.trim();
      if (!r) { SR.toast("Choose a star rating"); return; }
      if (text.length < 10) { SR.fieldError($("#rv-text"), "Write at least a sentence."); return; }
      // → Replace with POST /api/courses/:id/reviews
      const all = SR.store.get("reviews", {}) || {}; all[c.id] = [...(all[c.id] || []), { name: user.firstName + " " + (user.lastName || "").charAt(0) + ".", email: user.email, rating: +r.value, text, at: Date.now(), status: "published" }];
      SR.store.set("reviews", all); SR.toast("Thanks! Your review is live."); const y = scrollY; render(); scrollTo(0, y);
    });
    $("#share").addEventListener("click", () => {
      const url = location.href;
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => SR.toast("Course link copied"), () => SR.toast("Copy this link: " + url));
    });
  }
  addEventListener("hashchange", () => { render(); scrollTo(0, 0); });
  render();
})();
