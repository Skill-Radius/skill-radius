/* Pieces shared by the Courses list and course pages. */
(function () {
  const { esc, ficon } = SR;
  // A lesson player, filled from the course's own first module
  SR.coursePlayer = (c) => {
    const m = c.modules[0], n = SR.lessons(c).length;
    return `<span class="kp-video"><img class="kp-img" src="${c.img}" alt="">
      <span class="kp-play">${ficon("play_circle")}</span><span class="kp-t"><small>Free lesson</small>${esc(m.lessons[0][0])}</span><span class="kp-bar"><i></i></span></span>
      <span class="kp-list"><b>${esc(c.title)}</b><small>Module 1: ${esc(m.title)}</small>${m.lessons.map((l, i) => `<span class="${i ? "" : "on"}">${ficon(i ? (l[1] === "quiz" ? "quiz" : "play_circle") : "play_circle")}<em>${esc(l[0])}</em><i>${i ? esc(l[2]) : "Free"}</i></span>`).join("")}<small>${c.modules.length} modules, ${n} lessons</small></span>`;
  };
  // The real certificate of completion, for this course
  SR.courseCert = (c) => SR.certSheet({ id: "CERT-SR-RJS-2026-047", isCert: false, live: !!c.live, name: "Your Name", program: c.title, code: "", level: "", issued: new Date(), valid: null, score: "", duration: `${c.hours} hours`, skills: [] });
})();
