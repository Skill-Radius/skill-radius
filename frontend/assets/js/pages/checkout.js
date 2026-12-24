/* Checkout — checkout.html#course/<id> | #training/<id> | #cert/<id> | #path/<id>
   Live (SR.API_BASE set): the server sets the price, Razorpay takes the payment in its own window
   (this page never sees card details), and the server enrols the learner once Razorpay confirms.
   Demo: no money moves. UPI IDs fail@bank and pending@bank show the other outcomes.
   Every purchase creates an order (with GST split) shown under
   My Learning → Orders, with a printable invoice. */
(function () {
  if (!SR.auth.require()) return;
  const { $, esc, icon, inr, off } = SR;
  const [type, id] = SR.hashId().split("/");
  const pathParts = (p) => [...p.courses.map(x => ["courses", x]), ...p.trainings.map(x => ["trainings", x]), ...p.certs.map(x => ["certs", x])];
  const MAP = {
    course: { get: SR.course, store: "courses", label: "Course", back: "course", next: x => `learn.html#${x.id}`, nextLabel: "Start learning", meta: x => `${x.hours} hours · ${x.modules.length} modules · lifetime access` },
    training: { get: SR.training, store: "trainings", label: "Industrial training", back: "training", next: x => `training.html#${x.id}`, nextLabel: "View your batch", meta: x => `Starts ${SR.fmtDate(x.start, { day: "numeric", month: "short" })} · ${x.days}, ${x.time}` },
    cert: { get: SR.cert, store: "certs", label: "Certification", back: "certification", next: x => `certification.html#${x.id}`, nextLabel: "Open your program", meta: x => `${x.months} months access · ${x.validity}-year certificate` },
    path: { get: (i) => SR.paths.find(p => p.id === i), store: null, label: "Learning path", back: "path", next: () => "dashboard.html", nextLabel: "Go to My Learning", meta: x => `${pathParts(x).length} programs · ${x.months} months` }
  };
  const cfg = MAP[type], item = cfg && cfg.get(id);
  if (!item) { location.replace(location.hash.length > 1 ? "404.html" : "courses.html"); return; }
  if (item.closed && !SR.isEnrolled(cfg.store, item.id)) { location.replace("training.html#" + item.next); return; }
  const user = SR.auth.user();
  const isOwned = () => type === "path" ? pathParts(item).every(([t, x]) => SR.isEnrolled(t, x)) : SR.isEnrolled(cfg.store, item.id);
  let coupon = null, code = "";
  const LIVE = SR.live;
  // Live: the server checks the code and works out the discount
  const quote = (v) => SR.api("POST", "/orders/quote", { type, ref: item.id, coupon: v }).then(r => ({ kind: "server", disc: r.quote.disc, label: r.quote.label }));
  const pre = SR.session.get("coupon"); if (pre && !LIVE) { const c = SR.lookupCoupon(pre, user); if (c && !c.error) { coupon = c; code = pre.toUpperCase(); } }


  const totals = () => {
    const sub = item.price;
    let disc = 0;
    if (coupon) disc = coupon.kind === "server" ? coupon.disc : coupon.kind === "pct" ? Math.round(sub * coupon.value / 100) : (sub >= 2000 ? Math.min(coupon.value, sub) : 0);
    const total = sub - disc;
    return { sub, disc, total, gst: Math.round(total - total / 1.18) };
  };

  const seat = type === "training", ss = seat ? SR.sessionsOf(item) : [];
  const STATES = ["Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Outside India"];
  const steps = (n) => `<ol class="ck-steps">${[`${NAME[0].toUpperCase() + NAME.slice(1)} chosen`, item.price ? "Details and payment" : "Your details", seat ? "Seat confirmed" : "Enrolled"].map((l, k) => `<li class="${k < n ? "ok" : k === n ? "on" : ""}"${k === n ? ' aria-current="step"' : ""}><span>${k < n ? icon("check") : k + 1}</span>${l}</li>`).join("")}</ol>`;
  const list = (l) => `<dl class="ck-f">${l.map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join("")}</dl>`;
  const NAME = { course: "course", training: "batch", cert: "certification", path: "path" }[type];
  // Batch facts, shared by the summary and the confirmation
  const facts = () => seat ? `<dl class="ck-f"><div><dt>Starts</dt><dd>${SR.fmtDate(ss[0], { weekday: "short", day: "numeric", month: "short", year: "numeric" })}</dd></div><div><dt>Timing</dt><dd>${esc(item.days)}, ${esc(item.time)}</dd></div><div><dt>Length</dt><dd>${item.weeks ? `${item.weeks} weeks, ${ss.length} sessions` : "2-day workshop"}</dd></div><div><dt>Where</dt><dd>${item.mode === "online" ? "Live online" : "In person, " + esc(item.batch)}</dd></div><div><dt>Trainer</dt><dd>${esc(SR.trainer(item.trainer).name)}</dd></div></dl>`
    : type === "course" ? list([["Length", `${item.hours} ${item.hours === 1 ? "hour" : "hours"} of video`], ["Lessons", `${SR.lessons(item).length} in ${item.modules.length} modules`], ["Level", item.level], ["Access", "Lifetime"], ["Certificate", "Included"]])
    : type === "cert" ? list([["Exam", `${item.exam.questions} questions, ${item.exam.minutes} min`], ["Format", "Online, proctored"], ["Study access", `${item.months} months`], ["Certificate valid", `${item.validity} years`]]) : "";
  const wide = matchMedia("(min-width: 961px)");
  let more = false;

  // Only the summary is redrawn when a coupon changes, so nothing typed in the form is lost
  function summary() {
    const t = totals(), free = item.price === 0;
    $("#sum").innerHTML = `
      <div class="ck-top"><h2>Your ${NAME}</h2><a class="link" href="${cfg.back}.html#${item.id}">View details</a></div>
      <div class="ck-item"><img src="${seat ? SR.batchPic(item) : item.img}" alt=""><div><b>${esc(item.title)}</b><span>${type === "path" ? esc(cfg.meta(item)) : cfg.label === "Course" ? "Self-paced course" : cfg.label}</span></div></div>
      <details class="ck-more"${wide.matches || more ? " open" : ""}><summary><span>Order details</span><b>${free ? "Free" : inr(t.total)}</b></summary>
        ${facts()}
        ${type === "path" ? `<ul class="check-list small">${pathParts(item).map(([t2, x]) => { const it = { courses: SR.course, trainings: SR.training, certs: SR.cert }[t2](x); return `<li>${icon(SR.isEnrolled(t2, x) ? "checkc" : "check")}${esc(it.title)}${SR.isEnrolled(t2, x) ? ' <span class="tiny muted">(owned)</span>' : ""}</li>`; }).join("")}</ul>` : ""}
        ${free ? "" : `
        <form class="coupon" id="coupon-form"><input class="input" id="coupon" placeholder="Coupon code" aria-label="Coupon or referral code" value="${esc(code)}"><button class="btn soft" type="submit">Apply</button></form>
        <p class="ck-hint" id="coupon-msg">${coupon ? `<span class="ok">${esc(code)} applied: ${coupon.kind === "pct" ? coupon.value + "% off" : (t.disc ? inr(t.disc) + " off" : "needs an order over ₹2,000")}</span> · <button type="button" class="link" id="rm-coupon">Remove</button>` : "Try SKILL10 for 10% off, or a friend's referral code."}</p>
        <div class="lines">
          ${item.mrp ? `<div><span>${type === "path" ? "If bought separately" : "Original price"}</span><s>${inr(item.mrp)}</s></div>` : ""}
          <div><span>Price</span><span>${inr(t.sub)}</span></div>
          ${t.disc ? `<div><span>${esc(coupon.label)} (${esc(code)})</span><span class="ok">− ${inr(t.disc)}</span></div>` : ""}
          <div class="total"><span>Total</span><span>${inr(t.total)}</span></div>
          <div class="gst"><span>Includes ${inr(t.gst)} GST</span>${item.mrp > t.total ? `<span class="ok">You save ${inr(item.mrp - t.total)}</span>` : ""}</div>
        </div>`}
        <ul class="ck-ok">${[seat ? "Seat confirmed as soon as you pay" : "Instant access after payment", seat ? "Full refund up to 3 days before the start" : type === "cert" ? "Refund within 7 days if no exam attempt" : "Refund within 30 days, if under 30% is done", "GST invoice in your dashboard"].slice(free ? 3 : 0).map(x => `<li>${SR.ficon("check_circle")}${x}</li>`).join("")}</ul>
      </details>`;
    const b = $("#pay-btn"); if (b) b.textContent = free ? "Enroll for free" : `Pay ${inr(t.total)}`;
    const emi = document.querySelector('input[value="EMI"]');
    if (emi) { emi.disabled = t.total < 5000; emi.parentElement.classList.toggle("no", emi.disabled); if (emi.disabled && emi.checked) { const u = document.querySelector('input[value="UPI"]'); u.checked = true; pmDetail("UPI"); } else if (emi.checked) pmDetail("EMI"); }
    const d = $(".ck-more"); d.addEventListener("toggle", () => { if (!wide.matches) more = d.open; });
    bindCoupon();
  }

  function render() {
    const free = item.price === 0, pre = SR.store.get("state") || "";
    $("#main").innerHTML = `
    <div class="wrap ck">
      <a class="ck-back" href="${cfg.back}.html#${item.id}">${icon("arrowl")}Back to the ${NAME}</a>
      <div class="ck-head"><div><h1>${seat ? "Reserve your seat" : "Complete your enrolment"}</h1><p>${free ? "This course is free. Confirm your details to start." : seat ? "Check your details and pay. Your seat is held for you once the payment goes through." : type === "course" ? "Check your details and pay. You can start the first lesson right after." : "Check your details and pay. You get access straight away."}</p></div>${steps(1)}</div>
      <div class="co">
        <form id="pay-form" class="ck-form" novalidate>
          <fieldset class="card ck-card">
            <legend class="sr-only">Your details</legend>
            <h2 aria-hidden="true">Your details</h2>
            <div class="form-grid">
              <div class="field"><label for="b-name">Full name <span class="req">*</span></label><input id="b-name" value="${esc(user.firstName + " " + (user.lastName || ""))}" autocomplete="name"><span class="hint">${free ? "" : "This name goes on your invoice."}</span></div>
              <div class="field"><label for="b-phone">Mobile number <span class="req">*</span></label><input id="b-phone" type="tel" inputmode="numeric" value="${esc(user.phone || "")}" placeholder="10-digit mobile number" autocomplete="tel-national">${seat ? `<span class="hint">For session reminders.</span>` : ""}</div>
              <div class="field"><label for="b-email">Email <span class="req">*</span></label><input id="b-email" type="email" value="${esc(user.email)}" autocomplete="email"></div>
              <div class="field"><label for="b-state">State <span class="req">*</span></label><select id="b-state" autocomplete="address-level1"><option value="">Select state</option>${STATES.map(x => `<option${x === pre ? " selected" : ""}>${x}</option>`).join("")}</select></div>
            </div>
            <details class="ck-gst"><summary>${icon("plus")}Add a GSTIN for a business invoice</summary><div class="field"><label for="b-gst">GSTIN</label><input id="b-gst" placeholder="29ABCDE1234F1Z5" style="text-transform:uppercase"></div></details>
          </fieldset>
          ${free ? "" : LIVE ? `
          <fieldset class="card ck-card">
            <legend class="sr-only">Payment</legend>
            <h2 aria-hidden="true">Payment</h2>
            <p class="ck-rzp">${icon("lock")}<span>You'll pay in Razorpay's secure window: UPI, cards, netbanking or EMI. We never see your card details.</span></p>
          </fieldset>` : `
          <fieldset class="card ck-card">
            <legend class="sr-only">Payment method</legend>
            <h2 aria-hidden="true">Payment method</h2>
            <div class="pay-methods">
              <label><input type="radio" name="pm" value="UPI" checked>${icon("upi")}UPI</label>
              <label><input type="radio" name="pm" value="Card">${icon("card")}Card</label>
              <label><input type="radio" name="pm" value="Netbanking">${icon("bank")}Netbanking</label>
              <label><input type="radio" name="pm" value="EMI">${icon("cal")}3 instalments<small>Above ₹5,000</small></label>
            </div>
            <div id="pm-detail"></div>
          </fieldset>`}
          <div class="ck-pay">
            <label class="checkbox"><input type="checkbox" id="agree"><span>I agree to the <a class="link" href="terms.html" target="_blank">Terms &amp; Conditions</a>, <a class="link" href="refund-policy.html" target="_blank">Refund Policy</a> and <a class="link" href="privacy.html" target="_blank">Privacy Policy</a>.</span></label>
            <div id="form-alert"></div>
            <button class="btn lg block" type="submit" id="pay-btn"></button>
            <p>${icon("lock")}${LIVE ? "Payments are handled by Razorpay." : "Demo checkout: no money is taken."}</p>
          </div>
        </form>
        <aside class="card summary" id="sum" aria-label="Order summary"></aside>
      </div>
    </div>`;
    summary(); bind();
  }
  wide.addEventListener("change", () => { const d = $(".ck-more"); if (d) d.open = wide.matches || more; });

  function pmDetail(v) {
    const host = $("#pm-detail"); if (!host) return;
    host.innerHTML = {
      UPI: `<div class="field" style="margin-top:4px"><label for="upi">UPI ID</label><input id="upi" placeholder="yourname@okbank"><span class="hint">You'll approve the payment in your UPI app.</span></div>`,
      Card: `<div class="form-grid" style="margin-top:4px"><div class="field full"><label for="cc">Card number</label><input id="cc" inputmode="numeric" placeholder="1234 5678 9012 3456" autocomplete="cc-number"></div><div class="field"><label for="exp">Expiry</label><input id="exp" placeholder="MM / YY" autocomplete="cc-exp"></div><div class="field"><label for="cvv">CVV</label><input id="cvv" inputmode="numeric" placeholder="123" autocomplete="cc-csc"></div></div>`,
      Netbanking: `<div class="field" style="margin-top:4px"><label for="bank">Bank</label><select id="bank"><option>HDFC Bank</option><option>ICICI Bank</option><option>State Bank of India</option><option>Axis Bank</option><option>Kotak Mahindra Bank</option></select></div>`,
      EMI: `<div class="alert info" style="margin-top:4px">${icon("info")}<span>3 monthly payments of about <b>${inr(Math.ceil(totals().total / 3))}</b> with no interest, on eligible credit cards.</span></div>`
    }[v];
  }

  function bindCoupon() {
    const cf = $("#coupon-form");
    if (cf) cf.addEventListener("submit", e => {
      e.preventDefault();
      const v = $("#coupon").value.trim().toUpperCase();
      if (LIVE) { if (!v) return; quote(v).then(c => { coupon = c; code = v; summary(); SR.toast(`${v} applied`); }, err => { $("#coupon-msg").innerHTML = `<span style="color:var(--danger)">${esc(err.message)}</span>`; }); return; }
      const c = SR.lookupCoupon(v, user);
      if (c && !c.error) { coupon = c; code = v; summary(); SR.toast(`${v} applied`); }
      else $("#coupon-msg").innerHTML = `<span style="color:var(--danger)">${c && c.error ? esc(c.error) : `“${esc(v || " ")}” isn't a valid code. Check the spelling and try again.`}</span>`;
    });
    const rm = $("#rm-coupon"); if (rm) rm.addEventListener("click", () => { coupon = null; code = ""; SR.session.del("coupon"); summary(); });
  }

  function bind() {
    const pm = document.querySelector('input[name="pm"]:checked'); if (pm) pmDetail(pm.value);
    document.querySelectorAll('input[name="pm"]').forEach(r => r.addEventListener("change", () => pmDetail(r.value)));
    $("#pay-form").addEventListener("submit", e => {
      e.preventDefault();
      const checks = [["#b-name", v => v.trim().length > 1, "Enter your full name."], ["#b-email", SR.validEmail, "Enter a valid email address."], ["#b-phone", v => /^[6-9]\d{9}$/.test(v.replace(/\D/g, "").slice(-10)), "Enter a 10-digit Indian mobile number."], ["#b-state", v => !!v, "Choose your state."], ["#b-gst", v => !v.trim() || /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/i.test(v.trim()), "Enter a valid 15-character GSTIN, or leave it empty."]];
      let ok = true;
      checks.forEach(([s, fn, msg]) => { const i = $(s), good = fn(i.value); if (!good && i.closest("details")) i.closest("details").open = true; SR.fieldError(i, good ? "" : msg); if (!good && ok) { i.focus(); ok = false; } });
      const upi = $("#upi"); if (ok && upi && !/^[\w.-]+@[\w]+$/.test(upi.value.trim())) { SR.fieldError(upi, "Enter a UPI ID like name@okbank."); upi.focus(); ok = false; } else if (upi) SR.fieldError(upi, "");
      const cc = $("#cc"); if (ok && cc && cc.value.replace(/\D/g, "").length < 15) { SR.fieldError(cc, "Enter the full card number."); cc.focus(); ok = false; }
      if (ok && !$("#agree").checked) { $("#form-alert").innerHTML = `<div class="alert error">${icon("warn")}Please accept the terms to continue.</div>`; ok = false; } else $("#form-alert").innerHTML = "";
      if (!ok) return;
      const b = $("#pay-btn"); b.disabled = true; b.innerHTML = `<span class="spinner"></span>${item.price ? "Processing payment…" : "Enrolling…"}`;
      SR.store.set("state", $("#b-state").value);
      const t = totals(), method = (document.querySelector('input[name="pm"]:checked') || {}).value || "Free";
      const billing = { discount: t.disc, coupon: code, total: t.total, state: $("#b-state").value, method, gstin: $("#b-gst").value.trim().toUpperCase(), name: $("#b-name").value.trim(), email: $("#b-email").value.trim() };
      if (LIVE) { payLive({ name: billing.name, email: billing.email, phone: $("#b-phone").value, state: billing.state, gstin: billing.gstin }, b); return; }
      const complete = (id) => {
        grant();
        // → Replace with the order created by your server after payment succeeds
        const order = SR.addOrder({ id: id || SR.newOrderId(), date: Date.now(), type, ref: item.id, title: item.title, price: item.price, mrp: item.mrp || item.price, ...billing, status: t.total ? "Paid" : "Free" });
        SR.session.del("coupon");
        done(order);
      };
      // Demo outcomes, like a gateway's test mode: UPI IDs fail@bank and pending@bank
      const test = upi ? (upi.value.trim().match(/^(fail|pending)@/) || [])[1] : "";
      setTimeout(() => test === "fail" ? failed(method) : test === "pending" ? pending(method, t.total, complete) : complete(), 1200);
    });
  }

  // Mark the programs as owned in this browser, so the next page opens straight away
  function grant() {
    (type === "path" ? pathParts(item) : [[cfg.store, item.id]]).forEach(([store, x]) => {
      SR.enroll(store, x);
      if (store === "courses") SR.setLast(x, "0-0");
      if (store === "certs") { const cp = SR.store.get("certprog", {}) || {}; cp[x] = cp[x] || 0; SR.store.set("certprog", cp); }
    });
  }

  /* ---------- Live payment ---------- */
  let rzpScript;
  const loadRazorpay = () => rzpScript || (rzpScript = new Promise((ok, no) => { if (window.Razorpay) return ok(); const s = document.createElement("script"); s.src = "https://checkout.razorpay.com/v1/checkout.js"; s.onload = ok; s.onerror = () => { rzpScript = null; s.remove(); no(new Error("We couldn't open the payment window. Check your connection and try again.")); }; document.head.appendChild(s); }));
  const finishLive = (order) => { grant(); SR.session.del("coupon"); return SR.pull().catch(() => {}).then(() => done({ ...order, date: new Date(order.date).getTime() })); };
  function payLive(billing, btn) {
    const back = (msg) => { btn.disabled = false; btn.textContent = item.price ? `Pay ${inr(totals().total)}` : "Enroll for free"; $("#form-alert").innerHTML = msg ? `<div class="alert error" role="alert">${icon("warn")}<span>${msg}</span></div>` : ""; };
    SR.api("POST", "/orders", { type, ref: item.id, coupon: code, billing }).then(r => {
      if (r.enrolled) return finishLive(r.order);
      const method = "online", settle = (v) => v.enrolled ? finishLive(v.order) : v.order.status === "Pending" ? pending(method, v.order.total, null, v.order.id) : failed(method);
      return loadRazorpay().then(() => {
        let paid = false;
        new window.Razorpay({ ...r.razorpay, theme: { color: "#3c5ac7" },
          handler: (resp) => { paid = true; btn.innerHTML = `<span class="spinner"></span>Confirming your payment…`; SR.api("POST", `/orders/${r.order.id}/verify`, resp).then(settle, err => err.code === "offline" ? pending(method, r.order.total, null, r.order.id) : back(esc(err.message))); },
          // Closed without finishing. A UPI payment can still land, so look once before saying it didn't.
          modal: { ondismiss: () => { if (paid) return; SR.api("GET", `/orders/${r.order.id}`).then(v => v.enrolled ? finishLive(v.order) : back("The payment wasn't completed, so you aren't enrolled yet. If money left your account, contact support before paying again."), () => back("The payment wasn't completed, so you aren't enrolled yet.")); } }
        }).open();
      });
    }).catch(err => {
      if (err.code === "already_owned") return SR.pull().catch(() => {}).then(() => { grant(); done(null); });
      const el = { name: "#b-name", email: "#b-email", phone: "#b-phone", state: "#b-state", gstin: "#b-gst" }[err.field];
      if (el) { back(""); if ($(el).closest("details")) $(el).closest("details").open = true; SR.fieldError($(el), err.message); $(el).focus(); }
      else if (err.field === "coupon") { coupon = null; code = ""; summary(); back(esc(err.message)); }
      else if (err.status === 401) { SR.auth.signOut(); SR.session.set("next", "checkout.html" + location.hash); location.href = "login.html"; }
      else back(esc(err.message));
    });
  }

  /* Payment didn't go through: say what happened to the money, then offer the ways forward */
  function failed(method) {
    $("#main").innerHTML = `
      <div class="wrap"><div class="card pay-state">
        <span class="tick bad">${icon("x")}</span>
        <div class="tx" role="alert"><h1 tabindex="-1">Your payment didn't go through</h1>
        <p class="muted">${LIVE ? "The payment" : `Your bank declined the ${esc(method)} payment`} of <b>${inr(totals().total)}</b>${LIVE ? " wasn't completed" : ""}. You haven't been enrolled in <b>${esc(item.title)}</b> yet.</p></div>
        <div class="btn-row"><button class="btn lg" id="again">${icon("retry")}Try again</button><a class="btn ghost lg" href="support.html">Get help</a></div>
        <div class="ps-why"><h2>What you can do</h2><ul class="check-list small">${["Use another payment method. Cards and netbanking often work when UPI is busy.", "Check your bank's daily limit and your balance.", "If money left your account, don't pay again yet. Contact support and we'll trace the payment."].map(x => `<li>${icon("check")}${x}</li>`).join("")}</ul></div>
      </div></div>`;
    $("#again").addEventListener("click", () => { render(); scrollTo(0, 0); });
    $("#main h1").focus({ preventScroll: true }); scrollTo(0, 0);
  }

  /* Bank hasn't confirmed yet: the most important message is "don't pay twice" */
  function pending(method, total, complete, orderId) {
    const id = orderId || SR.newOrderId(), step = (cls, ic, t, d) => `<li class="${cls}"><span>${icon(ic)}</span><div><b>${t}</b><small>${d}</small></div></li>`;
    $("#main").innerHTML = `
      <div class="wrap"><div class="card pay-state">
        <span class="tick wait">${icon("clock")}</span>
        <div class="tx" role="status"><h1 tabindex="-1">Waiting for your bank</h1>
        <p class="muted">Your ${esc(method)} payment of <b>${inr(total)}</b> hasn't been confirmed yet. <b>Please don't pay again.</b></p></div>
        <ol class="ps-steps">${step("ok", "check", "Payment sent", `Order ${id}`)}${step("now", "clock", "Bank confirmation", "Usually takes a few minutes")}${step("", "play", "Enrolment", esc(item.title))}</ol>
        <div class="btn-row"><button class="btn lg" id="check">${icon("retry")}Check status</button><a class="btn ghost lg" href="support.html">Get help</a></div>
        <p class="tiny muted" id="ps-note">If the bank rejects the payment, any amount taken goes back to your account.</p>
      </div></div>`;
    $("#check").addEventListener("click", () => {
      const b = $("#check"), label = b.innerHTML; b.disabled = true; b.innerHTML = `<span class="spinner"></span>Checking…`;
      if (!LIVE) { setTimeout(() => complete(id), 1200); return; }
      const wait = (msg) => { b.disabled = false; b.innerHTML = label; $("#ps-note").textContent = msg; };
      SR.api("GET", `/orders/${id}`).then(v => v.enrolled ? finishLive(v.order) : v.order.status === "Failed" ? failed(method) : wait("Not confirmed yet. Banks usually take a few minutes. We'll also email your receipt as soon as it's done."), err => wait(err.message));
    });
    $("#main h1").focus({ preventScroll: true }); scrollTo(0, 0);
  }

  function done(order) {
    const NEXT = {
      training: [
        ["cal", "Add the sessions to your calendar", "Open your batch and tap “Add sessions to calendar”."],
        item.mode === "online" ? ["download", "Get set up", item.cat === "Development" ? "Your setup guide arrives a week before the first session." : "Nothing to install. Sessions run in your browser."] : ["pin", "Plan your visit", "The venue is on your batch page or emailed a week before."],
        item.mode === "online" ? ["video", "Join your first session", "The join link shows on your dashboard 15 minutes before."] : ["training", "Come to your first session", "Bring your laptop or phone, as listed on your batch page."]],
      course: [["play", "Watch the first lesson", "Open it now, on your phone or laptop."], ["trend", "Learn at your own pace", "Your progress is saved, so you can stop and carry on any time."], ["cert", "Get your certificate", "It's issued when you finish every lesson and quiz."]],
      cert: [["book", "Study the notes", "Work through the modules in any order."], ["quiz", "Take a mock test", "Check whether you're ready before the real exam."], ["cert", "Sit the exam", "It's online and proctored. Pass, and your certificate is issued."]]
    }[type];
    const next = !NEXT ? "" : `<div class="dn-next"><h2>What happens next</h2><ol>${NEXT.map(([ic, h, p]) => `<li><span>${icon(ic)}</span><div><b>${h}</b><p>${p}</p></div></li>`).join("")}</ol></div>`;
    $("#main").innerHTML = `
      <div class="wrap ck">${order ? steps(3) : ""}
        <div class="card dn${next ? "" : " one"}">
          <div class="dn-l">
            <span class="tick">${icon("check")}</span>
            <h1 tabindex="-1">${order ? (seat ? "Your seat is reserved" : "You're enrolled") : seat ? "You already have a seat" : "You're already enrolled"}</h1>
            <p class="muted">${order ? `<b>${esc(item.title)}</b> is now in your dashboard. We'll email the receipt to <b>${esc(user.email)}</b>.` : `<b>${esc(item.title)}</b> is in your dashboard.`}</p>
            ${facts()}
            ${order && order.total ? `<p class="dn-o">Order ${order.id} · ${inr(order.total)} paid by ${esc(order.method === "EMI" ? "3 instalments" : order.method)}</p>` : ""}
            <div class="btn-row"><a class="btn lg" href="${cfg.next(item)}">${cfg.nextLabel} ${icon("arrow")}</a>${order && order.total ? `<a class="btn ghost lg" href="invoice.html#${order.id}">${icon("download")}View invoice</a>` : `<a class="btn ghost lg" href="dashboard.html">Go to My Learning</a>`}</div>
          </div>${next}
        </div></div>`;
    if (order) { $("#main h1").focus({ preventScroll: true }); scrollTo(0, 0); }
  }

  isOwned() ? done(null) : render();
  if (LIVE && pre && !isOwned()) quote(pre).then(c => { coupon = c; code = pre.toUpperCase(); summary(); }, () => SR.session.del("coupon"));
})();
addEventListener("hashchange", () => location.reload());
