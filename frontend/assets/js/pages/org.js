/* =====================================================================
   Organisation panel — org.html#people | invite
   For the coordinator of an organisation (a company or college) that trains its people on SkillRadius.
   They invite trainees from a list and see who has joined. They only ever see their own organisation:
   the API takes the organisation from their login, never from the page.
===================================================================== */
(function () {
  if (!SR.auth.require()) return;
  const { $, esc, icon } = SR, me = SR.auth.user(), T = SR.orgTools;
  // Live site: coordinators only. Demo mode shows a sample organisation to any signed-in visitor.
  if (SR.live && me.orgRole !== "coordinator") { location.replace(SR.homeFor(me)); return; }
  const src = T.source("own");
  let R = null, failed = "";
  const load = () => src.roster("logicveda").then(r => { R = r; failed = ""; }, e => { failed = e.message || "Couldn't load your organisation."; }).then(() => SR.panelRender && SR.panelRender());
  const batches = () => [...new Set([...R.members, ...R.invites].map(p => p.batch).filter(Boolean))];

  const waiting = () => failed ? `<div class="empty"><h3>Couldn't load your organisation</h3><p>${esc(failed)}</p><button class="btn" data-og-retry>Try again</button></div>` : `<div class="empty"><p>Loading…</p></div>`;
  function vPeople() {
    if (!R) return waiting();
    const b = batches();
    return `
    <div class="view-head"><div><h1>${esc(R.org.name)}</h1><p>People from your organisation who train on SkillRadius.${SR.live ? "" : " <b>Sample data: this is a preview.</b>"}</p></div><a class="btn" href="#invite">${icon("plus")}Invite people</a></div>
    <section class="kpis" style="margin-bottom:20px">
      ${SR.pkpi("users", "var(--primary-soft)", "var(--primary)", R.members.filter(m => m.role !== "coordinator").length, "Trainees joined", "")}
      ${SR.pkpi("mail", "var(--warn-soft)", "var(--warn-ink)", R.invites.length, "Waiting to accept", "")}
      ${SR.pkpi("training", "var(--training-soft)", "var(--training)", b.length, b.length === 1 ? "Batch" : "Batches", "")}
      ${SR.pkpi("shield", "var(--success-soft)", "var(--success-ink)", R.members.filter(m => m.role === "coordinator").length, "Coordinators", "")}
    </section>
    ${T.rosterHtml(R)}`;
  }
  function vInvite() {
    if (!R) return waiting();
    return `
    <div class="view-head"><div><h1>Invite people</h1><p>Add trainees to ${esc(R.org.name)}. Only people you invite can join your organisation.</p></div></div>
    ${T.inviteCard({ orgName: R.org.name })}
    <section class="card" style="margin-top:20px"><div class="card-head"><h2>What happens next</h2></div>
      <ol class="og-steps"><li>Each person gets an email from SkillRadius with a personal link.</li><li>They open it, set a password, and they're in. No separate sign-up or email code.</li><li>They appear under People with the batch you gave them.</li></ol>
      <p class="muted small" style="margin:12px 0 0">Coordinators are added by SkillRadius. Write to <a href="mailto:support@skillradius.in">support@skillradius.in</a> to add one.</p>
    </section>`;
  }

  SR.panel({
    roleLabel: "Coordinator", badge: "Organisation panel", badgeText: "Invite your trainees and see who has joined.",
    nav: () => [{ section: "Your organisation" }, { id: "people", label: "People", icon: "users", count: R ? R.invites.length : 0 }, { id: "invite", label: "Invite people", icon: "mail", short: "Invite" }],
    views: { people: vPeople, invite: vInvite }
  });
  T.wire(document, src, { orgId: () => "logicveda", refresh: load });
  document.addEventListener("click", e => { if (e.target.closest("[data-og-retry]")) { failed = ""; SR.panelRender(); load(); } });
  load();
})();
