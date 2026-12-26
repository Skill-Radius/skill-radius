/* =====================================================================
   Organisations — shared by the coordinator panel (org.html) and Admin > Organisations.
   An organisation is a company or college whose people train on SkillRadius.
   Live site: everything goes through the API, which keeps each organisation's people apart.
   Demo mode (no API): a small sample saved in the browser, so the screens can be previewed.
===================================================================== */
(function () {
  const { esc, icon } = SR, DAY = 864e5, NOW = Date.now();
  const day = (d) => SR.fmtDate(d, { day: "numeric", month: "short", year: "numeric" });

  // "Name, email, batch" on each line, as typed or pasted from a spreadsheet (commas or tabs). Batch is optional.
  function parsePeople(text) {
    return String(text || "").split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(line => {
      const parts = line.split(/\t|,/).map(s => s.trim()).filter(Boolean), at = parts.findIndex(p => /@/.test(p));
      if (at < 0) return { name: parts[0] || "", email: "", batch: parts.slice(1).join(", ") };
      const rest = parts.filter((_, i) => i !== at);
      return { name: rest[0] || "", email: parts[at], batch: rest.slice(1).join(", ") };
    }).filter(p => !/^name$/i.test(p.name) || p.email); // a pasted header row
  }

  const STATUS = {
    invited: ["Invitation sent", "green"], already_member: ["Already a member", "blue"], promoted: ["Made a coordinator", "green"],
    duplicate: ["Listed twice", "amber"], other_org: ["Belongs to another organisation", "red"], invalid: ["Not sent", "red"]
  };
  function resultsHtml(res, people) {
    const bad = res.results.filter(r => r.status !== "invited" && r.status !== "promoted");
    return `<div class="og-res" role="status">
      <b>${res.invited} invitation${res.invited === 1 ? "" : "s"} sent.</b>${bad.length ? ` ${bad.length} row${bad.length === 1 ? "" : "s"} need${bad.length === 1 ? "s" : ""} a look:` : ""}
      ${bad.length ? `<ul>${bad.map(r => `<li><span class="pill ${STATUS[r.status][1]}">${STATUS[r.status][0]}</span> Row ${r.row}: ${esc(r.email || (people[r.row - 1] || {}).name || "blank")}${r.message ? ` <span class="muted">(${esc(r.message)})</span>` : ""}</li>`).join("")}</ul>` : ""}
    </div>`;
  }
  const inviteCard = ({ roles = false, orgName = "" } = {}) => `
    <section class="card og-invite" id="og-invite">
      <div class="card-head"><h2>Invite people${orgName ? ` to ${esc(orgName)}` : ""}</h2></div>
      <p class="muted small" style="margin:0 0 12px">One person per line: <b>name, email, batch</b>. Batch is optional. You can paste straight from a spreadsheet. Each person gets an email with a link to set their password; the link works for 14 days.</p>
      <form id="og-form" novalidate>
        <textarea id="og-people" rows="5" spellcheck="false" placeholder="Ravi Kumar, ravi@example.com, Web Development · January&#10;Sana Shaikh, sana@example.com" aria-label="People to invite"></textarea>
        <div class="og-row">
          ${roles ? `<label class="og-role">Invite as <select id="og-role"><option value="member">Trainees</option><option value="coordinator">Coordinators</option></select></label>` : ""}
          <span class="muted small" id="og-count">Up to 200 at a time</span>
          <button class="btn" type="submit" id="og-send">${icon("mail")}Send invitations</button>
        </div>
        <div id="og-out"></div>
      </form>
    </section>`;

  const rosterHtml = (R, { cancel = true } = {}) => `
    <section class="card"><div class="card-head"><h2>Members <span class="count">${R.members.length}</span></h2></div>
      ${SR.ptable([
        ["Name", m => `<b style="font-weight:600">${esc(m.name)}</b><br><span class="tiny muted">${esc(m.email)}</span>`],
        ["Batch", m => m.batch ? esc(m.batch) : `<span class="muted">–</span>`],
        ["Role", m => `<span class="pill ${m.role === "coordinator" ? "violet" : "blue"}">${m.role === "coordinator" ? "Coordinator" : "Trainee"}</span>`],
        ["Joined", m => `<span class="small">${day(m.joined)}</span>`]
      ], R.members, "Nobody has joined yet. People appear here once they accept their invitation.")}</section>
    <section class="card" style="margin-top:20px"><div class="card-head"><h2>Waiting to accept <span class="count">${R.invites.length}</span></h2></div>
      ${SR.ptable([
        ["Name", v => `<b style="font-weight:600">${esc(v.name)}</b><br><span class="tiny muted">${esc(v.email)}</span>`],
        ["Batch", v => v.batch ? esc(v.batch) : `<span class="muted">–</span>`],
        ["Role", v => v.role === "coordinator" ? "Coordinator" : "Trainee"],
        ["Sent", v => `<span class="small">${day(v.sent)}</span><br><span class="tiny muted">link ends ${day(v.expires)}</span>`],
        ...(cancel ? [["", v => `<button class="btn ghost sm" data-og-resend="${esc(v.email)}" data-name="${esc(v.name)}" data-batch="${esc(v.batch)}" data-role="${v.role}">Send again</button> <button class="btn ghost sm" data-og-cancel="${v.id}">Cancel</button>`]] : [])
      ], R.invites, "No invitations are waiting.")}</section>`;

  /* ---------- Demo mode: a sample that lives in this browser ---------- */
  function demo() {
    let D = SR.store.get("orgsDemo", null);
    if (!D) {
      const mk = (name, slug, people, pending) => ({ id: slug, name, slug, created: NOW - 40 * DAY,
        members: people.map(([n, e, b, role], i) => ({ id: slug + i, name: n, email: e, batch: b, role: role || "member", joined: NOW - (30 - i * 3) * DAY })),
        invites: pending.map(([n, e, b], i) => ({ id: slug + "v" + i, name: n, email: e, batch: b, role: "member", sent: NOW - (i + 1) * DAY, expires: NOW + (13 - i) * DAY })) });
      D = [
        mk("LogicVeda Technologies", "logicveda", [["Meera Nair", "meera@logicveda.example", "", "coordinator"], ["Ravi Kumar", "ravi.k@example.com", "Web Development · January"], ["Sana Shaikh", "sana.s@example.com", "Web Development · January"], ["Imran Ali", "imran.a@example.com", "Data Science · January"], ["Divya Menon", "divya.m@example.com", "UI/UX · January"]], [["Kiran Rao", "kiran.r@example.com", "Java Full Stack · January"], ["Pooja Iyer", "pooja.i@example.com", "Data Science · January"]]),
        mk("Zidio Development", "zidio", [["Karan Shah", "karan@zidio.example", "", "coordinator"], ["Neha Verma", "neha.v@example.com", "MERN · February"], ["Arun Das", "arun.d@example.com", "MERN · February"]], [["Farah Khan", "farah.k@example.com", "MERN · February"]])
      ];
      SR.store.set("orgsDemo", D);
    }
    const save = () => SR.store.set("orgsDemo", D), find = (id) => D.find(o => o.id === id) || D[0];
    return {
      list: async () => D.map(o => ({ id: o.id, name: o.name, slug: o.slug, created: o.created, connect: !!o.connect, connectSince: o.connectSince || null, members: o.members.length, coordinators: o.members.filter(m => m.role === "coordinator").length, pending: o.invites.length })),
      create: async (name) => { if (D.some(o => o.name.toLowerCase() === name.toLowerCase())) throw { message: "An organisation with this name already exists." }; const o = { id: "o" + Date.now(), name, slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), created: Date.now(), members: [], invites: [] }; D.push(o); save(); return o; },
      roster: async (id) => { const o = find(id); return { org: { id: o.id, name: o.name, slug: o.slug }, members: o.members, invites: o.invites }; },
      invite: async (id, people, role = "member") => {
        const o = find(id), seen = new Set(), results = people.map((p, i) => {
          const row = i + 1, email = String(p.email || "").toLowerCase();
          if (!p.name) return { row, email, status: "invalid", message: "Enter a name." };
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(email)) return { row, email, status: "invalid", message: "Enter a valid email address." };
          if (seen.has(email)) return { row, email, status: "duplicate" }; seen.add(email);
          if (D.some(x => x !== o && x.members.some(m => m.email === email))) return { row, email, status: "other_org" };
          if (o.members.some(m => m.email === email)) return { row, email, status: "already_member" };
          o.invites = o.invites.filter(v => v.email !== email); o.invites.unshift({ id: "v" + Date.now() + i, name: p.name, email, batch: p.batch || "", role, sent: Date.now(), expires: Date.now() + 14 * DAY });
          return { row, email, status: "invited" };
        });
        save(); return { results, invited: results.filter(r => r.status === "invited").length };
      },
      cancel: async (id, inviteId) => { const o = find(id); o.invites = o.invites.filter(v => v.id !== inviteId); save(); },
      connectKey: async (id) => { const o = find(id); o.connect = true; o.connectSince = Date.now(); save(); return { key: "sample-key-" + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12), link: `https://skillradius.in/connect.html#o=${o.slug}&t=` }; },
      connectOff: async (id) => { const o = find(id); o.connect = false; o.connectSince = null; save(); }
    };
  }
  /* ---------- Live site ---------- */
  // scope "own": the signed-in coordinator's organisation. scope "admin": any organisation, for SkillRadius staff.
  const live = (scope) => scope === "admin" ? {
    list: () => SR.api("GET", "/admin/orgs").then(r => r.orgs),
    create: (name) => SR.api("POST", "/admin/orgs", { name }).then(r => r.org),
    roster: (id) => SR.api("GET", `/admin/orgs/${encodeURIComponent(id)}/members`),
    invite: (id, people, role) => SR.api("POST", `/admin/orgs/${encodeURIComponent(id)}/invites`, { people, role }),
    cancel: null, // staff view; cancelling is the coordinator's job
    connectKey: (id) => SR.api("POST", `/admin/orgs/${encodeURIComponent(id)}/connect-key`, {}),
    connectOff: (id) => SR.api("POST", `/admin/orgs/${encodeURIComponent(id)}/connect-key/off`, {})
  } : {
    roster: () => SR.api("GET", "/org/members"),
    invite: (_id, people) => SR.api("POST", "/org/invites", { people }),
    cancel: (_id, inviteId) => SR.api("POST", `/org/invites/${encodeURIComponent(inviteId)}/cancel`)
  };

  // Wires an invite card + roster inside `root`. `orgId` may be a function, for the admin screen where it changes.
  function wire(root, source, { orgId = () => null, refresh }) {
    root.addEventListener("input", e => {
      if (e.target.id !== "og-people") return;
      const n = parsePeople(e.target.value).length;
      root.querySelector("#og-count").textContent = n ? `${n} ${n === 1 ? "person" : "people"}${n > 200 ? " · too many, send 200 at a time" : ""}` : "Up to 200 at a time";
    });
    root.addEventListener("submit", async e => {
      if (e.target.id !== "og-form") return; e.preventDefault();
      const box = root.querySelector("#og-people"), out = root.querySelector("#og-out"), btn = root.querySelector("#og-send"), people = parsePeople(box.value);
      if (!people.length) { out.innerHTML = `<p class="og-err">Add at least one person.</p>`; box.focus(); return; }
      if (people.length > 200) { out.innerHTML = `<p class="og-err">Send at most 200 people at a time.</p>`; return; }
      btn.disabled = true; out.innerHTML = "";
      try {
        const role = (root.querySelector("#og-role") || {}).value || "member", res = await source.invite(orgId(), people, role), html = resultsHtml(res, people);
        // Keep the rows that failed in the box, so they can be fixed and sent again
        const keep = res.results.filter(r => r.status === "invalid").map(r => people[r.row - 1]).map(p => [p.name, p.email, p.batch].filter(Boolean).join(", ")).join("\n");
        await refresh();
        const o2 = root.querySelector("#og-out"), b2 = root.querySelector("#og-people"); if (o2) o2.innerHTML = html; if (b2) b2.value = keep;
      } catch (err) { out.innerHTML = `<p class="og-err">${esc(err.message || "Couldn't send the invitations. Please try again.")}</p>`; }
      finally { const b = root.querySelector("#og-send"); if (b) b.disabled = false; }
    });
    root.addEventListener("click", async e => {
      const c = e.target.closest("[data-og-cancel]"), s = e.target.closest("[data-og-resend]");
      if (c && source.cancel) { c.disabled = true; try { await source.cancel(orgId(), c.dataset.ogCancel); SR.toast("Invitation cancelled"); await refresh(); } catch (err) { SR.toast(err.message || "Couldn't cancel"); c.disabled = false; } }
      if (s) { s.disabled = true; try { await source.invite(orgId(), [{ name: s.dataset.name, email: s.dataset.ogResend, batch: s.dataset.batch }], s.dataset.role); SR.toast("Invitation sent again"); await refresh(); } catch (err) { SR.toast(err.message || "Couldn't send"); s.disabled = false; } }
    });
  }

  SR.orgTools = { parsePeople, inviteCard, rosterHtml, resultsHtml, wire, source: (scope) => SR.live ? live(scope) : demo(), day };
})();
