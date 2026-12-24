/* Careers — perks, open roles with team filter, application modal */
(function () {
  const { $, icon, esc } = SR;
  $("#perks").innerHTML = [
    ["heart", "Health cover", "For you, your partner, kids and parents."],
    ["book", "Free learning", "Every SkillRadius program, plus a ₹50,000 yearly learning budget."],
    ["home", "Hybrid work", "3 days in our Bengaluru office, 2 from anywhere."],
    ["trend", "ESOPs", "Every full-time teammate owns a part of SkillRadius."]
  ].map(([i, t, d], n) => `<div class="cr-perk" style="--i:${n}"><span class="ic">${icon(i)}</span><h3>${t}</h3><p>${d}</p></div>`).join("");

  let team = "All";
  const teams = ["All", ...new Set(SR.jobs.map(j => j.team))];
  function render() {
    $("#teams").innerHTML = teams.map(t => `<button type="button" class="bl-cat" aria-pressed="${t === team}" data-team="${esc(t)}">${esc(t)}<span>${t === "All" ? SR.jobs.length : SR.jobs.filter(j => j.team === t).length}</span></button>`).join("");
    $("#jobs").innerHTML = SR.jobs.filter(j => team === "All" || j.team === team).map(j => `
      <article class="job"><span class="jic">${esc(j.team.slice(0, 2))}</span><div><span class="jt">${esc(j.team)}</span><h3><a href="job.html#${j.id}">${esc(j.title)}</a></h3><p>${esc(j.desc)}</p>
        <div class="meta"><span>${icon("pin")}${esc(j.location)}</span><span>${icon("clock")}${esc(j.type)}</span><span>${icon("award")}${esc(j.exp)}</span></div></div>
        <div class="job-go"><a class="btn ghost" href="job.html#${j.id}">View role</a><button class="btn" type="button" data-apply="${j.id}">Apply ${icon("arrow")}</button></div></article>`).join("");
  }
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-team]"); if (t) { team = t.dataset.team; render(); return; }
    const a = e.target.closest("[data-apply]"); if (!a) return;
    SR.applyJob(a.dataset.apply);
  });
  render();
})();
