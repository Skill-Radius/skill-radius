/* Drawings shared by the Courses list and course pages. */
(function () {
  const { esc, ficon } = SR;
  // A lesson player, filled from the course's own first module
  SR.coursePlayer = (c) => {
    const m = c.modules[0], n = SR.lessons(c).length;
    return `<span class="kp-video"><svg viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="kp-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4a68e0"/><stop offset=".55" stop-color="#2a48c4"/><stop offset="1" stop-color="#14287a"/></linearGradient></defs><path d="M0 0H640V360H0z" fill="url(#kp-g)"/><g fill="none" stroke="#fff" stroke-width="1">${Array.from({ length: 20 }, (_, i) => `<circle cx="320" cy="180" r="${64 + i * 20}" stroke-opacity="${(.26 - i * .011).toFixed(3)}"/>`).join("")}</g><path d="M640 0v90A90 90 0 0 1 550 0z" fill="#fff" fill-opacity=".14"/></svg>
      <span class="kp-play">${ficon("play_circle")}</span><span class="kp-t"><small>Free lesson</small>${esc(m.lessons[0][0])}</span><span class="kp-bar"><i></i></span></span>
      <span class="kp-list"><b>${esc(c.title)}</b><small>Module 1: ${esc(m.title)}</small>${m.lessons.map((l, i) => `<span class="${i ? "" : "on"}">${ficon(i ? (l[1] === "quiz" ? "quiz" : "play_circle") : "play_circle")}<em>${esc(l[0])}</em><i>${i ? esc(l[2]) : "Free"}</i></span>`).join("")}<small>${c.modules.length} modules, ${n} lessons</small></span>`;
  };
  // The real certificate of completion, for this course
  SR.courseCert = (c) => SR.certSheet({ id: "CERT-SR-RJS-2026-047", isCert: false, live: !!c.live, name: "Your Name", program: c.title, code: "", level: "", issued: new Date(), valid: null, score: "", duration: `${c.hours} hours`, skills: [] });
})();
