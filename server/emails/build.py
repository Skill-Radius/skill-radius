"""Builds the learner emails.
Run: python3 server/emails/build.py
  server/emails/<name>.html           template with {{placeholders}} for the API to fill
  frontend/assets/emails/<name>.html  the same email with sample details, shown in Admin > Emails
Tables and inline styles on purpose: Gmail and Outlook ignore most modern CSS."""
import pathlib, re
HERE = pathlib.Path(__file__).parent
OUT = HERE.parent.parent / "frontend/assets/emails"
F = "font-family:'Instrument Sans',Arial,Helvetica,sans-serif;"
def p(t): return f'<p style="{F}margin:0 0 16px;font-size:16px;line-height:1.6;color:#454545">{t}</p>'
def btn(t, u): return f'<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px 0 22px"><tr><td style="background:#3c5ac7;border-radius:30px"><a href="{u}" style="{F}display:inline-block;padding:14px 30px;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none">{t}</a></td></tr></table>'
def code(t): return f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td align="center" style="{F}background:#e1e7ff;border-radius:14px;padding:22px 8px;font-size:36px;font-weight:700;letter-spacing:9px;color:#1a3ebe">{t}</td></tr></table>'
def rows(*r): return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0">' + "".join(f'<tr><td style="{F}padding:12px 12px 12px 0;border-top:1px solid #e1e7ff;font-size:15px;color:#6a6a6a;vertical-align:top">{a}</td><td align="right" style="{F}padding:12px 0;border-top:1px solid #e1e7ff;font-size:15px;font-weight:600;color:#222222">{b}</td></tr>' for a, b in r) + "</table>"
def quote(t): return f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0"><tr><td style="{F}background:#f8f9ff;border-radius:14px;padding:20px 22px;font-size:16px;line-height:1.6;color:#222222">{t}</td></tr></table>'
# name: (subject, preview line, heading, body, why they got it)
MAILS = {
 "verify-email": ("{{code}} is your SkillRadius code", "Enter it to finish creating your account.", "Confirm your email", p("Hi {{first_name}}, enter this code on SkillRadius to finish creating your account.") + code("{{code}}") + p("The code works for {{minutes}} minutes. If you didn't sign up, ignore this email and no account will be created."), "you signed up on SkillRadius"),
 "reset-password": ("{{code}} is your password reset code", "Use it to choose a new password.", "Reset your password", p("Hi {{first_name}}, enter this code to choose a new password.") + code("{{code}}") + p("The code works for {{minutes}} minutes. Didn't ask for this? Your password hasn't changed, and you can ignore this email. We never ask for this code by phone or WhatsApp."), "someone asked to reset the password for this account"),
 "order-receipt": ("You're enrolled in {{item}}", "Your receipt and GST invoice are inside.", "You're enrolled", p("Hi {{first_name}}, your payment went through and <b>{{item}}</b> is ready in your dashboard.") + btn("Start learning", "{{start_url}}") + rows(("Order", "{{order_id}}"), ("Date", "{{date}}"), ("Paid with", "{{method}}"), ("GST included", "{{gst}}"), ("Total paid", "{{total}}")) + p('<a href="{{invoice_url}}" style="color:#3c5ac7;font-weight:600">Download your GST invoice</a>'), "you bought a program on SkillRadius"),
 "payment-failed": ("Your payment for {{item}} didn't go through", "You haven't been enrolled yet.", "Your payment didn't go through", p("Hi {{first_name}}, your bank declined the {{method}} payment of <b>{{total}}</b> for <b>{{item}}</b>. You haven't been enrolled yet.") + btn("Try again", "{{retry_url}}") + p("Another payment method often works. If money has left your account, please don't pay again. Reply to this email and we'll trace it."), "you started a payment on SkillRadius"),
 "class-reminder": ("Your class starts at {{time}}", "{{topic}} with {{trainer}}.", "Class starts at {{time}}", p("Hi {{first_name}}, <b>{{topic}}</b> with {{trainer}} is about to begin.") + btn("Join the class", "{{join_url}}") + rows(("Batch", "{{batch}}"), ("When", "{{date}}, {{time}}"), ("Length", "{{length}}")) + p("Can't make it? The recording will be in your dashboard after class."), "you have live session reminders turned on"),
 "assignment-graded": ("You scored {{score}} on {{assignment}}", "{{trainer}} left you feedback.", "You scored {{score}}", p("Hi {{first_name}}, {{trainer}} reviewed <b>{{assignment}}</b> and left this feedback:") + quote("{{feedback}}") + btn("See your assignment", "{{assignment_url}}"), "you submitted an assignment"),
 "certificate-issued": ("Your {{program}} certificate is ready", "Download it, share it, or add it to LinkedIn.", "Congratulations, {{first_name}}", p("You passed <b>{{program}}</b> with {{score}}. Your certificate is ready.") + btn("View your certificate", "{{certificate_url}}") + rows(("Certificate ID", "{{certificate_id}}"), ("Issued", "{{date}}"), ("Valid until", "{{valid_until}}")) + p("Employers can check it with the ID at skillradius.in/verify.html."), "you earned a certificate"),
 "refund-approved": ("Your refund of {{total}} is approved", "It takes 7 to 10 business days to arrive.", "Your refund is approved", p("Hi {{first_name}}, we've approved your refund for <b>{{item}}</b>. You don't need to do anything else.") + rows(("Order", "{{order_id}}"), ("Refund", "{{total}}"), ("Goes back to", "{{method}}"), ("Arrives in", "7 to 10 business days")) + p("If it hasn't arrived by then, reply to this email and we'll check with the bank."), "you asked for a refund"),
 "org-invite": ("{{org_name}} has invited you to SkillRadius", "Set your password to see your training.", "You're invited to train with {{org_name}}", p("Hi {{first_name}}, <b>{{org_name}}</b> has added you {{role_line}} on SkillRadius, its training partner.") + btn("Accept the invitation", "{{invite_url}}") + p("The link works for {{days}} days and can be used once. If you weren't expecting this, ignore this email and nothing will happen."), "{{org_name}} invited this address to its training on SkillRadius"),
 "support-reply": ("Re: {{subject}} ({{ticket_id}})", "We've replied to your question.", "We've replied to your question", p("Hi {{first_name}}, here's our answer to <b>{{subject}}</b>.") + quote("{{reply}}") + btn("Open your ticket", "{{ticket_url}}") + p("You can also reply to this email."), "you contacted SkillRadius support"),
}
SAMPLE = dict(org_name="LogicVeda Technologies", role_line="as a trainee", days="14", first_name="Satish", code="482913", minutes="10", item="Certified Data Science &amp; AIML", order_id="SR-ORD-240118", date="23 Dec 2026", method="UPI", gst="₹1,373", total="₹8,999", time="7:30 pm", topic="Window functions", trainer="Arjun Menon", batch="Data Analytics, October Evening Batch", length="90 minutes", score="9 out of 10", assignment="Responsive landing page", feedback="Clean, semantic markup and good use of CSS grid. Add focus styles for keyboard users.", program="Certified Advanced Python Development", certificate_id="CERT-SR-PD-2026-001", valid_until="23 Dec 2028", subject="Invoice shows the wrong GSTIN", ticket_id="TKT-5201", reply="Thanks for spotting this. We've corrected the GSTIN, and the new invoice is in your dashboard under Orders.")
def page(subject, pre, head, body, why, logo):
    return f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{subject}</title></head>
