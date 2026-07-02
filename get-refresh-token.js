// ─────────────────────────────────────────────────────────
// get-refresh-token.js
// RUN THIS ONCE to authorize your Gmail account and get a
// refresh token. After this, the server can send mail forever
// without you logging in again (until you manually revoke access).
//
// HOW TO RUN:
//   1. Make sure .env has GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET,
//      and GOOGLE_REDIRECT_URI filled in (see .env.example).
//   2. In terminal:  npm run get-refresh-token
//   3. It prints a URL — open it in your browser.
//   4. Log in with the SAME Gmail account you added as a Test User
//      (e.g. ageplmaintainance@gmail.com).
//   5. Click Allow. Google will redirect to:
//        http://localhost:5173/oauth2callback?code=XXXXX
//      Your Vite dev server probably isn't running a route for
//      this, so the page may show an error/blank screen — THAT'S
//      FINE. Just copy the FULL URL from the browser address bar.
//   6. Paste that full URL back into this terminal when prompted.
//   7. It will print GOOGLE_REFRESH_TOKEN=xxxxx — paste that
//      into your .env file.
// ─────────────────────────────────────────────────────────
import 'dotenv/config'
import { google } from 'googleapis'
import readline from 'readline'

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
)

const authUrl = oauth2Client.generateAuthUrl({
  access_type: 'offline',   // required to get a refresh token
  prompt: 'consent',        // forces refresh token even on repeat runs
  scope: ['https://www.googleapis.com/auth/gmail.send'],
})

console.log('\n1) Open this URL in your browser:\n')
console.log(authUrl)
console.log('\n2) Log in with your sender Gmail account and click Allow.')
console.log('3) You will land on a localhost:5173 page that may look blank or show an error — that is OK.')
console.log('4) Copy the FULL URL from your browser address bar and paste it below.\n')

const rl = readline.createInterface({ input: process.stdin, output: process.stdout })

rl.question('Paste the full redirect URL here: ', async (pastedUrl) => {
  try {
    const url = new URL(pastedUrl.trim())
    const code = url.searchParams.get('code')

    if (!code) {
      console.error('\n❌ Could not find a "code" parameter in that URL. Make sure you pasted the FULL address bar URL after clicking Allow.')
      rl.close()
      return
    }

    const { tokens } = await oauth2Client.getToken(code)

    console.log('\n✅ Success! Add this line to your .env file:\n')
    console.log(`GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}\n`)

    if (!tokens.refresh_token) {
      console.log('⚠️  No refresh token was returned. This usually means you already authorized this app before.')
      console.log('   Fix: go to https://myaccount.google.com/permissions, remove "Aditya-Website" (or AGEPL Website Gmail), then run this script again.')
    }
  } catch (err) {
    console.error('\n❌ Error exchanging code for tokens:', err.message)
  }
  rl.close()
})
