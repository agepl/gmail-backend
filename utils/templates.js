// ─────────────────────────────────────────────────────────
// gmail-backend/utils/templates.js
// Email templates for Contact, Career, and Feedback forms
// Matches the plain professional letter style used by the
// company's HR salary-slip emails: left-aligned <div dir="ltr">,
// simple <p> paragraphs, dense field list (one line each, no
// extra blank space between fields).
// ─────────────────────────────────────────────────────────

function emailShell(bodyHtml) {
  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="margin:0; padding:0;">
  <div dir="ltr" style="font-family: Arial, Helvetica, sans-serif; font-size: 14px; line-height: 1.5; color: #000000;">
    ${bodyHtml}
  </div>
</body>
</html>
  `
}

/**
 * Plain-text subject lines, safe for any mail client.
 */
export const getSubjectLine = (type, data) => {
  const subjects = {
    contact: `New Enquiry: ${data.subject} from ${data.name}`,
    career: `New Job Application: ${data.position} - ${data.name}`,
    feedback: `New ${data.stars}-Star Review from ${data.name} (${data.location})`,
  }
  return subjects[type] || 'New Form Submission'
}

/**
 * Contact form email template
 */
export const contactTemplate = (data) => emailShell(`
<p>Dear Team,</p>
<p>A new enquiry has been submitted through the website contact form. Please find the details below.</p>
<p>
Name: ${data.name}<br>
Email: ${data.email}<br>
Phone: ${data.phone}<br>
Subject: ${data.subject}
</p>
<p>Message:<br>${data.message.replace(/\n/g, '<br>')}</p>
<p>Kindly review and follow up with the enquirer at your earliest convenience.</p>
<p>Warm regards,<br>Aditya Green Energy Website<br>Aditya Green Energy Private Limited</p>
`)

/**
 * Career form email template
 */
export const careerTemplate = (data) => emailShell(`
<p>Dear HR Team,</p>
<p>A new job application has been received through the website for the position of <strong>${data.position}</strong>. Please find the candidate's details below.</p>
<p>
Name: ${data.name}<br>
Email: ${data.email}<br>
Phone: ${data.phone}<br>
Position Applied: ${data.position}<br>
Department: ${data.department}<br>
Experience: ${data.experience}<br>
Notice Period: ${data.notice}<br>
LinkedIn: ${data.linkedin || 'Not provided'}<br>
Resume: ${data.resumeName} (attached to this email)
</p>
<p>Cover Letter:<br>${data.coverLetter.replace(/\n/g, '<br>')}</p>
<p>Kindly review the attached resume and proceed as per the standard hiring process.</p>
<p>Warm regards,<br>Aditya Green Energy Website<br>Aditya Green Energy Private Limited</p>
`)

/**
 * Feedback/Review form email template
 */
export const feedbackTemplate = (data) => {
  const filled = '\u2605'.repeat(data.stars)
  const empty = '\u2606'.repeat(5 - data.stars)

  return emailShell(`
<p>Dear Team,</p>
<p>A new customer review has been submitted on the website. Please find the details below.</p>
<p>
Name: ${data.name}<br>
Location: ${data.location}<br>
Rating: ${filled}${empty} (${data.stars}/5)
</p>
<p>Review:<br>${data.text}</p>
<p>Kindly review this feedback and follow up with the customer if needed.</p>
<p>Warm regards,<br>Aditya Green Energy Website<br>Aditya Green Energy Private Limited</p>
`)
}

/**
 * Lookup table + helper, in case server.js prefers calling
 * getTemplate('feedback', data) instead of importing the
 * individual template functions directly.
 */
const templates = {
  contact: contactTemplate,
  career: careerTemplate,
  feedback: feedbackTemplate,
}

export const getTemplate = (type, data) => {
  const template = templates[type]
  if (!template) {
    throw new Error(`Unknown email type: ${type}`)
  }
  return template(data)
}