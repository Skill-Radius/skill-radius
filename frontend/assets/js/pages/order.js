/* Order details — order.html#<order-id>
   Shows what was paid, and follows a refund from request to money back. */
(function () {
  if (!SR.auth.require()) return;
  const { $, esc, icon, inr } = SR;
  const T = { course: ["Course", SR.course, id => "learn.html#" + id, "Continue learning"], training: ["Training", SR.training, () => "dashboard.html#trainings", "Open batch"], cert: ["Certification", SR.cert, id => "certification.html#" + id, "Open certification"], path: ["Learning path", id => (SR.paths || []).find(p => p.id === id), id => "path.html#" + id, "Open path"] };
  const at = (d) => new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
  function render() {
    const o = SR.orders().find(x => x.id === SR.hashId());
    if (!o) { $("#main").innerHTML = `<div class="wrap narrow"><div class="empty">${icon("file")}<h3>We couldn't find this order</h3><p>Check the link, or open it from your orders.</p><a class="btn" href="dashboard.html#orders">See my orders</a></div></div>`; return; }
    document.title = o.id + " · SkillRadius";
    const [label, get, href, go] = T[o.type], it = get(o.ref) || {}, tk = SR.tickets().filter(x => x.order === o.id).sort((a, b) => b.created - a.created)[0], g = SR.gstSplit(o.total, o.state);
    const asked = /Refund/.test(o.status), done = o.status === "Refunded", when = tk ? tk.created : null, step = (c, ic, t, d) => `<li class="${c}"><span>${icon(ic)}</span><div><b>${t}</b><small>${d}</small></div></li>`;
    const line = asked ? [step("ok", "check", "Refund requested", when ? at(when) : "We have your request."), step(done ? "ok" : "now", done ? "check" : "clock", done ? "Refund approved" : "Under review", done ? (o.refundedAt ? at(o.refundedAt) : "Approved by our team.") : "We reply within 2 working days."), step(done ? "now" : "todo", "card", "Money back", done ? `${inr(o.total)} reaches your ${esc(o.method)} in 7 to 10 business days.` : `To your ${esc(o.method)}, 7 to 10 business days after approval.`)]
      : [step("ok", "check", o.total ? "Payment received" : "Order placed", at(o.date)), step("ok", "check", "Enrolled", `You have access to this ${label.toLowerCase()}.`), ...(o.refundDeclined ? [step("no", "x", "Refund declined", esc(o.refundDeclined))] : [])];
    $("#main").innerHTML = `<div class="wrap od">
      <div><ol class="crumbs"><li><a href="dashboard.html">My Learning</a></li><li><a href="dashboard.html#orders">Orders</a></li><li>${esc(o.id)}</li></ol>
      <div class="od-h"><div><h1>${asked ? done ? "Your refund is approved" : "Your refund is under review" : "Order details"}</h1><p>${esc(o.id)}, placed ${SR.fmtDate(o.date)}</p></div><div class="btn-row">${o.total ? `<a class="btn ghost" href="invoice.html#${esc(o.id)}">${icon("file")}GST invoice</a>` : ""}</div></div></div>
      <div class="od-g"><div>
        <section class="card"><div class="od-i"><img src="${esc(it.img || "assets/img/courses/full-stack.webp")}" alt=""><div><span class="pill blue">${label}</span><h3>${esc(o.title)}</h3>${done ? "" : `<a class="btn sm" href="${href(o.ref)}">${go}</a>`}</div></div></section>
        <section class="card"><h2>${asked ? "Refund status" : "Order status"}</h2><ol class="od-t">${line.join("")}</ol></section></div>
        <div><section class="card"><h2>Payment</h2><dl class="od-s"><div><dt>Price</dt><dd>${inr(o.total + (o.discount || 0))}</dd></div>${o.discount ? `<div><dt>Discount${o.coupon ? ` (${esc(o.coupon)})` : ""}</dt><dd>−${inr(o.discount)}</dd></div>` : ""}<div><dt>GST included</dt><dd>${inr(Math.round(o.total - (g.base || o.total / 1.18)))}</dd></div><div><dt>Paid with</dt><dd>${esc(o.method || "Free")}</dd></div><div class="tot"><dt>${done ? "Refunded" : "Total paid"}</dt><dd>${inr(o.total)}</dd></div></dl></section>
        <section class="card"><h2 style="margin-bottom:8px">Need help?</h2><p class="muted small" style="margin-bottom:16px">${o.status === "Refund requested" ? "Changed your mind? You can cancel the request and keep your access." : "Questions about this order? Our support team can see its details."}</p>${o.status === "Refund requested" ? `<button class="btn plain" id="keep">Cancel refund request</button>` : `<a class="btn plain" href="support.html">Contact support</a>`}</section></div></div></div>`;
    const k = $("#keep"); if (k) k.addEventListener("click", () => SR.modal(`<h2>Keep this ${label.toLowerCase()}?</h2><p class="muted">We'll cancel your refund request, and your access continues.</p><form><div class="btn-row"><button class="btn plain" type="button" data-close>Go back</button><button class="btn" type="submit">Cancel request</button></div></form>`, () => {
      const all = SR.orders(); all.find(x => x.id === o.id).status = "Paid"; SR.store.set("orders", all);
      const ts = SR.tickets(), t = ts.find(x => tk && x.id === tk.id); if (t) { t.messages.push({ from: "learner", text: "I've cancelled this refund request.", at: Date.now() }); t.status = "Closed"; t.updated = Date.now(); SR.saveTickets(ts); }
      render(); SR.toast("Refund request cancelled");
    }));
  }
  addEventListener("hashchange", render); render();
})();
