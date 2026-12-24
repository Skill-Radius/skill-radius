/* For colleges: programs come from the open batches in data.js, so they stay in step with the site */
(function () {
  const { $, $$, icon, esc } = SR;
  const progs = SR.openTrainings().filter((t, i, a) => a.findIndex(x => x.title === t.title) === i);
  $("#checks").innerHTML = ["Live classes", "A real project", "Certificate with ID check"].map(t => `<span>${icon("checkc")}${t}</span>`).join("");
  $("#programs").innerHTML = progs.map(t => `<a class="co-prog" href="training.html#${t.id}"><img src="${SR.batchPic ? SR.batchPic(t) : t.img}" alt="" loading="lazy"><span class="b"><small>${esc(t.cat)}</small><b>${esc(t.title)}</b><em>${t.weeks ? t.weeks + " weeks" : "2-day workshop"} · ${t.mode === "online" ? "Live online" : "In person"}</em><i>See the syllabus ${icon("arrow")}</i></span></a>`).join("") + `<a class="co-prog other" href="#proposal" data-scroll><span class="b"><b>Need another subject?</b><em>Tell us your branch and we'll plan a batch around it.</em><i>Plan a batch ${icon("arrow")}</i></span></a>`;
  $("#ways").innerHTML = [["live", "Live online", "Students join from the campus lab or home. Every session is recorded for anyone who misses it."], ["pin", "On your campus", "A trainer teaches in your lab or seminar hall. Good for short, hands-on workshops."], ["training", "At our Bengaluru studio", "Your group visits our studio for a hands-on workshop."]].map(([i, t, d]) => `<div class="feature"><span class="ic">${icon(i)}</span><h3>${t}</h3><p>${d}</p></div>`).join("");
  const list = (a) => a.map(t => `<li>${icon("checkc")}<span>${t}</span></li>`).join("");
  $("#for-college").innerHTML = list(["A written syllabus and schedule to approve before you start", "Attendance and assignment records for every student", "One contact person from first call to last class", "Certificate IDs your office can check online", "GST invoice in the college's name"]);
  $("#for-student").innerHTML = list(["Live classes with someone who does the job", "Feedback on every assignment", "One finished project to show in interviews", "Recordings of every live online session", "A course certificate with its own ID"]);
  const s = SR.settings();
  $("#co-contact").innerHTML = `<li>${icon("mail")}<a href="mailto:${esc(s.email)}">${esc(s.email)}</a></li><li>${icon("phone")}<a href="tel:${esc(s.phone.replace(/[^+\d]/g, ""))}">${esc(s.phone)}</a></li>`;
  $("#c-prog").insertAdjacentHTML("beforeend", progs.map(t => `<option>${esc(t.title)}</option>`).join(""));
  $("#faq").innerHTML = SR.faqHTML([
    ["Will this count towards our students' degree?", "That's your college's decision, as each one sets its own rules. We share the syllabus, schedule and total hours first, so you can check them before agreeing."],
    ["Can you change the syllabus?", "Yes. Tell us your branch and what students have already covered, and we'll adjust the topics and project."],
    ["How many students can join?", "Online batches have up to 40 students and in-person workshops up to 24. Larger groups are split into more than one batch."],
    ["Who pays, the college or the students?", "Either works. We can send one invoice to the college, or students can pay for their own seats."],
    ["What do students need?", "A laptop or lab computer and a stable internet connection. We send a setup guide a week before the start."]]);
  SR.leadForm($("#lead"), { type: "college", title: "Thanks, we've got your request", message: "We'll reply within one working day." });
  $$("[data-scroll]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); $(a.getAttribute("href")).scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }));
})();
