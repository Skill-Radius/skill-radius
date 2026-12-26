/* Compare certifications — compare.html#<id>,<id>,<id>
   The hash holds the selection, so a comparison can be shared as a link. */
(function () {
  const { $, esc, icon, inr } = SR;
  const host = $("#cmp"), all = SR.publicCerts();
  const phone = matchMedia("(max-width: 640px)");
  const max = () => phone.matches ? 2 : 3;
  const short = (c) => c.title.replace(/^Certified (Advanced )?/, "");
  let diff = false;

  const read = () => [...new Set(SR.hashId().split(",").filter(id => all.some(c => c.id === id)))].slice(0, 3);
  let ids = read(); if (!ids.length) ids = all.slice(0, 2).map(c => c.id);
  const write = () => { history.replaceState(null, "", "#" + ids.join(",")); render(); };

  const ROWS = [
    ["Fee", c => c.price, c => `<b>${inr(c.price)}</b>${c.mrp ? `<s>${inr(c.mrp)}</s>` : ""}`, "min", "Lowest"],
    ["Field", c => c.cat, c => esc(c.cat)],
    ["Study access", c => c.months, c => `${c.months} months`, "max", "Longest"],
    ["Certificate valid for", c => c.validity, c => `${c.validity} years`, "max", "Longest"],
    ["Study modules", c => c.modules.length, c => String(c.modules.length)],
    ["Exam length", c => c.exam.questions + "/" + c.exam.minutes, c => `${c.exam.questions} questions, ${c.exam.minutes} min`],
    ["Pass mark", c => SR.passMark(c), c => SR.passMark(c)],
    ["Skills you prove", c => c.skills.join(), (c, sel) => `<ul>${c.skills.map(s => `<li class="${sel.length > 1 && sel.every(x => x.skills.includes(s)) ? "both" : ""}">${esc(s)}</li>`).join("")}</ul>`]
  ];

  const options = (cur) => all.filter(c => c.id === cur || !ids.includes(c.id)).map(c => `<option value="${c.id}" ${c.id === cur ? "selected" : ""}>${esc(short(c))}</option>`).join("");

  function render() {
    const sel = ids.slice(0, max()).map(SR.cert), canAdd = sel.length < max() && all.length > sel.length;
    const n = sel.length + (canAdd ? 1 : 0), pad = canAdd ? `<div class="v" aria-hidden="true"></div>` : "";
    const rows = ROWS.map(([label, val, html, pick, tag]) => {
      const vs = sel.map(val), same = sel.length > 1 && vs.every(v => v === vs[0]);
      if (diff && same) return "";
      const top = pick && !same && sel.length > 1 ? Math[pick](...vs) : null;
      return `<div class="cp-row ${same ? "same" : ""}" role="row"><div class="l" role="rowheader">${label}</div>${sel.map((c, i) => `<div class="v" role="cell">${html(c, sel)}${top !== null && vs[i] === top ? `<span class="pill green best">${tag}</span>` : ""}</div>`).join("")}${pad}</div>`;
    }).join("");
    host.innerHTML = `
      <div class="cp-tools"><span>${sel.length} of ${max()} programs selected</span><label><input type="checkbox" id="diff" ${diff ? "checked" : ""} ${sel.length < 2 ? "disabled" : ""}>Only show differences</label></div>
      <div class="cp" role="table" aria-label="Certification comparison" style="--n:${n}">
        <div class="cp-row cp-top" role="row"><div class="l" role="columnheader">Program</div>
          ${sel.map((c, i) => `<div class="cp-prog" role="columnheader"><div class="im"><img src="${c.img}" alt="">${sel.length > 1 ? `<button class="rm" data-rm="${c.id}" aria-label="Remove ${esc(short(c))}">${icon("x")}</button>` : ""}</div><h2>${esc(short(c))}</h2><select data-swap="${i}" aria-label="Change program ${i + 1}">${options(c.id)}</select></div>`).join("")}
          ${canAdd ? `<div class="cp-add"><span class="pl">${icon("plus")}</span><span>Add a program</span><select data-add aria-label="Add a program"><option value="">Choose one</option>${options()}</select></div>` : ""}
        </div>
        ${rows}
        <div class="cp-row cp-foot" role="row"><div class="l"></div>${sel.map(c => `<div role="cell"><a class="btn" href="certification.html#${c.id}">View details</a></div>`).join("")}${pad}</div>
      </div>`;
  }
  host.addEventListener("change", e => {
    const t = e.target;
    if (t.id === "diff") { diff = t.checked; render(); $("#diff").focus(); }
    else if (t.dataset.swap) { ids[+t.dataset.swap] = t.value; write(); }
    else if (t.matches("[data-add]") && t.value) { ids = [...ids.slice(0, max()), t.value]; write(); }
  });
  host.addEventListener("click", e => { const b = e.target.closest("[data-rm]"); if (b) { ids = ids.slice(0, max()).filter(x => x !== b.dataset.rm); if (ids.length < 2) diff = false; write(); } });
  phone.addEventListener("change", render);
  addEventListener("hashchange", () => { const r = read(); if (r.length) { ids = r; render(); } });
  render();
})();
