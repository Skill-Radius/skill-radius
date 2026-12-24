/* The application form, shared by careers.html and job.html */
SR.applyJob = (id) => {
  const { icon, esc } = SR;
  const j = SR.jobs.find(x => x.id === id) || { title: "General application", reqs: [] };
  const m = SR.modal(`<h2>${esc(j.title)}</h2>${j.reqs.length ? `<ul class="check-list small">${j.reqs.map(r => `<li>${icon("check")}${esc(r)}</li>`).join("")}</ul>` : ""}
    <form class="stack" data-lead="job" id="job-form">
      <div class="field"><label for="j-name">Full name <span class="req">*</span></label><input id="j-name" name="name" data-req autocomplete="name"></div>
      <div class="field"><label for="j-email">Email <span class="req">*</span></label><input id="j-email" name="email" type="email" data-req data-kind="email" autocomplete="email"></div>
      <div class="field"><label for="j-phone">Phone <span class="req">*</span></label><input id="j-phone" name="phone" data-req data-kind="phone" inputmode="numeric" autocomplete="tel"></div>
      <div class="field"><label for="j-link">LinkedIn or portfolio</label><input id="j-link" name="link" data-kind="url" placeholder="https://"></div>
      <div class="field"><label for="j-cv">Resume (PDF or Word) <span class="req">*</span></label><input id="j-cv" name="resume" type="file" accept=".pdf,.doc,.docx" data-req data-msg="Attach your resume."></div>
      <div class="btn-row"><button class="btn plain" type="button" data-close>Cancel</button><button class="btn" type="submit">Send application</button></div>
    </form>`, null, { wide: true });
  SR.leadForm(m.el.querySelector("#job-form"), { type: "job", extra: { role: j.title }, title: "Application sent", message: "Our hiring team reviews every application within a week." });
};