<body style="margin:0;background:#eef1fc">
<div style="display:none;max-height:0;overflow:hidden">{pre}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#eef1fc"><tr><td align="center" style="padding:32px 14px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px">
<tr><td style="background:#ffffff;border-radius:20px 20px 0 0;padding:28px 32px 0"><img src="{logo}" width="160" height="24" alt="SkillRadius" style="display:block;border:0;{F}font-size:20px;font-weight:700;color:#3c5ac7"></td></tr>
<tr><td style="background:#ffffff;border-radius:0 0 20px 20px;padding:32px 32px 20px"><h1 style="{F}margin:0 0 16px;font-size:28px;line-height:1.2;font-weight:600;color:#222222">{head}</h1>
{body}</td></tr>
<tr><td style="{F}padding:24px 32px;font-size:13px;line-height:1.6;color:#5d6172">You got this email because {why}.<br>SkillRadius, Embassy Golf Links Business Park, Challaghatta, Bengaluru 560071<br><a href="mailto:support@skillradius.in" style="color:#3c5ac7">support@skillradius.in</a></td></tr>
</table></td></tr></table></body></html>
'''
for name, m in MAILS.items():
    (HERE / f"{name}.html").write_text(page(*m, "https://skillradius.in/assets/img/logo-full.png"), encoding="utf-8")
    s = page(*m, "../img/logo-full.png")
    v = {**SAMPLE, **({"score": "80%"} if name == "certificate-issued" else {})}
    s = re.sub(r"\{\{(\w+_url)\}\}", "#", s); s = re.sub(r"\{\{(\w+)\}\}", lambda x: v[x[1]], s)
    s = s.replace("</head>", '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Instrument+Sans:wght@400;500;600;700&display=swap"></head>')
    (OUT / f"{name}.html").write_text(s, encoding="utf-8")
print(len(MAILS), "emails built")
