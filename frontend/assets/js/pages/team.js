/* =====================================================================
   Team dashboard — team.html#overview | people | person | programs | reports | billing
   For managers on a SkillRadius for Business plan (role "business").
   Starts with a sample team and saves changes with SR.store.
   → Swap load/save for GET and PATCH /api/team when the backend exists.
===================================================================== */
(function () {
  if (!SR.auth.require("business")) return;
  const { $, esc, icon, pct } = SR, DAY = 864e5, NOW = Date.now(), me = SR.auth.user();
  const DEPTS = ["Engineering", "Data", "Design", "Marketing"];
  const item = (r) => r.type === "cert" ? SR.cert(r.ref) : SR.course(r.ref);
  const day = (d) => SR.fmtDate(d, { day: "numeric", month: "short" });
  const iso = (d) => new Date(d).toLocaleDateString("en-CA");

  function seed() {
    const programs = [["p1", "course", "react", 21, [0, 1, 4, 5, 8, 9]], ["p2", "cert", "python", 40, [1, 2, 5, 6, 9, 10]], ["p3", "course", "ai-automation", -4, [2, 3, 6, 7, 10, 11]], ["p4", "cert", "uiux", 55, [3, 7, 11]]]
      .map(([id, type, ref, due, who]) => ({ id, type, ref, due: iso(NOW + due * DAY), who: who.map(i => "u" + i) }));
    const people = SR.sampleLearners.slice(0, 12).map((l, i) => ({ id: "u" + i, name: l.name, email: l.email.replace("example.com", "finlabs.example"), dept: DEPTS[i % 4], status: "Active", last: NOW - [0, 1, 2, 16, 0, 3, 1, 19, 4, 0, 6, 2][i] * DAY, att: [94, 88, 91, 58, 97, 82, 90, 64, 79, 100, 85, 92][i], prog: Object.fromEntries(programs.filter(p => p.who.includes("u" + i)).map((p, k) => [p.id, [100, 62, 84, 18, 100, 45, 71, 22, 55, 100, 38, 90][(i + k * 5) % 12]])) }));
    return { company: "FinLabs", plan: "Team", seats: 20, price: 1999, renews: iso(NOW + 212 * DAY), monthly: true, people: [...people, { id: "u12", name: "", email: "tanvi.rao@finlabs.example", dept: "Data", status: "Invited", last: null, att: null, prog: {} }], programs };
  }
  let T = SR.store.get("team", null) || seed();
  const save = (msg) => { SR.store.set("team", T); SR.panelRender(); if (msg) SR.toast(msg); };
  const person = (id) => T.people.find(p => p.id === id), active = () => T.people.filter(p => p.status === "Active");
  const mine = (p) => T.programs.filter(x => x.who.includes(p.id));
  const avg = (a) => a.length ? Math.round(a.reduce((s, x) => s + x, 0) / a.length) : 0;
  const progOf = (p) => avg(mine(p).map(x => p.prog[x.id] || 0));
  const late = (x, p) => new Date(x.due) < NOW && (p.prog[x.id] || 0) < 100;
  const attention = () => active().map(p => { const l = mine(p).find(x => late(x, p)), idle = Math.floor((NOW - p.last) / DAY); return l ? [p, `${item(l).title} is overdue`] : idle >= 14 ? [p, `No activity for ${idle} days`] : p.att != null && p.att < 70 ? [p, `${p.att}% live class attendance`] : null; }).filter(Boolean);
  const bar = (v) => `<span class="tm-b"><span class="bar blue"><span style="width:${v}%"></span></span><b>${v}%</b></span>`;
  const who = (p) => `<div style="display:flex;gap:12px;align-items:center"><span class="avatar-i" style="background:#3c59c8">${p.name ? SR.initials(p.name) : icon("mail", 'width="17" height="17"')}</span><span>${p.name ? `<button class="tm-n" data-person="${p.id}">${esc(p.name)}</button><br><span class="tiny muted">${esc(p.email)}</span>` : `<b style="font-weight:600">${esc(p.email)}</b><br><span class="tiny muted">Hasn't joined yet</span>`}</span></div>`;
  const kind = (x) => x.type === "cert" ? "Certification" : "Course";

  function vOverview() {
    const a = active(), all = a.flatMap(p => mine(p).map(x => p.prog[x.id] || 0)), certs = a.reduce((s, p) => s + mine(p).filter(x => x.type === "cert" && p.prog[x.id] === 100).length, 0), at = attention();
    return `
    <div class="view-head"><div><h1>${esc(T.company)}</h1><p>How your team is learning.</p></div><button class="btn" data-invite>${icon("plus")}Invite people</button></div>
    <section class="kpis" style="margin-bottom:20px">
      ${SR.pkpi("users", "var(--primary-soft)", "var(--primary)", `${T.people.length} of ${T.seats}`, "Seats used", "", "#people")}
      ${SR.pkpi("trend", "var(--success-soft)", "var(--success-ink)", avg(all) + "%", "Average progress", "", "#programs")}
      ${SR.pkpi("calcheck", "var(--training-soft)", "var(--training)", avg(a.filter(p => p.att != null).map(p => p.att)) + "%", "Live class attendance", "", "#reports")}
      ${SR.pkpi("cert", "var(--warn-soft)", "var(--warn-ink)", certs, "Certifications passed", "", "#reports")}
    </section>
    <div class="grid12">
      <section class="card s7 full-md"><div class="card-head"><h2>Progress by program</h2><a href="#programs">All programs</a></div>${T.programs.map(x => { const w = a.filter(p => x.who.includes(p.id)); return `<div class="tm-p"><span><b>${esc(item(x).title)}</b><small>${w.length} people, due ${day(x.due)}</small></span>${bar(avg(w.map(p => p.prog[x.id] || 0)))}</div>`; }).join("") || `<p class="muted">Assign a program to see progress here.</p>`}</section>
      <section class="card s5 full-md"><div class="card-head"><h2>Needs a nudge</h2></div>${at.length ? at.slice(0, 6).map(([p, why]) => `<div class="tm-p"><span><button class="tm-n" data-person="${p.id}">${esc(p.name)}</button><small>${esc(why)}</small></span><button class="btn ghost sm" data-nudge="${p.id}" ${p.nudged && NOW - p.nudged < DAY ? "disabled" : ""}>${p.nudged && NOW - p.nudged < DAY ? "Sent" : "Remind"}</button></div>`).join("") : `<p class="muted">Everyone is on track.</p>`}</section>
    </div>`;
  }
  let dept = "All";
  function vPeople() {
    const rows = T.people.filter(p => dept === "All" || p.dept === dept);
    return `
    <div class="view-head"><div><h1>People</h1><p>${T.people.length} of ${T.seats} seats used.</p></div><button class="btn" data-invite>${icon("plus")}Invite people</button></div>
    <div class="seg tm-seg" role="group" aria-label="Department">${["All", ...DEPTS].map(d => `<button data-dept="${d}" aria-selected="${d === dept}">${d}</button>`).join("")}</div>
    <section class="card">${SR.ptable([["Person", who, { cls: "wide" }], ["Department", p => esc(p.dept)], ["Progress", p => p.status === "Active" ? (mine(p).length ? bar(progOf(p)) : "Nothing assigned") : `<span class="pill amber">Invited</span>`], ["Last active", p => p.last ? SR.fmtDate(p.last) : "Not yet"],
      ["", p => p.status === "Active" ? `<button class="btn ghost sm" data-person="${p.id}">Open</button>` : `<button class="btn ghost sm" data-resend="${p.id}">Send again</button> <button class="btn plain sm" data-remove="${p.id}">Cancel</button>`, { cls: "end" }]], rows, "Nobody in this department yet.")}</section>`;
  }
  function vPerson() {
    const p = person(SR.session.get("person")); if (!p || p.status !== "Active") return `<div class="empty"><h3>Choose someone first</h3><p>Open People and pick a name.</p><a class="btn sm" href="#people">Go to people</a></div>`;
    const xs = mine(p);
    return `
    <div class="view-head"><div><a class="back" href="#people">${icon("arrowl")}People</a><h1>${esc(p.name)}</h1><p>${esc(p.dept)}, ${esc(p.email)}</p></div><div class="cb-acts"><button class="btn ghost" data-nudge="${p.id}">Send reminder</button><button class="btn" data-assign="${p.id}">${icon("plus")}Assign program</button></div></div>
    <section class="kpis tm-k3" style="margin-bottom:20px">${SR.pkpi("trend", "var(--success-soft)", "var(--success-ink)", progOf(p) + "%", "Average progress")}${SR.pkpi("calcheck", "var(--training-soft)", "var(--training)", p.att == null ? "None yet" : p.att + "%", "Live class attendance")}${SR.pkpi("clock", "var(--primary-soft)", "var(--primary)", day(p.last), "Last active")}</section>
    <section class="card"><div class="card-head"><h2>Programs</h2></div>${SR.ptable([["Program", x => `<b style="font-weight:600">${esc(item(x).title)}</b><br><span class="tiny muted">${kind(x)}</span>`, { cls: "wide" }], ["Progress", x => bar(p.prog[x.id] || 0)], ["Due", x => SR.fmtDate(x.due)], ["Status", x => (p.prog[x.id] || 0) === 100 ? `<span class="pill green">${x.type === "cert" ? "Certified" : "Completed"}</span>` : late(x, p) ? `<span class="pill red">Overdue</span>` : `<span class="pill blue">In progress</span>`], ["", x => `<button class="btn plain sm" data-unassign="${x.id}/${p.id}">Remove</button>`, { cls: "end" }]], xs, "No programs assigned yet.")}</section>
    <section class="card tm-out"><div><h2>Free up this seat</h2><p class="muted">${esc(p.name.split(" ")[0])} loses access through your team. Certificates already earned stay theirs.</p></div><button class="btn plain" data-remove="${p.id}">Remove from team</button></section>`;
  }
  function vPrograms() {
    return `
    <div class="view-head"><div><h1>Programs</h1><p>What your team is learning, and by when.</p></div><button class="btn" data-assign="">${icon("plus")}Assign program</button></div>
    ${T.programs.length ? `<div class="tm-g">${T.programs.map(x => { const w = active().filter(p => x.who.includes(p.id)), done = w.filter(p => p.prog[x.id] === 100).length, l = w.filter(p => late(x, p)).length, it = item(x); return `<article class="card" data-row><img src="${it.img}" alt=""><div><span class="pill blue">${kind(x)}</span>${l ? ` <span class="pill red">${l} overdue</span>` : ""}<h2>${esc(it.title)}</h2>${bar(avg(w.map(p => p.prog[x.id] || 0)))}<p class="small muted">${done} of ${w.length} finished. Due ${SR.fmtDate(x.due)}.</p><div class="cb-acts"><button class="btn ghost sm" data-edit-prog="${x.id}">${icon("edit")}People and due date</button></div></div></article>`; }).join("")}</div>` : `<div class="empty"><h3>No programs yet</h3><p>Assign a course or certification and choose who should take it.</p><button class="btn sm" data-assign="">Assign program</button></div>`}`;
  }
  let span = "All programs";
  function vReports() {
    const a = active(), by = DEPTS.map(d => { const w = a.filter(p => p.dept === d); return [d, w.length, avg(w.map(progOf)), avg(w.filter(p => p.att != null).map(p => p.att))]; }).filter(r => r[1]);
    const certs = a.flatMap(p => mine(p).filter(x => x.type === "cert").map(x => [p, x]));
    return `
    <div class="view-head"><div><h1>Reports</h1><p>Up to date as of ${SR.fmtDate(NOW)}.</p></div><button class="btn" data-team-csv>${icon("download")}Download CSV</button></div>
    <div class="grid12"><section class="card s7 full-md"><div class="card-head"><h2>By department</h2></div>${SR.ptable([["Department", r => `<b style="font-weight:600">${r[0]}</b>`], ["People", r => r[1]], ["Progress", r => bar(r[2])], ["Attendance", r => r[3] + "%"]], by)}</section>
      <section class="card s5 full-md"><div class="card-head"><h2>Monthly report</h2></div><label class="sw"><span><b>Email it to me</b><small>Sent to ${esc(me.email)} on the 1st of each month.</small></span><input type="checkbox" id="tm-mon" ${T.monthly ? "checked" : ""}></label></section>
      <section class="card s12"><div class="card-head"><h2>Certifications</h2></div>${SR.ptable([["Person", ([p]) => `<button class="tm-n" data-person="${p.id}">${esc(p.name)}</button>`, { cls: "wide" }], ["Certification", ([, x]) => esc(item(x).title)], ["Status", ([p, x]) => p.prog[x.id] === 100 ? `<span class="pill green">Passed</span>` : `<span class="pill grey">Preparing, ${p.prog[x.id] || 0}%</span>`]], certs, "No certifications assigned yet.")}</section></div>`;
  }
  function vBilling() {
    const left = T.seats - T.people.length, year = T.seats * T.price * 12, inv = [["INV-B-2041", NOW - 153 * DAY, "Paid"]];
    return `
    <div class="view-head"><div><h1>Plan and billing</h1><p>${esc(T.plan)} plan, renews ${SR.fmtDate(T.renews)}.</p></div></div>
    <div class="grid12"><section class="card s6 full-md stack"><div class="card-head" style="margin:0"><h2>Seats</h2></div><p class="tm-big"><b>${T.people.length}</b> of ${T.seats} used</p><span class="bar blue"><span style="width:${pct(T.people.length, T.seats)}%"></span></span><p class="muted small">${left ? `${left} seat${left > 1 ? "s" : ""} free.` : "All seats are used."} You can move a seat to someone else at any time.</p><button class="btn" data-seats style="justify-self:start">Request more seats</button></section>
      <section class="card s6 full-md stack"><div class="card-head" style="margin:0"><h2>Yearly cost</h2></div><p class="tm-big"><b>${SR.money(year)}</b> plus 18% GST</p><p class="muted small">${T.seats} seats at ${SR.money(T.price)} per learner each month, billed once a year.</p><a class="btn ghost" href="business.html#plans" style="justify-self:start">Compare plans</a></section>
      <section class="card s12"><div class="card-head"><h2>Invoices</h2></div>${SR.ptable([["Invoice", r => `<b style="font-weight:600">${r[0]}</b>`], ["Date", r => SR.fmtDate(r[1])], ["Total with GST", () => SR.money(Math.round(year * 1.18))], ["Status", r => `<span class="pill green">${r[2]}</span>`]], inv)}</section></div>`;
  }

  const F = (id, l, h) => `<div class="field"><label for="${id}">${l}</label>${h}</div>`, act = (l) => `<div class="btn-row"><button class="btn plain" type="button" data-close>Cancel</button><button class="btn" type="submit">${l}</button></div>`;
  function invite() {
    const free = T.seats - T.people.length;
    if (!free) return seats("All your seats are used.");
    SR.modal(`<h2>Invite people</h2><p class="small muted">${free} seat${free > 1 ? "s" : ""} free.</p><form class="stack" novalidate>${F("iv-e", "Work emails, one per line", `<textarea id="iv-e" placeholder="name@company.com" style="min-height:110px"></textarea>`)}${F("iv-d", "Department", `<select id="iv-d">${DEPTS.map(d => `<option>${d}</option>`).join("")}</select>`)}${act("Send invites")}</form>`, (m) => {
      const el = m.querySelector("#iv-e"), es = [...new Set(el.value.split(/[\s,;]+/).map(x => x.trim().toLowerCase()).filter(Boolean))], bad = es.find(x => !SR.validEmail(x)), dup = es.find(x => T.people.some(p => p.email === x));
      const err = !es.length ? "Add at least one email." : bad ? `“${bad}” isn't a valid email.` : dup ? `${dup} is already on your team.` : es.length > free ? `You have ${free} free seat${free > 1 ? "s" : ""}. Remove ${es.length - free} or request more seats.` : "";
      SR.fieldError(el, err); if (err) return false;
      es.forEach((e, i) => T.people.push({ id: "n" + Date.now().toString(36) + i, name: "", email: e, dept: m.querySelector("#iv-d").value, status: "Invited", last: null, att: null, prog: {} }));
      save(`${es.length} invite${es.length > 1 ? "s" : ""} sent`);
    });
  }
  function assign(pre, edit) {
    const x = edit && T.programs.find(p => p.id === edit), opts = (l, t) => l.map(c => `<option value="${t}|${c.id}">${esc(c.title)}</option>`).join(""), on = x ? x.who : pre ? [pre] : [];
    SR.modal(`<h2>${x ? esc(item(x).title) : "Assign program"}</h2><form class="stack" novalidate>${x ? "" : F("as-p", "Program", `<select id="as-p"><optgroup label="Courses">${opts(SR.publicCourses(), "course")}</optgroup><optgroup label="Certifications">${opts(SR.publicCerts(), "cert")}</optgroup></select>`)}${F("as-d", "Finish by", `<input id="as-d" type="date" value="${x ? x.due : iso(NOW + 30 * DAY)}">`)}
      <fieldset class="tm-w"><legend>Who should take it?</legend><label class="all"><input type="checkbox" id="as-all">Everyone</label>${active().map(p => `<label><input type="checkbox" value="${p.id}" ${on.includes(p.id) ? "checked" : ""}><span>${esc(p.name)}<small>${p.dept}</small></span></label>`).join("")}</fieldset><span class="err" id="as-e" hidden>Choose at least one person.</span>${act(x ? "Save" : "Assign")}</form>`, (m) => {
      const w = [...m.querySelectorAll(".tm-w input[value]:checked")].map(i => i.value).filter(i => i !== "on"), d = m.querySelector("#as-d");
      m.querySelector("#as-e").hidden = !!w.length; const okD = d.value && (x || new Date(d.value) > NOW); SR.fieldError(d, okD ? "" : "Choose a future date."); if (!w.length || !okD) return false;
      if (x) { x.who = w; x.due = d.value; return save("Program updated"); }
      const [type, ref] = m.querySelector("#as-p").value.split("|"), ex = T.programs.find(p => p.type === type && p.ref === ref);
      if (ex) { ex.who = [...new Set([...ex.who, ...w])]; ex.due = d.value; } else T.programs.push({ id: "p" + Date.now().toString(36), type, ref, due: d.value, who: w });
      save("Program assigned");
    }, { wide: true }).el.querySelector("#as-all").addEventListener("change", e => document.querySelectorAll(".tm-w input[value]").forEach(i => i.checked = e.target.checked));
  }
  function seats(note) {
    SR.modal(`<h2>Request more seats</h2><p class="muted">${note ? note + " " : ""}We'll send a quote before anything is charged.</p><form class="stack" novalidate>${F("se-n", "Extra seats", `<input id="se-n" type="number" min="1" value="5">`)}${act("Send request")}</form>`, (m) => {
      const n = +m.querySelector("#se-n").value; if (!(n > 0)) { SR.fieldError(m.querySelector("#se-n"), "Enter how many seats you need."); return false; }
      const l = SR.store.get("leads", []) || []; l.push({ id: "L-" + Date.now().toString(36), type: "business", date: Date.now(), status: "New", name: `${me.firstName} ${me.lastName}`, email: me.email, company: T.company, size: `${n} more seats`, interest: "More seats" }); SR.store.set("leads", l); SR.toast("Request sent to our business team");
    });
  }
  document.addEventListener("change", e => { if (e.target.id === "tm-mon") { T.monthly = e.target.checked; save(T.monthly ? "Monthly report turned on" : "Monthly report turned off"); } });
  document.addEventListener("click", e => {
    const t = (s) => e.target.closest(s); let b;
    if (t("[data-invite]")) invite();
    else if (t("[data-seats]")) seats();
    else if ((b = t("[data-dept]"))) { dept = b.dataset.dept; SR.panelRender(); }
    else if ((b = t("[data-person]"))) { SR.session.set("person", b.dataset.person); location.hash = "person"; }
    else if ((b = t("[data-nudge]"))) { person(b.dataset.nudge).nudged = NOW; save("Reminder sent"); }
    else if ((b = t("[data-resend]"))) SR.toast("Invite sent again to " + person(b.dataset.resend).email);
    else if ((b = t("[data-assign]"))) assign(b.dataset.assign);
    else if ((b = t("[data-edit-prog]"))) assign("", b.dataset.editProg);
    else if ((b = t("[data-unassign]"))) { const [x, p] = b.dataset.unassign.split("/"), pr = T.programs.find(q => q.id === x); pr.who = pr.who.filter(i => i !== p); if (!pr.who.length) T.programs = T.programs.filter(q => q !== pr); save("Program removed"); }
    else if ((b = t("[data-remove]"))) { const p = person(b.dataset.remove); SR.modal(`<h2>${p.name ? "Remove " + esc(p.name) + "?" : "Cancel this invite?"}</h2><p class="muted">${p.name ? "They lose access to programs your team assigned. The seat becomes free." : esc(p.email) + " won't be able to join. The seat becomes free."}</p><form>${act(p.name ? "Remove" : "Cancel invite").replace(">Cancel<", ">Keep<")}</form>`, () => { T.people = T.people.filter(q => q !== p); T.programs.forEach(x => x.who = x.who.filter(i => i !== p.id)); T.programs = T.programs.filter(x => x.who.length); if (location.hash === "#person") location.hash = "people"; save("Seat freed"); }); }
    else if (t("[data-team-csv]")) {
      const cell = (v) => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; };
      const rows = [["Name", "Email", "Department", "Program", "Type", "Progress %", "Due", "Attendance %"], ...active().flatMap(p => (mine(p).length ? mine(p) : [null]).map(x => [p.name, p.email, p.dept, x ? item(x).title : "", x ? kind(x) : "", x ? p.prog[x.id] || 0 : "", x ? x.due : "", p.att == null ? "" : p.att]))];
      const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map(r => r.map(cell).join(",")).join("\n")], { type: "text/csv" })); a.download = `team-report-${iso(NOW)}.csv`; a.click(); SR.toast("Report downloaded");
    }
  });
  SR.panel({ roleLabel: "Team", badge: "Need a hand?", badgeText: "Write to business@skillradius.in",
    nav: () => [{ section: "Team" }, { id: "overview", label: "Overview", icon: "home", short: "Home" }, { id: "people", label: "People", icon: "users" }, { id: "programs", label: "Programs", icon: "book" }, { id: "reports", label: "Reports", icon: "trend" }, { section: "Account" }, { id: "billing", label: "Plan and billing", icon: "card" }],
    parent: { person: "people" }, titles: { person: "Person" },
    views: { overview: vOverview, people: vPeople, person: vPerson, programs: vPrograms, reports: vReports, billing: vBilling } });
})();
