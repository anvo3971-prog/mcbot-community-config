# MCBOT Community — Account & Recovery Specification

Status: design specification (not implemented)
Target branch: `feat/v1.1-stability`
Scope: account registration/login, member profile, bot configuration, activation code, admin access, and password recovery.

> This document records the agreed product flow. It does not mean the backend, database, email delivery, or UI has been implemented.

## 1. Member registration and login

Support two member sign-in methods:

### A. Gmail OTP
- Member enters a Gmail address.
- Backend sends a cryptographically random one-time code to that address.
- Code expires after 5 minutes and can be used once.
- Limit verification attempts to 3 per challenge. On the third wrong attempt, invalidate the challenge and apply the agreed 24-hour restriction to that Gmail sign-in/registration flow.
- Apply per-account and per-IP rate limits, resend cooldowns, and CAPTCHA/risk checks where appropriate. Do not let an unauthenticated stranger trivially lock a victim out; the exact lockout policy must be tested against denial-of-service abuse before production.
- Normalize email addresses and enforce uniqueness.

### B. Username + password
- Member enters username and password.
- Passwords are stored only as Argon2id hashes (never plaintext and never reversibly encrypted).
- A recovery Gmail and Discord identity are collected during registration.
- Limit failed attempts to 3 and apply a 24-hour restriction, with per-account/per-IP throttling and anti-automation controls.
- Do not reveal whether a username or Gmail exists in public error messages.

### Required profile fields
- Unique username.
- Recovery Gmail (verified).
- Discord username/display name (for contact only).
- Discord User ID (stable numeric ID; preferred identity reference over a changeable display name).
- Password hash for password-based accounts.
- Created/updated timestamps and account status.

Show a clear notice during registration: users must enter a Gmail and Discord account they control and keep recovery details current.

## 2. Member menu and bot configuration

After successful authentication, show the MCBOT Community menu.

Member-managed configuration:
- Server host/IP.
- Server port.
- Bot name.
- Owner/player name.

The Minecraft `/login` password must be entered locally in Termux at runtime. Do not store it in the website database, browser storage, activation code, or logs.

Persist each member's bot configuration in the backend. On later sign-in, load that member's saved configuration and show:
- Bot name.
- Activation code status (never expose its stored hash).
- Copyable Termux activation/run command.
- Controls to edit, reorder, or copy configuration/commands.
- Username, recovery Gmail, and Discord details.
- Change recovery Gmail flow requiring verification of the new address; if the old address is inaccessible, use the admin-assisted recovery procedure with audit logging.
- Sign out.

## 3. Activation code and Termux client

- Generate activation codes with a cryptographically secure random generator.
- Store only a secure hash of each activation code in the database.
- Activation code is scoped narrowly: read that member's bot configuration and check activation/status only.
- It must not grant access to account password changes, Gmail changes, other users' data, or admin functions.
- Provide revoke and regenerate controls. Regeneration invalidates the old code.
- Termux client accepts the code, calls the backend over HTTPS, and receives only the configuration authorized for that code.
- Never embed backend service-role keys, email-provider secrets, or admin secrets in GitHub Pages or the Termux client.
- Keep the Minecraft login password local to Termux and prompt for it at runtime.

## 4. Admin access

Admin identity: `anvo3971@gmail.com`.

Admin route may be unlinked from the public member UI, but obscuring a URL is not an access-control mechanism. Every admin API endpoint must independently enforce authorization.

Admin sign-in flow:
1. Enter the fixed admin email.
2. Verify the admin's 8-digit admin passcode.
3. Backend sends a separate one-time OTP to the admin Gmail.
4. Verify the OTP before creating an admin session.

Security requirements:
- Store the admin passcode as a strong password hash; never put it in frontend source code.
- OTP expires after 5 minutes, is single-use, and has strict attempt/resend limits.
- Use secure, HTTP-only session cookies, CSRF protection where applicable, and short admin session lifetimes.
- Log admin sign-ins and sensitive actions.

Admin dashboard may display:
- Username.
- Verified recovery Gmail.
- Discord username and Discord User ID.
- Bot name and account/activation status.
- Lock status and relevant timestamps.

Admin actions:
- Unlock eligible accounts.
- Create/revoke a password-reset code.
- Assist with recovery Gmail changes after identity checks.
- Revoke/regenerate activation codes.
- View audit history.

