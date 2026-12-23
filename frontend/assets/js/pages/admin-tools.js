/* =====================================================================
   Admin tools — course builder, new batch, article editor, events,
   trainers, exam questions, email previews and site settings.
   Loaded before admin.js, which mounts these views in the panel.
   Data is kept with SR.store and applied to the site in ui.js (applyCustom).
   → With the backend, swap each SR.store.set for the matching API call.
===================================================================== */
SR.adminTools = function () {
  const { $, $$, esc, icon, inr } = SR;
  const custom = () => ({ certs: [], trainings: [], posts: [], events: [], trainers: {}, ...(SR.store.get("custom", {}) || {}) });
  const saveCustom = (c) => SR.store.set("custom", c);
  const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
  const COVERS = [["full-stack", "Code"], ["react", "React"], ["ai-automation", "Automation"], ["ai-video", "AI video"], ["portfolio", "Portfolio"], ["cert-data-ai", "Data"], ["cert-uiux", "Design"], ["cert-python", "Python"], ["cert-cyber", "Security"], ["cert-dm", "Marketing"]].map(([f, l]) => [`assets/img/${f}.jpg`, l]);
  const cats = () => [...new Set(SR.courses.map(c => c.cat))];
  const opt = (list, cur) => list.map(x => { const [v, l] = Array.isArray(x) ? x : [x, x]; return `<option value="${esc(v)}" ${v === cur ? "selected" : ""}>${esc(l)}</option>`; }).join("");
  const trainerOpts = (cur) => opt(Object.entries(SR.instructors).map(([k, t]) => [k, t.name]), cur);
  const fld = (id, label, html, req) => `<div class="field"><label for="${id}">${label}${req ? ' <span class="req">*</span>' : ""}</label>${html}</div>`;
  const need = (m, id, ok, msg) => { const el = m.querySelector("#" + id); SR.fieldError(el, ok(el.value.trim()) ? "" : msg); return ok(el.value.trim()); };
  const actions = (label) => `<div class="btn-row"><button class="btn plain" type="button" data-close>Cancel</button><button class="btn" type="submit">${label}</button></div>`;
  const filled = (v) => !!v;

  /* ---------- Course builder ---------- */
  let cur = null;
  const drafts = () => SR.store.get("draftCourses", []) || [];
  function loadCourse() {
    const id = SR.session.get("builder"), d = drafts().find(x => x.id === id), live = SR.courses.find(x => x.id === id);
    const src = d || live; if (!src) return null;
    if (!cur || cur.id !== id) cur = { subtitle: "", level: "Beginner", instructor: "skillradius", img: COVERS[0][0], mrp: 0, outcomes: [], requirements: [], modules: [], ...JSON.parse(JSON.stringify(src)), draft: !!d && !d.live };
    return cur;
  }
  const secs = (t) => { const m = /^(\d+):(\d{2})$/.exec(t); return m ? +m[1] * 60 + +m[2] : 0; };
  function store() {
    const c = cur, ls = c.modules.flatMap(m => m.lessons), notes = ls.filter(l => l[1] === "notes").length;
    if (drafts().some(d => d.id === c.id)) {
      const { draft, ...rest } = c;
      Object.assign(rest, { hours: Math.max(1, Math.round(ls.reduce((s, l) => s + (l[1] === "video" ? secs(l[2]) : 0), 0) / 3600)), articles: notes, resources: notes, overview: [c.subtitle], lang: "English", short: c.title, reviews: 0, learners: 0, rating: 0, updated: SR.fmtDate(Date.now(), { month: "short", year: "numeric" }) });
      SR.store.set("draftCourses", drafts().map(d => d.id === c.id ? rest : d));
      const on = SR.courses.find(x => x.id === c.id); if (on) Object.assign(on, rest);
    } else {
      const patch = { title: c.title, subtitle: c.subtitle, cat: c.cat, level: c.level, instructor: c.instructor, img: c.img, price: c.price, mrp: c.mrp, outcomes: c.outcomes, requirements: c.requirements, modules: c.modules };
      const o = SR.store.get("overrides", {}) || {}; o.courses = o.courses || {}; o.courses[c.id] = { ...(o.courses[c.id] || {}), ...patch }; SR.store.set("overrides", o);
      Object.assign(SR.courses.find(x => x.id === c.id), JSON.parse(JSON.stringify(patch)));
    }
    const s = $("#cb-saved"); if (s) s.textContent = "Saved just now";
    checks();
  }
  const CT = { video: "Video", notes: "Text", quiz: "Questions" };
  const has = (l) => { const b = l[3] || {}; return l[1] === "video" ? !!b.video : l[1] === "notes" ? !!b.text : !!(b.qs && b.qs.length); };
  /* What's inside a lesson: a video link, the notes, or the quiz questions */
  function editContent(i, j) {
    const l = cur.modules[i].lessons[j], b = l[3] || {}, name = esc(l[0] || "Untitled lesson"), put = (x) => { l[3] = x; if (x.qs) l[2] = x.qs.length + " Q"; again(); };
    if (l[1] === "video") return SR.modal(`<h2>${name}</h2><form class="stack" novalidate>${fld("ct-v", "Video link", `<input id="ct-v" type="url" value="${esc(b.video || "")}" placeholder="https://">`, 1)}<p class="small muted" style="margin:0">Use a YouTube link or a direct link to an .mp4 file. Anyone can watch a public YouTube video, so keep paid lessons on a private video host.</p>${actions("Save video")}</form>`, (m) => { if (!need(m, "ct-v", v => /^https:\/\/\S+\.\S+/.test(v), "Enter a full link starting with https://")) return false; put({ video: m.querySelector("#ct-v").value.trim() }); SR.toast("Video saved"); });
    if (l[1] === "notes") return SR.modal(`<h2>${name}</h2><form class="stack" novalidate>${fld("ct-n", "Notes", `<textarea id="ct-n" style="min-height:300px">${esc(b.text || "")}</textarea>`, 1)}<p class="small muted" style="margin:0">Start a line with ## for a heading, - for a list, or &gt; for a tip.</p>${actions("Save notes")}</form>`, (m) => { if (!need(m, "ct-n", filled, "Write the notes.")) return false; put({ text: m.querySelector("#ct-n").value.trim() }); SR.toast("Notes saved"); }, { wide: true });
    const qs = b.qs ? JSON.parse(JSON.stringify(b.qs)) : [], blank = () => ({ q: "", o: ["", "", "", ""], a: 0 }); if (!qs.length) qs.push(blank());
    const card = (q, n) => `<fieldset class="qo" data-n="${n}"><legend>Question ${n + 1}</legend><div class="field"><input id="cq-${n}" value="${esc(q.q)}" aria-label="Question ${n + 1}" placeholder="Write the question"></div>${[0, 1, 2, 3].map(k => `<div><input type="radio" name="cr-${n}" value="${k}" ${q.a === k ? "checked" : ""} aria-label="Option ${k + 1} is correct"><div class="field"><input id="co-${n}-${k}" value="${esc(q.o[k] || "")}" aria-label="Option ${k + 1}" placeholder="Option ${k + 1}"></div></div>`).join("")}${qs.length > 1 ? `<button type="button" class="link-btn" data-cq-del="${n}">Remove question</button>` : ""}</fieldset>`;
    const M = SR.modal(`<h2>${name}</h2><p class="small muted" style="margin:0">Select the circle next to each correct answer.</p><form class="stack" novalidate><div id="cq" class="stack" style="gap:26px"></div><button type="button" class="btn ghost sm" id="cq-add" style="justify-self:start">${icon("plus")}Add question</button>${actions("Save quiz")}</form>`, (m) => {
      read(); let ok = true;
      qs.forEach((q, n) => { ok = need(m, "cq-" + n, filled, "Write the question.") && ok; q.o.forEach((x, k) => { ok = need(m, `co-${n}-${k}`, v => v && q.o.indexOf(v) === k, "Add a different option.") && ok; }); });
      if (!ok) return false; put({ qs }); SR.toast("Quiz saved");
    }, { wide: true }), box = M.el.querySelector("#cq");
    const read = () => qs.forEach((q, n) => { q.q = M.el.querySelector("#cq-" + n).value.trim(); q.o = [0, 1, 2, 3].map(k => M.el.querySelector(`#co-${n}-${k}`).value.trim()); q.a = +M.el.querySelector(`[name="cr-${n}"]:checked`).value; });
    const draw = () => { box.innerHTML = qs.map(card).join(""); };
    draw(); box.querySelector("input").focus();
    M.el.addEventListener("click", e => { const d = e.target.closest("[data-cq-del]"); if (d) { read(); qs.splice(+d.dataset.cqDel, 1); draw(); } if (e.target.closest("#cq-add")) { read(); qs.push(blank()); draw(); M.el.querySelector("#cq-" + (qs.length - 1)).focus(); } });
  }
  const ready = (c) => [
    ["A title and a short description", !!c.title.trim() && !!c.subtitle.trim()],
    ["At least one module, each with a lesson", c.modules.length > 0 && c.modules.every(m => m.lessons.length)],
    ["Every module and lesson has a name", c.modules.length > 0 && c.modules.every(m => m.title.trim() && m.lessons.every(l => l[0].trim()))],
    ["Every lesson has its video, text or questions", c.modules.length > 0 && c.modules.every(m => m.lessons.every(has))],
    ["Three things learners will be able to do", c.outcomes.filter(filled).length >= 3]
  ];
  function checks() {
    const h = $("#cb-ready"); if (!h) return; const r = ready(cur);
    h.innerHTML = r.map(([t, ok]) => `<li class="${ok ? "ok" : ""}">${icon(ok ? "checkc" : "info")}<span>${t}</span></li>`).join("");
    const p = $("#cb-pub"); if (p) p.disabled = !r.every(x => x[1]);
  }
  function vBuilder() {
    const c = loadCourse();
    if (!c) return `<div class="empty"><h3>Choose a course first</h3><p>Open Courses and pick the one you want to edit.</p><a class="btn sm" href="#courses">Go to courses</a></div>`;
    const n = c.modules.reduce((s, m) => s + m.lessons.length, 0), pal = { video: "play", notes: "notes", quiz: "quiz" };
    return `
    <div class="view-head"><div><a class="back" href="#courses">${icon("arrowl")}Courses</a><h1>${esc(c.title)}</h1><p><span class="pill ${c.draft ? "amber" : "green"}">${c.draft ? "Draft" : "Published"}</span> &nbsp;<span id="cb-saved">Changes save as you type</span></p></div>
      <div class="cb-acts">${c.draft ? `<button class="btn" id="cb-pub">Publish course</button>` : `<a class="btn ghost" href="course.html#${esc(c.id)}">${icon("eye")}View on website</a>`}</div></div>
    <div class="cb">
      <div class="cb-main">
        <div class="card-head" style="margin:0"><h2>Lessons</h2><span class="muted small">${c.modules.length} modules, ${n} lessons</span></div>
        ${c.modules.map((m, i) => `<section class="card cb-mod"><div class="cb-mh"><label class="cb-t"><span>Module ${i + 1}</span><input data-m="${i}" value="${esc(m.title)}" placeholder="Module name"></label>${tools("mod", i, null, i, c.modules.length, `module ${i + 1}`)}</div>
          <ol class="cb-ls">${m.lessons.map((l, j) => `<li><span class="ic">${icon(pal[l[1]] || "play")}</span><input class="nm" data-l="${i}.${j}.0" value="${esc(l[0])}" placeholder="Lesson name" aria-label="Lesson ${j + 1} name"><select data-l="${i}.${j}.1" aria-label="Lesson type">${opt([["video", "Video"], ["notes", "Notes"], ["quiz", "Quiz"]], l[1])}</select><input class="du" data-l="${i}.${j}.2" value="${esc(l[2])}" aria-label="${l[1] === "quiz" ? "Number of questions" : "Length"}" placeholder="${{ video: "10:00", notes: "5 min", quiz: "5 Q" }[l[1]]}">${has(l) ? `<button class="btn plain sm ct ok" data-ct="${i}.${j}">${icon("check")}${CT[l[1]]}</button>` : `<button class="btn ghost sm ct" data-ct="${i}.${j}">Add ${CT[l[1]].toLowerCase()}</button>`}${tools("les", i, j, j, m.lessons.length, `lesson ${j + 1}`)}</li>`).join("")}</ol>
          <div class="cb-add">${[["video", "Video"], ["notes", "Notes"], ["quiz", "Quiz"]].map(([k, t]) => `<button class="btn ghost sm" data-add="${i}.${k}">${icon("plus")}${t}</button>`).join("")}</div></section>`).join("")}
        <button class="cb-new" data-addmod>${icon("plus")}Add a module</button>
      </div>
      <aside class="cb-side">
        ${c.draft ? `<section class="card"><div class="card-head"><h2>Before you publish</h2></div><ul class="cb-ready" id="cb-ready"></ul></section>` : ""}
        <section class="card stack" id="cb-info"><div class="card-head" style="margin:0"><h2>Course details</h2></div>
          ${fld("i-title", "Title", `<input id="i-title" data-f="title" value="${esc(c.title)}">`)}
          ${fld("i-sub", "Short description", `<textarea id="i-sub" data-f="subtitle" style="min-height:76px">${esc(c.subtitle)}</textarea>`)}
          <div class="two">${fld("i-cat", "Category", `<select id="i-cat" data-f="cat">${opt(cats(), c.cat)}</select>`)}${fld("i-lvl", "Level", `<select id="i-lvl" data-f="level">${opt(["Beginner", "Intermediate", "Advanced", "All levels"], c.level)}</select>`)}</div>
          <div class="two">${fld("i-price", "Price (₹)", `<input id="i-price" type="number" min="0" data-f="price" value="${c.price}">`)}${fld("i-mrp", "List price (₹)", `<input id="i-mrp" type="number" min="0" data-f="mrp" value="${c.mrp || 0}">`)}</div>
          ${fld("i-tr", "Trainer", `<select id="i-tr" data-f="instructor">${trainerOpts(c.instructor)}</select>`)}
          <div class="field"><span class="lb" id="cv-l">Cover image</span><div class="covers" role="radiogroup" aria-labelledby="cv-l">${[...(COVERS.some(x => x[0] === c.img) ? [] : [[c.img, "Current"]]), ...COVERS].map(([f, l]) => `<label><input type="radio" name="cover" value="${esc(f)}" ${f === c.img ? "checked" : ""} aria-label="${l}"><img src="${esc(f)}" alt=""></label>`).join("")}</div></div>
          ${fld("i-out", "What learners will be able to do (one per line)", `<textarea id="i-out" data-f="outcomes">${esc(c.outcomes.join("\n"))}</textarea>`)}
          ${fld("i-req", "What they need before starting (one per line)", `<textarea id="i-req" data-f="requirements" style="min-height:70px">${esc(c.requirements.join("\n"))}</textarea>`)}
        </section>
      </aside>
    </div>`;
  }
  const tools = (k, i, j, at, len, name) => `<span class="cb-tl">${[["up", "chev", at === 0, "Move up"], ["down", "chev", at === len - 1, "Move down"], ["del", "x", false, "Remove"]].map(([a, ic, off, l]) => `<button class="${a}" data-tool="${k}.${a}.${i}${j === null ? "" : "." + j}" ${off ? "disabled" : ""} aria-label="${l} ${name}">${icon(ic)}</button>`).join("")}</span>`;
  const again = () => { store(); SR.panelRender(); };

  /* ---------- Batches ---------- */
  function newBatch() {
    const base = [...new Map(SR.trainings.map(t => [t.title, t])).values()], soon = new Date(Date.now() + 14 * 864e5).toLocaleDateString("en-CA");
    SR.modal(`<h2>New batch</h2><p class="small muted">The syllabus and inclusions come from the training you choose.</p><form class="stack" novalidate>
      ${fld("nb-t", "Training", `<select id="nb-t">${opt(base.map(t => [t.id, t.title]))}</select>`)}
      <div class="two">${fld("nb-n", "Batch name", `<input id="nb-n" placeholder="February Weekend Batch">`, 1)}${fld("nb-tr", "Trainer", `<select id="nb-tr">${trainerOpts(base[0].trainer)}</select>`)}</div>
      <div class="field"><span class="lb" id="nb-dl">Class days</span><div class="days" role="group" aria-labelledby="nb-dl">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => `<label><input type="checkbox" value="${d}" ${/Sat|Sun/.test(d) ? "checked" : ""}><span>${d}</span></label>`).join("")}</div><span class="err" id="nb-de" hidden>Choose at least one day.</span></div>
      <div class="three">${fld("nb-s", "Start date", `<input id="nb-s" type="date" value="${soon}">`)}${fld("nb-a", "From", `<input id="nb-a" type="time" value="10:00">`)}${fld("nb-b", "To", `<input id="nb-b" type="time" value="12:00">`)}</div>
      <div class="two">${fld("nb-q", "Seats", `<input id="nb-q" type="number" min="1" value="40">`)}${fld("nb-p", "Fee (₹)", `<input id="nb-p" type="number" min="0" value="${base[0].price}">`)}</div>${actions("Create batch")}</form>`, (m) => {
      const v = (i) => m.querySelector("#nb-" + i).value, days = [...m.querySelectorAll(".days :checked")].map(x => x.value), b = SR.training(v("t"));
      m.querySelector("#nb-de").hidden = !!days.length;
      const ok = [need(m, "nb-n", filled, "Name the batch."), need(m, "nb-s", filled, "Choose a start date."), need(m, "nb-b", x => x > v("a"), "End after the start time."), need(m, "nb-q", x => +x > 0, "Add at least one seat.")].every(Boolean);
      if (!ok || !days.length) return false;
      const { closed, next, assignment, rating, topics, ...rest } = b, dstr = days.length > 1 ? days.slice(0, -1).join(", ") + " & " + days[days.length - 1] : days[0];
      const first = new Date(v("s") + "T00:00"); while (!days.includes(first.toLocaleDateString("en-US", { weekday: "short" }))) first.setDate(first.getDate() + 1);   // first real class day
      const t = { ...rest, topics, id: slug(b.id.split("-")[0] + "-" + v("n")) + "-" + Date.now().toString(36).slice(-4), batch: v("n").trim(), trainer: v("tr"), start: first.toLocaleDateString("en-CA"), days: dstr, time: `${v("a")}–${v("b")}${b.mode === "online" ? " IST" : ""}`, seats: +v("q"), taken: 0, price: +v("p"), mrp: Math.max(b.mrp || 0, +v("p")) };
      const c = custom(); c.trainings.push(t); saveCustom(c); SR.trainings.push(t); SR.panelRender(); SR.toast("Batch created. It's open for enrolment.");
    }, { wide: true }).el.addEventListener("change", e => { if (e.target.id === "nb-t") { const b = SR.training(e.target.value); $("#nb-p").value = b.price; $("#nb-tr").value = b.trainer; $("#nb-q").value = b.seats; } });
  }

  /* ---------- Articles ---------- */
  let art = null;
  const parse = SR.parseText;
  const unparse = (b) => b.map(([t, v]) => t === "h" ? "## " + v : t === "quote" ? "> " + v : t === "ul" ? v.map(x => "- " + x).join("\n") : v).join("\n\n");
  const paper = (a) => `<span class="pill blue">${esc(a.cat)}</span><h2>${esc(a.title || "Your title")}</h2><p class="ex">${esc(a.excerpt || "The summary readers see first.")}</p><img src="${esc(a.img)}" alt="">${parse(a.text).map(([t, v]) => t === "h" ? `<h3>${esc(v)}</h3>` : t === "ul" ? `<ul>${v.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : t === "quote" ? `<blockquote>${esc(v)}</blockquote>` : `<p>${esc(v)}</p>`).join("") || `<p class="muted">Start writing and your article appears here.</p>`}`;
  function vArticle() {
    const id = SR.session.get("article"), p = custom().posts.find(x => x.slug === id);
    if (!art || art.slug !== (p ? p.slug : null)) art = p ? { ...p, text: unparse(p.body) } : { slug: null, title: "", excerpt: "", cat: cats()[0], author: "skillradius", img: COVERS[0][0], text: "", draft: true };
    const a = art;
    return `
    <div class="view-head"><div><a class="back" href="#content">${icon("arrowl")}Content</a><h1>${a.slug ? "Edit article" : "New article"}</h1></div><div class="cb-acts"><button class="btn ghost" data-art="draft">Save draft</button><button class="btn" data-art="publish">${a.draft ? "Publish" : "Update"}</button></div></div>
    <div class="ae"><section class="card stack" id="ae-f">
      ${fld("a-title", "Title", `<input id="a-title" data-a="title" value="${esc(a.title)}">`, 1)}
      ${fld("a-ex", "Summary", `<textarea id="a-ex" data-a="excerpt" style="min-height:64px">${esc(a.excerpt)}</textarea>`, 1)}
      <div class="three">${fld("a-cat", "Category", `<select id="a-cat" data-a="cat">${opt([...new Set([...cats(), ...SR.posts.map(x => x.cat)])], a.cat)}</select>`)}${fld("a-au", "Author", `<select id="a-au" data-a="author">${trainerOpts(a.author)}</select>`)}${fld("a-img", "Cover", `<select id="a-img" data-a="img">${opt(COVERS, a.img)}</select>`)}</div>
      <div class="field"><label for="a-text">Article <span class="req">*</span></label><div class="ae-tb"><button type="button" class="btn plain sm" data-ins="## ">Heading</button><button type="button" class="btn plain sm" data-ins="- ">List</button><button type="button" class="btn plain sm" data-ins="> ">Quote</button></div><textarea id="a-text" data-a="text" style="min-height:340px">${esc(a.text)}</textarea></div>
    </section><section class="card ae-p" aria-label="Preview"><div id="ae-p">${paper(a)}</div></section></div>`;
  }
  function saveArt(draft) {
    const box = $("#ae-f"), ok = [need(box, "a-title", filled, "Add a title."), draft || need(box, "a-ex", filled, "Add a summary."), draft || need(box, "a-text", v => v.length > 100, "Write at least a short paragraph.")].every(Boolean);
    if (!ok) return;
    const c = custom(), taken = (s) => SR.posts.some(x => x.slug === s) || c.posts.some(x => x.slug === s), { text, ...rest } = art;
    let s = art.slug; if (!s) { s = slug(art.title) || "article"; while (taken(s)) s += "-2"; }
    const post = { ...rest, slug: s, body: parse(text), draft, date: art.slug && !art.draft ? art.date : Date.now(), read: Math.max(1, Math.round(text.split(/\s+/).length / 200)) };
    c.posts = [...c.posts.filter(x => x.slug !== s), post]; saveCustom(c);
    const at = SR.posts.findIndex(x => x.slug === s); if (at >= 0) SR.posts.splice(at, 1); if (!draft) SR.posts.push(post);
    art = null; SR.session.del("article"); location.hash = "content"; SR.toast(draft ? "Draft saved" : "Article published on the blog");
  }
  function newEvent() {
    const d = new Date(Date.now() + 7 * 864e5).toLocaleDateString("en-CA");
    SR.modal(`<h2>New event</h2><form class="stack" novalidate>${fld("ne-t", "Title", `<input id="ne-t">`, 1)}
      <div class="two">${fld("ne-k", "Type", `<select id="ne-k">${opt(["Webinar", "Workshop", "AMA"])}</select>`)}${fld("ne-h", "Host", `<select id="ne-h">${trainerOpts("skillradius")}</select>`)}</div>
      <div class="three">${fld("ne-d", "Date", `<input id="ne-d" type="date" value="${d}">`)}${fld("ne-a", "Time", `<input id="ne-a" type="time" value="19:00">`)}${fld("ne-m", "Minutes", `<input id="ne-m" type="number" min="15" value="60">`)}</div>
      <div class="two">${fld("ne-s", "Seats", `<input id="ne-s" type="number" min="1" value="200">`)}${fld("ne-c", "Cover", `<select id="ne-c">${opt(COVERS)}</select>`)}</div>
      ${fld("ne-x", "What it's about", `<textarea id="ne-x" style="min-height:76px"></textarea>`, 1)}${fld("ne-p", "Topics (separate with commas)", `<input id="ne-p" placeholder="Roles and salaries, Live Q&amp;A">`, 1)}${actions("Create event")}</form>`, (m) => {
      const v = (i) => m.querySelector("#ne-" + i).value.trim();
      if (![need(m, "ne-t", filled, "Add a title."), need(m, "ne-d", x => new Date(x + "T" + v("a")) > Date.now(), "Choose a future date."), need(m, "ne-x", filled, "Describe the event."), need(m, "ne-p", filled, "Add at least one topic.")].every(Boolean)) return false;
      const e = { id: slug(v("t")) + "-" + Date.now().toString(36).slice(-4), title: v("t"), type: v("k"), date: new Date(v("d") + "T" + v("a")).getTime(), mins: +v("m") || 60, host: v("h"), seats: +v("s") || 100, registered: 0, img: v("c"), topics: v("p").split(",").map(x => x.trim()).filter(Boolean), desc: v("x") };
      const c = custom(); c.events.push(e); saveCustom(c); SR.events.push(e); SR.panelRender(); SR.toast("Event created. Registration is open.");
    }, { wide: true });
  }

  /* ---------- Trainers ---------- */
  function vTrainers(leads) {
    const apps = leads().filter(l => l.type === "trainer" && !/Won|Lost/.test(l.status));
    return `
    <div class="view-head"><div><h1>Trainers</h1><p>The people who teach your courses and live batches.</p></div><button class="btn" data-trainer="">${icon("plus")}Add trainer</button></div>
    ${apps.length ? `<section class="card" style="margin-bottom:20px"><div class="card-head"><h2>Applications to review</h2><a href="#leads">All leads</a></div>${SR.ptable([["Name", l => `<b style="font-weight:600">${esc(l.name)}</b><br><span class="tiny muted">${esc(l.email)}</span>`, { cls: "wide" }], ["Subject", l => esc(l.subject || "Not given")], ["Experience", l => l.years ? esc(l.years) + " years" : "Not given"], ["Applied", l => SR.fmtDate(l.date)], ["", l => `<button class="btn sm" data-trainer="" data-from="${esc(l.id)}">Add as trainer</button>`, { cls: "end" }]], apps)}</section>` : ""}
    <section class="card">${SR.ptable([
      ["Trainer", ([k, t]) => `<div style="display:flex;gap:12px;align-items:center"><span class="avatar-i" style="background:${t.color}">${SR.initials(t.name)}</span><span><b style="font-weight:600">${esc(t.name)}</b><br><span class="tiny muted">${esc(t.role)}</span></span></div>`, { cls: "wide" }],
      ["Courses", ([k]) => SR.courses.filter(c => c.instructor === k).length], ["Batches", ([k]) => SR.trainings.filter(t => t.trainer === k).length], ["Rating", ([, t]) => t.rating ? "★ " + t.rating : "New"],
      ["", ([k]) => `<button class="btn ghost sm" data-trainer="${k}">${icon("edit")}Edit</button> <a class="btn plain sm" href="instructor.html#${k}">View</a>`, { cls: "end" }]
    ], Object.entries(SR.instructors))}</section>`;
  }
  function editTrainer(k, from, leads) {
    const l = from ? leads().find(x => x.id === from) : null, t = k ? SR.instructors[k] : { name: l ? l.name : "", role: l && l.subject ? l.subject + " trainer" : "", city: "", years: "", expertise: [], bio: "" };
    SR.modal(`<h2>${k ? "Edit trainer" : "Add trainer"}</h2><form class="stack" novalidate>
      ${fld("tr-n", "Full name", `<input id="tr-n" value="${esc(t.name)}">`, 1)}${fld("tr-r", "Role", `<input id="tr-r" value="${esc(t.role)}" placeholder="Senior Engineer, ex-Company">`, 1)}
      <div class="two">${fld("tr-c", "City", `<input id="tr-c" value="${esc(t.city || "")}">`)}${fld("tr-y", "Years of experience", `<input id="tr-y" type="number" min="0" value="${t.years || ""}">`, 1)}</div>
      ${fld("tr-e", "Teaches (separate with commas)", `<input id="tr-e" value="${esc((t.expertise || []).join(", "))}">`)}${fld("tr-b", "Short bio", `<textarea id="tr-b">${esc(t.bio || "")}</textarea>`, 1)}${actions(k ? "Save" : "Add trainer")}</form>`, (m) => {
      const v = (i) => m.querySelector("#tr-" + i).value.trim();
      if (![need(m, "tr-n", filled, "Add a name."), need(m, "tr-r", filled, "Add a role."), need(m, "tr-y", x => x !== "" && +x >= 0, "Add years of experience."), need(m, "tr-b", filled, "Add a short bio.")].every(Boolean)) return false;
      let key = k; if (!key) { key = slug(v("n")); while (SR.instructors[key]) key += "-2"; }
      const COL = ["#3c59c8", "#7a4fe0", "#1b7f45", "#c2410c", "#1e3fbf"], patch = { name: v("n"), role: v("r"), city: v("c") || "India", years: +v("y"), expertise: v("e").split(",").map(x => x.trim()).filter(Boolean), bio: v("b"), slug: key, color: t.color || COL[Object.keys(SR.instructors).length % COL.length] };
      const c = custom(); c.trainers[key] = patch; saveCustom(c); SR.instructors[key] = { ...(SR.instructors[key] || {}), ...patch };
      if (l) { const s = SR.store.get("leadStatus", {}) || {}; s[l.id] = "Won"; SR.store.set("leadStatus", s); }
      SR.panelRender(); SR.toast(k ? "Trainer updated" : "Trainer added");
    });
  }

  /* ---------- Exam questions ---------- */
  let qc = "python";
  const banks = () => SR.store.get("qbank", {}) || {};
  const listFor = (c) => c.exam.bank ? SR.examBanks[c.exam.bank].map(b => ({ s: b.d, q: b.q, o: b.o, a: b.a })) : banks()[c.id] || (c.id === "python" ? SR.examQuestions : []);
  const saveBank = (c, list) => { const b = banks(); b[c.id] = list; SR.store.set("qbank", b); SR.panelRender(); };
  function vQuestions() {
    const c = SR.cert(qc), list = listFor(c), lock = !!c.exam.bank, short = c.exam.questions - list.length;
    return `
    <div class="view-head"><div><h1>Exam questions</h1><p>The questions learners get in each certification exam.</p></div>${lock ? "" : `<button class="btn" data-q="new">${icon("plus")}Add question</button>`}</div>
    <div class="qb"><nav class="card qb-l" aria-label="Certifications">${SR.certifications.map(x => { const n = listFor(x).length; return `<button data-qc="${x.id}" aria-pressed="${x.id === qc}"><b>${esc(x.title.replace(/^Certified (Advanced )?/, ""))}</b><span class="${n >= x.exam.questions ? "" : "low"}">${n} of ${x.exam.questions} needed</span></button>`; }).join("")}</nav>
      <div>${short > 0 ? `<div class="qb-warn">${icon("warn")}<div><b>${list.length ? `Add ${short} more question${short > 1 ? "s" : ""} before you sell this exam` : "This exam has no real questions yet"}</b><p>Until then, learners get simple filler questions made from the syllabus. That isn't a fair test of skill.</p></div></div>` : lock ? `<p class="small muted" style="margin:0 0 14px">Each attempt draws ${c.exam.questions} questions from this set of ${list.length}. These come from a file, so they can't be edited here.</p>` : `<p class="small muted" style="margin:0 0 14px">The exam uses the first ${c.exam.questions} questions in this list.</p>`}
        ${list.length ? `<ol class="qb-q">${list.map((q, i) => `<li class="card" data-row><div class="h"><span class="pill blue">${esc(q.s)}</span>${lock ? "" : `<span><button class="btn plain sm" data-q="${i}">Edit</button> <button class="btn plain sm" data-qdel="${i}" aria-label="Remove question ${i + 1}">Remove</button></span>`}</div><p>${i + 1}. ${esc(q.q)}</p>${q.code ? `<pre>${esc(q.code)}</pre>` : ""}<ul>${q.o.map((o, k) => { const ok = Array.isArray(q.a) ? q.a.includes(k) : q.a === k; return `<li class="${ok ? "ok" : ""}">${ok ? icon("check") : ""}${esc(o)}</li>`; }).join("")}</ul></li>`).join("")}</ol>` : `<div class="empty"><h3>Add the first question</h3><p>Each one needs four options and one correct answer.</p><button class="btn sm" data-q="new">${icon("plus")}Add question</button></div>`}</div></div>`;
  }
  function editQ(i) {
    const c = SR.cert(qc), list = listFor(c), q = i === "new" ? { s: c.modules[0], q: "", o: ["", "", "", ""], a: 0 } : list[+i], topics = [...new Set([...c.modules, q.s])];
    SR.modal(`<h2>${i === "new" ? "Add question" : "Edit question"}</h2><form class="stack" novalidate>${fld("q-s", "Topic", `<select id="q-s">${opt(topics, q.s)}</select>`)}${fld("q-q", "Question", `<textarea id="q-q" style="min-height:70px">${esc(q.q)}</textarea>`, 1)}${fld("q-c", "Code to show (optional)", `<textarea id="q-c" class="mono" style="min-height:56px">${esc(q.code || "")}</textarea>`)}
      <fieldset class="qo"><legend>Options. Select the correct one.</legend>${[0, 1, 2, 3].map(k => `<div><input type="radio" name="qa" value="${k}" ${q.a === k ? "checked" : ""} aria-label="Option ${k + 1} is correct"><div class="field"><input id="q-o${k}" value="${esc(q.o[k] || "")}" aria-label="Option ${k + 1}" placeholder="Option ${k + 1}"></div></div>`).join("")}</fieldset>${actions("Save question")}</form>`, (m) => {
      const o = [0, 1, 2, 3].map(k => m.querySelector("#q-o" + k).value.trim());
      if (![need(m, "q-q", filled, "Write the question."), ...o.map((x, k) => need(m, "q-o" + k, v => v && o.indexOf(v) === k, "Add a different option."))].every(Boolean)) return false;
      const code = m.querySelector("#q-c").value.trim(), nq = { s: m.querySelector("#q-s").value, q: m.querySelector("#q-q").value.trim(), o, a: +m.querySelector("[name=qa]:checked").value, ...(code ? { code } : {}) };
      saveBank(c, i === "new" ? [...list, nq] : list.map((x, k) => k === +i ? nq : x)); SR.toast("Question saved");
    }, { wide: true });
  }

  /* ---------- New certification ---------- */
  const ownCert = (id) => custom().certs.some(c => c.id === id), bankReady = (c) => listFor(c).length >= c.exam.questions;
  function vCert() {
    const id = SR.session.get("certedit"), c = SR.certifications.find(x => x.id === id && ownCert(x.id)) || { title: "Certified ", summary: "", level: "Foundation", cat: SR.certifications[0].cat, price: 4999, mrp: 0, months: 6, validity: 2, skills: [], modules: [], exam: { questions: 25, minutes: 60, pass: 60 }, img: "assets/img/cert-python.jpg" };
    const num = (i, l, v, min = 1, max = "") => fld("ce-" + i, l, `<input id="ce-${i}" type="number" min="${min}" ${max ? `max="${max}"` : ""} value="${v}">`);
    return `
    <div class="view-head"><div><a class="back" href="#certifications">${icon("arrowl")}Certifications</a><h1>${c.id ? esc(c.title) : "New certification"}</h1><p>It stays hidden until you publish it, and publishing needs a full set of exam questions.</p></div></div>
    <form class="st" id="ce-f" novalidate>
      <section class="card stack"><div class="card-head" style="margin:0"><h2>Basics</h2></div>${fld("ce-t", "Name", `<input id="ce-t" value="${esc(c.title)}">`, 1)}${fld("ce-s", "Short description", `<textarea id="ce-s" style="min-height:76px">${esc(c.summary)}</textarea>`, 1)}<div class="three">${fld("ce-c", "Category", `<select id="ce-c">${opt([...new Set(SR.certifications.map(x => x.cat))], c.cat)}</select>`)}${fld("ce-l", "Level", `<select id="ce-l">${opt([...new Set(["Foundation", ...SR.certifications.map(x => x.level), c.level])], c.level)}</select>`)}${fld("ce-i", "Cover", `<select id="ce-i">${opt([["assets/img/cert-python.jpg", "Python"], ["assets/img/cert-uiux.jpg", "Design"], ["assets/img/cert-data-ai.jpg", "Data"], ["assets/img/cert-cyber.jpg", "Security"], ["assets/img/cert-dm.jpg", "Marketing"], ["assets/img/cert-mern.jpg", "Web"]], c.img)}</select>`)}</div></section>
      <section class="card stack"><div class="card-head" style="margin:0"><h2>Price and access</h2></div><div class="two">${num("p", "Fee (₹)", c.price, 0)}${num("r", "List price (₹)", c.mrp, 0)}${num("m", "Study access (months)", c.months)}${num("v", "Certificate valid for (years)", c.validity)}</div></section>
      <section class="card stack"><div class="card-head" style="margin:0"><h2>Exam</h2></div><div class="three">${num("q", "Questions", c.exam.questions, 10, 100)}${num("n", "Minutes", c.exam.minutes, 10, 240)}${num("a", "Pass mark (%)", c.exam.pass, 40, 95)}</div></section>
      <section class="card stack"><div class="card-head" style="margin:0"><h2>What it covers</h2></div><div class="two">${fld("ce-k", "Skills, one per line", `<textarea id="ce-k" style="min-height:130px">${esc(c.skills.join("\n"))}</textarea>`, 1)}${fld("ce-d", "Study modules, one per line", `<textarea id="ce-d" style="min-height:130px">${esc(c.modules.join("\n"))}</textarea>`, 1)}</div></section>
      <div class="st-b"><button class="btn" type="submit">${c.id ? "Save changes" : "Save and add questions"}</button></div></form>`;
  }
  document.addEventListener("submit", e => {
    if (e.target.id !== "ce-f") return; e.preventDefault(); const f = e.target, v = (i) => f.querySelector("#ce-" + i).value.trim(), lines = (i) => v(i).split("\n").map(x => x.trim()).filter(Boolean), id0 = SR.session.get("certedit"), rng = (a, b, m) => [x => x !== "" && +x >= a && +x <= b, m];
    const ok = [need(f, "ce-t", x => x.replace(/^Certified\s*/, "").length > 2, "Name the certification."), need(f, "ce-s", x => x.length > 20, "Describe it in a sentence."), need(f, "ce-p", ...rng(0, 1e6, "Enter a fee.")), need(f, "ce-m", ...rng(1, 60, "Use 1 to 60 months.")), need(f, "ce-v", ...rng(1, 10, "Use 1 to 10 years.")), need(f, "ce-q", ...rng(10, 100, "Use 10 to 100 questions.")), need(f, "ce-n", ...rng(10, 240, "Use 10 to 240 minutes.")), need(f, "ce-a", ...rng(40, 95, "Use 40 to 95%.")), need(f, "ce-k", () => lines("k").length >= 3, "Add at least three skills."), need(f, "ce-d", () => lines("d").length >= 3, "Add at least three modules.")].every(Boolean);
    if (!ok) { SR.toast("Check the highlighted fields"); return; }
    const old = SR.certifications.find(x => x.id === id0 && ownCert(x.id)); let id = old ? old.id : slug(v("t").replace(/^Certified\s*/, "")); if (!old) while (SR.certifications.some(x => x.id === id)) id += "-2";
    const cert = { enrolled: 0, rating: 0, passRate: 0, published: false, code: `SR-${id.split("-").map(x => x[0]).join("").toUpperCase()}-${new Date().getFullYear()}-${String(SR.certifications.length + 1).padStart(3, "0")}`, created: SR.fmtDate(Date.now(), { month: "short", year: "numeric" }), ...(old || {}), id, title: v("t"), summary: v("s"), cat: v("c"), level: v("l"), img: v("i"), price: +v("p"), mrp: Math.max(+v("r") || 0, +v("p")), months: +v("m"), validity: +v("v"), skills: lines("k"), modules: lines("d"), exam: { questions: +v("q"), minutes: +v("n"), pass: +v("a") }, updated: SR.fmtDate(Date.now(), { month: "short", year: "numeric" }) };
    if (cert.published && !bankReady(cert)) cert.published = false;
    putCert(cert); qc = id; location.hash = old ? "certifications" : "questions"; SR.toast(old ? "Saved" : "Saved. Now add the exam questions.");
  });
  function putCert(cert) { const c = custom(); c.certs = [...c.certs.filter(x => x.id !== cert.id), cert]; saveCustom(c); const i = SR.certifications.findIndex(x => x.id === cert.id); i < 0 ? SR.certifications.push(cert) : SR.certifications[i] = cert; const o = SR.store.get("overrides", {}) || {}; if (o.certs && o.certs[cert.id]) { delete o.certs[cert.id]; SR.store.set("overrides", o); } }

  /* ---------- Emails ---------- */
  const MAILS = [["verify-email", "Verify email", "After sign-up"], ["reset-password", "Reset password", "When a learner asks for a code"], ["order-receipt", "Order receipt", "After payment succeeds"], ["payment-failed", "Payment failed", "When a bank declines a payment"], ["class-reminder", "Class reminder", "30 minutes before a live class"], ["assignment-graded", "Assignment graded", "When a trainer gives a score"], ["certificate-issued", "Certificate issued", "After passing an exam"], ["refund-approved", "Refund approved", "When you approve a refund"], ["support-reply", "Support reply", "When you answer a ticket"]];
  let mail = MAILS[0][0], small = false;
  const vEmails = () => `
    <div class="view-head"><div><h1>Emails</h1><p>What learners receive. Shown with sample details.</p></div><div class="seg" role="group" aria-label="Preview size"><button data-mw="0" aria-selected="${!small}">Desktop</button><button data-mw="1" aria-selected="${small}">Phone</button></div></div>
    <div class="qb"><nav class="card qb-l" aria-label="Emails">${MAILS.map(([f, t, d]) => `<button data-mail="${f}" aria-pressed="${f === mail}"><b>${t}</b><span>${d}</span></button>`).join("")}</nav><div class="card ml"><iframe title="Email preview" src="assets/emails/${mail}.html" style="width:${small ? "375px" : "100%"}"></iframe></div></div>`;

  /* ---------- Settings ---------- */
  function vSettings() {
    const s = SR.settings(), soc = SR.social || {}, end = SR.offer && SR.offer.ends ? new Date(SR.offer.ends) : null;
    return `
    <div class="view-head"><div><h1>Settings</h1><p>Details shown across the website.</p></div></div>
    <form class="st" id="st-f" novalidate>
      <section class="card stack"><div class="card-head" style="margin:0"><h2>Support contact</h2></div><p class="small muted" style="margin:0">Shown in the website footer.</p><div class="two">${fld("s-phone", "Phone", `<input id="s-phone" value="${esc(s.phone)}" inputmode="tel">`, 1)}${fld("s-email", "Email", `<input id="s-email" type="email" value="${esc(s.email)}">`, 1)}</div>${fld("s-hours", "Opening hours", `<input id="s-hours" value="${esc(s.hours)}">`)}</section>
      <section class="card stack"><div class="card-head" style="margin:0"><h2>Social links</h2></div>${[["linkedin", "LinkedIn"], ["instagram", "Instagram"], ["youtube", "YouTube"], ["x", "X"], ["facebook", "Facebook"]].map(([k, l]) => fld("s-" + k, l, `<input id="s-${k}" type="url" value="${esc(soc[k] || "")}" placeholder="https://">`)).join("")}</section>
      <section class="card stack"><div class="card-head" style="margin:0"><h2>Course offer</h2></div><p class="small muted" style="margin:0">Course pages count down to this date. Leave it empty to hide the countdown. Only use a date when the price really changes.</p>${fld("s-offer", "Offer ends on", `<input id="s-offer" type="date" value="${end ? end.toLocaleDateString("en-CA") : ""}">`)}</section>
      <section class="card stack"><div class="card-head" style="margin:0"><h2>Maintenance</h2></div><label class="sw"><span><b>Show the maintenance page</b><small>Visitors and learners can't use the site while this is on. Admins still can.</small></span><input type="checkbox" id="s-mt" ${s.maintenance ? "checked" : ""}></label><a class="small" href="maintenance.html" style="color:var(--primary);font-weight:600">See the maintenance page</a></section>
      <div class="st-b"><button class="btn" type="submit">Save settings</button></div>
    </form>`;
  }

  /* ---------- Events ---------- */
  document.addEventListener("input", e => {
    const t = e.target, d = t.dataset || {};
    if (cur && $(".cb")) {
      if (d.m !== undefined) { cur.modules[+d.m].title = t.value; store(); }
      else if (d.l) { const [i, j, k] = d.l.split(".").map(Number); if (k === 1) return; cur.modules[i].lessons[j][k] = t.value; store(); }
      else if (d.f && t.tagName !== "SELECT") { cur[d.f] = /price|mrp/.test(d.f) ? Math.max(0, +t.value || 0) : /outcomes|requirements/.test(d.f) ? t.value.split("\n").map(x => x.trim()).filter(Boolean) : t.value; if (d.f === "title") $(".view-head h1").textContent = t.value || "Untitled course"; store(); }
    }
    if (art && d.a) { art[d.a] = t.value; $("#ae-p").innerHTML = paper(art); }
  });
  document.addEventListener("change", e => {
    const t = e.target, d = t.dataset || {};
    if (cur && $(".cb")) {
      if (d.l && d.l.endsWith(".1")) { const [i, j] = d.l.split(".").map(Number), l = cur.modules[i].lessons[j]; l[1] = t.value; l[2] = { video: "10:00", notes: "5 min", quiz: "5 Q" }[t.value]; l.length = 3; again(); }
      else if (d.f && t.tagName === "SELECT") { cur[d.f] = t.value; store(); }
      else if (t.name === "cover") { cur.img = t.value; store(); }
    }
  });
  document.addEventListener("submit", e => {
    if (e.target.id !== "st-f") return; e.preventDefault(); const f = e.target, v = (i) => f.querySelector("#s-" + i).value.trim(), url = (x) => !x || /^https:\/\/\S+\.\S+/.test(x), KEYS = ["linkedin", "instagram", "youtube", "x", "facebook"];
    if (![need(f, "s-phone", x => x.replace(/\D/g, "").length >= 10, "Enter a full phone number."), need(f, "s-email", SR.validEmail, "Enter a valid email address."), ...KEYS.map(k => need(f, "s-" + k, url, "Enter a full link starting with https://"))].every(Boolean)) { SR.toast("Check the highlighted fields"); return; }
    const social = Object.fromEntries(KEYS.map(k => [k, v(k)])), offer = v("offer") ? v("offer") + "T23:59:59+05:30" : "";
    SR.store.set("siteSettings", { phone: v("phone"), email: v("email"), hours: v("hours"), social, offer, maintenance: f.querySelector("#s-mt").checked }); SR.social = social; SR.offer = { ends: offer }; SR.toast("Settings saved");
  });
  document.addEventListener("click", e => {
    const t = (s) => e.target.closest(s); let b;
    if ((b = t("[data-new-cert]"))) { b.dataset.newCert ? SR.session.set("certedit", b.dataset.newCert) : SR.session.del("certedit"); location.hash = "certedit"; }
    else if ((b = t("[data-pub-cert]"))) { const c = SR.cert(b.dataset.pubCert); if (bankReady(c)) { putCert({ ...c, published: true }); SR.panelRender(); SR.toast("Published. It's on the website."); } else { qc = c.id; location.hash = "questions"; SR.toast(`Add ${c.exam.questions - listFor(c).length} more questions first`); } }
    else if ((b = t("[data-build]"))) { cur = null; SR.session.set("builder", b.dataset.build); location.hash = "builder"; }
    else if ((b = t("[data-add]")) && cur) { const [i, k] = b.dataset.add.split("."); cur.modules[+i].lessons.push(["", k, { video: "10:00", notes: "5 min", quiz: "5 Q" }[k]]); again(); $(`[data-l="${i}.${cur.modules[+i].lessons.length - 1}.0"]`).focus(); }
    else if (t("[data-addmod]")) { cur.modules.push({ title: "", lessons: [] }); again(); $(`[data-m="${cur.modules.length - 1}"]`).focus(); }
    else if ((b = t("[data-ct]"))) { const [i, j] = b.dataset.ct.split(".").map(Number); editContent(i, j); }
    else if ((b = t("[data-tool]"))) {
      const [k, a, i, j] = b.dataset.tool.split("."), arr = k === "mod" ? cur.modules : cur.modules[+i].lessons, at = +(k === "mod" ? i : j);
      const run = () => { if (a === "del") arr.splice(at, 1); else { const to = a === "up" ? at - 1 : at + 1; [arr[at], arr[to]] = [arr[to], arr[at]]; } again(); };
      if (a === "del" && k === "mod" && arr[at].lessons.length) SR.modal(`<h2>Remove this module?</h2><p class="muted">Its ${arr[at].lessons.length} lesson${arr[at].lessons.length > 1 ? "s" : ""} will be removed too. You can't undo this.</p><form>${actions("Remove module")}</form>`, run); else run();
    }
    else if (t("#cb-pub")) { const id = cur.id; cur.live = true; cur.draft = false; store(); const d = drafts().find(x => x.id === id); if (!SR.courses.some(x => x.id === id)) SR.courses.push(d); SR.panelRender(); SR.toast("Published. The course is on the website."); }
    else if (t("[data-new-batch]")) newBatch();
    else if ((b = t("[data-new-article]"))) { art = null; b.dataset.newArticle ? SR.session.set("article", b.dataset.newArticle) : SR.session.del("article"); location.hash = "article"; }
    else if ((b = t("[data-art]"))) saveArt(b.dataset.art === "draft");
    else if ((b = t("[data-ins]"))) { const x = $("#a-text"), p = x.selectionStart, s = (p && x.value[p - 1] !== "\n" ? "\n\n" : "") + b.dataset.ins; x.setRangeText(s, p, p, "end"); x.focus(); x.dispatchEvent(new Event("input", { bubbles: true })); }
    else if (t("[data-new-event]")) newEvent();
    else if ((b = t("[data-trainer]"))) editTrainer(b.dataset.trainer, b.dataset.from, SR.adminLeads);
    else if ((b = t("[data-qc]"))) { qc = b.dataset.qc; SR.panelRender(); }
    else if ((b = t("[data-qdel]"))) { const c = SR.cert(qc); saveBank(c, listFor(c).filter((_, k) => k !== +b.dataset.qdel)); SR.toast("Question removed"); }
    else if ((b = t("[data-q]"))) editQ(b.dataset.q);
    else if ((b = t("[data-mail]"))) { mail = b.dataset.mail; SR.panelRender(); }
    else if ((b = t("[data-mw]"))) { small = b.dataset.mw === "1"; SR.panelRender(); }
  });

  return { isOwnCert: ownCert, bankReady, views: { certedit: vCert, builder: vBuilder, article: vArticle, trainers: () => vTrainers(SR.adminLeads), questions: vQuestions, emails: vEmails, settings: vSettings }, custom, after: checks, newId: (t) => { let s = slug(t) || "course"; while (SR.courses.some(c => c.id === s) || drafts().some(d => d.id === s)) s += "-2"; return s; }, noBank: () => SR.certifications.filter(c => listFor(c).length < c.exam.questions).length };
};
