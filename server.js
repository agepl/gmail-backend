// ─────────────────────────────────────────────────────────
// server.js
// Local Express backend — sends Contact, Career, and Feedback
// form emails through the Gmail API.
//
// SETUP (one time):
//   1. cp .env.example .env
//   2. Fill in GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GMAIL_SENDER,
//      ADMIN_EMAIL in .env
//   3. npm install
//   4. npm run get-refresh-token   ← follow the prompts, then paste
//      the printed GOOGLE_REFRESH_TOKEN into .env
//   5. npm run dev   ← starts this server on http://localhost:4000
//
// Keep this running in its OWN terminal tab, alongside your
// React dev server (npm run dev in your Vite project, usually
// on port 5173).
// ─────────────────────────────────────────────────────────
import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { google } from 'googleapis'
import { contactTemplate, careerTemplate, feedbackTemplate, getSubjectLine } from './utils/templates.js'

const PORT = process.env.PORT || 4000

const app = express()
app.use(cors())
app.use(express.json({ limit: '10mb' }))

// ── Gmail OAuth client, reused across requests ──
const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
)
oauth2Client.setCredentials({ refresh_token: process.env.GOOGLE_REFRESH_TOKEN })

/**
 * Encodes a subject line containing non-ASCII characters (emoji, etc.)
 * using MIME encoded-word syntax (RFC 2047), which is required for
 * email headers — raw UTF-8 in headers gets mangled by mail clients.
 */
function encodeSubject(subject) {
  const base64 = Buffer.from(subject, 'utf-8').toString('base64')
  return `=?UTF-8?B?${base64}?=`
}

/**
 * Builds a raw RFC 2822 email and sends it via Gmail API.
 * Supports an optional file attachment (base64-encoded), sent as a
 * proper multipart/mixed MIME message so it shows up in Gmail as a
 * downloadable/viewable attachment, not just text.
 *
 * @param {Object} opts
 * @param {string} opts.to
 * @param {string} opts.subject
 * @param {string} opts.html
 * @param {string} [opts.replyTo]
 * @param {Object} [opts.attachment] - { filename, mimeType, base64Data }
 *   base64Data may optionally include a "data:...;base64," prefix (from
 *   a browser FileReader) — it will be stripped automatically.
 */
async function sendGmail({ to, subject, html, replyTo, attachment }) {
  const gmail = google.gmail({ version: 'v1', auth: oauth2Client })

  const commonHeaders = [
    `From: "Aditya Green Energy Website" <${process.env.GMAIL_SENDER}>`,
    `To: ${to}`,
    replyTo ? `Reply-To: ${replyTo}` : null,
    `Subject: ${encodeSubject(subject)}`,
    'MIME-Version: 1.0',
  ].filter(Boolean)

  let rawMessage

  if (attachment && attachment.base64Data) {
    const boundary = `boundary_${Date.now()}_${Math.random().toString(36).slice(2)}`
    // Strip a data URL prefix like "data:application/pdf;base64," if present
    const cleanBase64 = attachment.base64Data.includes(',')
      ? attachment.base64Data.split(',')[1]
      : attachment.base64Data

    // Wrap base64 at 76 chars per line per RFC 2045
    const wrappedBase64 = cleanBase64.replace(/.{76}/g, '$&\r\n')

    const headers = [
      ...commonHeaders,
      `Content-Type: multipart/mixed; boundary="${boundary}"`,
    ].join('\r\n')

    rawMessage =
      `${headers}\r\n\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: text/html; charset=utf-8\r\n\r\n` +
      `${html}\r\n\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${attachment.mimeType || 'application/octet-stream'}; name="${attachment.filename}"\r\n` +
      `Content-Disposition: attachment; filename="${attachment.filename}"\r\n` +
      `Content-Transfer-Encoding: base64\r\n\r\n` +
      `${wrappedBase64}\r\n\r\n` +
      `--${boundary}--`

  } else {
    const headers = [
      ...commonHeaders,
      'Content-Type: text/html; charset=utf-8',
    ].join('\r\n')

    rawMessage = `${headers}\r\n\r\n${html}`
  }

  const encodedMessage = Buffer.from(rawMessage)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')

  return gmail.users.messages.send({
    userId: 'me',
    requestBody: { raw: encodedMessage },
  })
}

// ── Health check ──
app.get('/health', (req, res) => res.json({ ok: true }))

// ── Main endpoint, matches the frontend's postToApi(type, data) ──
app.post('/api/send-email', async (req, res) => {
  const { type, data } = req.body || {}
  if (!type || !data) {
    return res.status(400).json({ error: 'Missing type or data' })
  }

  try {
    let subject = ''
    let html = ''
    let replyTo = data.email || undefined

    let attachment

    if (type === 'contact') {
      const { name, email, phone, subject: subj, message } = data
      subject = getSubjectLine('contact', { name, subject: subj })
      html = contactTemplate({ name, email, phone, subject: subj, message })
    }

    else if (type === 'career') {
      const { name, email, phone, position, department, experience, notice, linkedin, coverLetter, resumeName, resumeData, resumeMimeType } = data
      subject = getSubjectLine('career', { name, position })
      html = careerTemplate({ name, email, phone, position, department, experience, notice, linkedin, coverLetter, resumeName })
      console.log('[career] resumeName:', resumeName, '| resumeData present:', !!resumeData, '| resumeData length:', resumeData ? resumeData.length : 0, '| mimeType:', resumeMimeType)
      if (resumeData && resumeName) {
        attachment = { filename: resumeName, mimeType: resumeMimeType, base64Data: resumeData }
        console.log('[career] attachment built for:', attachment.filename)
      } else {
        console.log('[career] NO attachment built — resumeData or resumeName missing')
      }
    }

    else if (type === 'feedback') {
      const { name, location, stars, text } = data
      subject = getSubjectLine('feedback', { name, location, stars })
      html = feedbackTemplate({ name, location, stars, text })
      replyTo = undefined // feedback form doesn't collect an email
    }

    else {
      return res.status(400).json({ error: 'Unknown type' })
    }

    await sendGmail({ to: process.env.ADMIN_EMAIL, subject, html, replyTo, attachment })
    return res.json({ success: true })

  } catch (err) {
    console.error('Gmail send error:', err?.response?.data || err.message)
    return res.status(502).json({ error: 'Failed to send email via Gmail' })
  }
})

app.listen(PORT, () => {
  console.log(`\n✅ Gmail backend running at http://localhost:${PORT}`)
  console.log(`   Forms should POST to: http://localhost:${PORT}/api/send-email\n`)
})
