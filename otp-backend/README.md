# MCBOT OTP backend

## Required setup
- Cloudflare Worker + KV namespace.
- Resend account with a verified sending domain.
- Secrets: RESEND_API_KEY and OTP_PEPPER (long random secret).
- Variables: APP_ORIGIN=https://anvo3971-prog.github.io, ADMIN_EMAIL=anvo3971@gmail.com, MAIL_FROM=MCBOT Community <verify@your-domain>.
- Replace the KV namespace ID in wrangler.toml.

Deploy from this folder: install Wrangler, run wrangler login, then wrangler deploy.

After deployment, set window.MCBOT_OTP_API in index.html to the exact Worker URL.

## API
POST {action:"send",purpose:"register"|"login",email:"name@gmail.com"}
POST {action:"send",purpose:"admin"} sends only to ADMIN_EMAIL.
POST {action:"verify",purpose:"register"|"login",email:"name@gmail.com",code:"12345678"}
POST {action:"verify",purpose:"admin",code:"12345678"}

Codes expire in 5 minutes. A new code replaces the previous one. Successful verification deletes the code. Five incorrect attempts invalidate it. OTP values are never returned to the browser.