Admin must never be able to view a member's current password or password hash.

## 5. Admin-assisted password reset

Purpose: help a member who forgot their password without exposing the old password.

Flow:
1. Member contacts the admin through the MCBOT Discord support channel/DM.
2. Admin locates the account and checks the stored username, recovery Gmail, Discord username, and Discord User ID.
3. Discord User ID is a lookup/correlation field, not proof by itself. Admin must check the requester is controlling the matching Discord account; if Discord is unavailable or compromised, use a separately verified recovery route such as the registered Gmail.
4. Admin explicitly presses **Create reset code** for that exact account.
5. Backend creates a cryptographically random, single-use reset code, stores only its hash, and sets a 5-minute expiry. Creating a new code invalidates any previous outstanding code for that account.
6. Admin privately delivers the code to the verified requester. Never display reset codes in public channels or persistent audit logs.
7. Member enters the code on the password-reset screen and sets a new password (with confirmation).
8. Backend validates the hash, expiry, attempt limit, and unused status; then atomically consumes the code and stores the new Argon2id password hash.
9. Revoke existing member sessions after a successful reset and notify the verified recovery channel where possible.

Additional controls:
- Reset code can be revoked by admin at any time.
- Expired/used codes cannot be reused.
- Limit failed code attempts and reset requests.
- Audit who initiated and approved the reset, for which account, and when; never log the raw reset code or new password.
- If both Discord and recovery Gmail are inaccessible, require a manual ownership review. Do not reset based only on someone knowing a username or public profile details.

## 6. Admin dashboard privacy

The dashboard shows account identifiers and recovery/contact metadata needed for support. It does not show:
- Plaintext passwords (which must never exist in storage).
- Password hashes.
- Raw OTPs.
- Raw activation codes after issuance.
- Raw reset codes in audit history.

Sensitive data access and changes must be permission-checked and audited.

## 7. Suggested database entities

- `users`: id, username, normalized_email, password_hash (nullable for OTP-only accounts if that mode is supported), discord_username, discord_user_id, status, failed_attempt metadata, created_at, updated_at.
- `bot_configs`: id, user_id, host, port, bot_name, owner_name, created_at, updated_at.
- `activation_hashes`: id, user_id, code_hash, created_at, revoked_at, last_used_at, status.
- `otp_challenges`: id, user_id/email, purpose, code_hash, expires_at, attempts, consumed_at, created_at.
- `password_reset_challenges`: id, user_id, code_hash, expires_at, attempts, consumed_at, created_by_admin_id, created_at.
- `admin_accounts` / admin role data: admin identity and password/passcode hash; no frontend secrets.
- `sessions`: user/admin session identifiers, expiry, revocation metadata.
- `audit_logs`: actor, action, target user, timestamp, safe metadata (never secrets).

Use database constraints and transactions for one-time-code consumption, activation revocation, and password reset to prevent race conditions.

## 8. Architecture

```
GitHub Pages frontend
        |
        | HTTPS
        v
Backend API (Auth / OTP / Admin / Rate limits / Activation)
        |
        v
Database (users / configs / hashes / sessions / audit logs)
        ^
        |
Termux activation client ----> fetch authorized config ----> run bot
```

GitHub Pages is static hosting only. Email delivery, database access, password verification, admin authorization, rate limiting, and code generation must run on a trusted backend.

## 9. Implementation order

1. Choose and configure backend/database; define schema and migrations.
2. Implement registration, password hashing, Gmail verification, sessions, and rate limits.
3. Implement member configuration storage and narrowly scoped activation codes.
4. Implement Termux activation client and configuration retrieval.
5. Implement admin MFA, dashboard, reset workflow, and audit logs.
6. Add automated tests for OTP expiry/reuse, three-attempt limits, 24-hour restrictions, reset-code expiry/reuse/revocation, cross-account isolation, authorization, and secret redaction.
7. Run integration tests and a real ZenithMC session before production rollout.

## 10. Explicit non-goals

- No plaintext password viewing by admin.
- No password or Minecraft `/login` secret in GitHub Pages.
- No IP address or province as proof of account ownership.
- No activation code with admin or account-management privileges.
- No claim of “100% security”; security requires layered controls, testing, monitoring, and maintenance.
