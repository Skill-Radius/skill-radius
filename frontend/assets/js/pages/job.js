/* One open role: job.html#<job-id> */
(function () {
  const { $, $$, icon, esc } = SR; let io;
  function render() {
    const j = SR.jobs.find(x => x.id === SR.hashId());
    if (!j) { location.replace(location.hash.length > 1 ? "404.html" : "careers.html"); return; }
    document.title = j.title + " · Careers at SkillRadius";
    const more = [...SR.jobs.filter(x => x.id !== j.id && x.team === j.team), ...SR.jobs.filter(x => x.team !== j.team)].slice(0, 3), ul = (a) => `<ul class="ce-list">${a.map(t => `<li>${icon("checkc")}<span>${esc(t)}</span></li>`).join("")}</ul>`;
    $("#main").innerHTML = `
    <section class="tb"><div class="wrap tb-g">
      <header class="tb-h">
        <ol class="crumbs"><li><a href="index.html">Home</a></li><li><a href="careers.html">Careers</a></li><li>${esc(j.team)}</li></ol>
        <div class="tb-tags"><span class="pill violet">${esc(j.team)}</span></div>
        <h1>${esc(j.title)}</h1><p class="lead">${esc(j.desc)}</p>
        <dl class="tb-f"><div>${icon("pin")}<dt>Location</dt><dd>${esc(j.location)}</dd></div><div>${icon("clock")}<dt>Type</dt><dd>${esc(j.type)}</dd></div><div>${icon("award")}<dt>Experience</dt><dd>${esc(j.exp)}</dd></div><div>${icon("users")}<dt>Team</dt><dd>${esc(j.team)}</dd></div></dl>
      </header>
      <article class="tb-b">
        <section style="margin-top:0"><h2>What you'll do</h2>${ul(j.does || [j.desc])}</section>
        <section class="tb-in"><h2>What we look for</h2>${ul(j.reqs)}</section>
        <section><h2>How we hire</h2><ol class="jb-steps">${[["Apply", "Send your resume. We reply within 5 working days."], ["Intro call", "30 minutes with the hiring manager."], ["Skills task", "A short, paid task close to the real work."], ["Meet the team", "Then a written offer with salary and joining date."]].map(([h, t], i) => `<li><i>${i + 1}</i><b>${h}</b><span>${t}</span></li>`).join("")}</ol></section>
      </article>
      <aside class="buy-box"><div class="b">
        <h2 class="jb-h">Interested in this role?</h2><p class="jb-p">Attach your resume and tell us how to reach you. It takes about two minutes.</p>
        <button class="btn block buy" type="button" data-apply="${j.id}">Apply for this role</button>
        <div class="cb-acts"><button class="btn plain" type="button" id="share">${icon("share")}Share</button><a class="btn plain" href="careers.html">All roles</a></div>
        <p class="jb-n">Need an adjustment to apply? Write to <a href="mailto:${esc(SR.settings().email)}">${esc(SR.settings().email)}</a>.</p>
      </div></aside>
    </div></section>
    <div class="kd-buy" id="buybar"><span><small>${esc(j.location)}</small></span><button class="btn" type="button" data-apply="${j.id}">Apply</button></div>
    <section class="band section alt"><div class="wrap"><div class="in-bar"><h2>Other open roles</h2><a class="link" href="careers.html">See all ${SR.jobs.length}</a></div><div class="jb-more">${more.map(x => `<a href="job.html#${x.id}"><small>${esc(x.team)}</small><b>${esc(x.title)}</b><span>${esc(x.location)} · ${esc(x.type)}</span></a>`).join("")}</div></div></section>`;
    if (io) io.disconnect();
    if (window.IntersectionObserver) { io = new IntersectionObserver(([x]) => { const on = !x.isIntersecting && x.boundingClientRect.top < 0; $("#buybar").classList.toggle("on", on); document.body.classList.toggle("has-kbuy", on); }, { rootMargin: "0px 0px 99999px 0px" }); io.observe($(".buy-box .buy")); }
    $("#share").addEventListener("click", () => { const url = location.href; (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => SR.toast("Link copied"), () => SR.toast("Copy this link: " + url)); });
  }
  document.addEventListener("click", e => { const b = e.target.closest("[data-apply]"); if (b) SR.applyJob(b.dataset.apply); });
  addEventListener("hashchange", () => { render(); scrollTo(0, 0); }); render();
})();
