# Yaad: security audit and Play Store release notes

Audit date: 10 December 2026. A backup of the code from before these changes is at
`C:\Personal\remainder-backup-before-audit-2026-12-10.tar.gz`.

## 1. What was wrong, and what is fixed

### Problems that would have blocked Play Store approval

| # | Problem | Fix |
|---|---------|-----|
| 1 | **"Delete Account" did not delete anything.** It only cleared the phone; all data stayed on the server. Google requires real in-app deletion. | `DELETE /users/me` (confirmed with the password) erases the user, their photo file and everything linked to them. |
| 2 | **"Forgot password?" was fake.** It showed "instructions have been sent" but sent nothing. | Real reset flow: emailed 6-digit code, 10-minute expiry, 5 tries, then sign-in. Every other device is signed out. |
| 3 | **No way to block or report people.** Shared reminders are user-to-user content, which Google's user-generated content policy says must be reportable and blockable. | Block and Report from the Friends tab, a Blocked People list in Profile, and a Reports queue in the admin panel. |
| 4 | Privacy policy said "email us to delete your account". | Policy and Terms rewritten to match what the app actually does. |
| 5 | No Android package name or version code. | `app.json`: `app.yaad.reminders`, versionCode 1, microphone permission removed, Android backup off. `eas.json` added. |

### Security holes

| Severity | Problem | Fix |
|----------|---------|-----|
| Critical | Admin seed default password `Admin@123456`. | No default; the seed refuses weak passwords. |
| Critical | No rate limits: passwords and 6-digit codes could be guessed without limit. | Per-IP and per-account limits on sign-in, signup, reset, search, friend requests, shared reminders and reports. Admin accounts lock for 15 minutes after 5 wrong passwords. |
| High | Admin tokens worked on user routes, and the same secret/format was used for both. | Separate token audiences (`app` / `admin`), HS256 pinned, issuer checked. |
| High | Tokens could not be revoked: a stolen token worked for 7 days, even after a password change. | Token versioning: password change, reset, "sign out everywhere", suspension and deletion kill old tokens immediately. |
| High | Email could be changed without proving the new address (account takeover path). | Email is read-only in the profile; changes go through support. |
| High | Uploads trusted the file name and type sent by the phone: an HTML page could be stored as a "photo". | File type is read from the bytes; only JPEG/PNG/WebP/HEIC are kept, under random names, served with `nosniff` and a locked-down content security policy. |
| Medium | Login took less time for unknown usernames, revealing who has an account. | Constant-time check against a dummy hash. |
| Medium | Sign-in token kept in plain AsyncStorage on the phone. | Stored in Android Keystore / iOS Keychain (`expo-secure-store`); old sessions are migrated. |
| Medium | Signing out left the previous account's alarms scheduled on the phone. | Sign-out, sign-in and deletion clear all scheduled notifications. |
| Medium | Expired or revoked sessions left the app stuck with failing requests. | Any 401 signs the user out with a clear message; suspended users see why. |
| Medium | Bad JSON, oversized amounts and huge uploads crashed requests with 500 errors. | Returned as clean 400/413 errors. |
| Low | Weak passwords (6 characters). | 8+ characters with a letter and a number (admins: 12+). |
| Low | Unlimited nudges and instant re-requests after a decline (harassment). | Nudge once per hour; wait 7 days after a declined friend request. |
| Low | Release builds could talk to the API over plain `http`. | Release builds refuse any API URL that is not `https://`. |
| Low | Admin session in `localStorage`, valid for 7 days. | Session storage (ends when the tab closes), 8-hour tokens. |

Also fixed: "Remember me" now works (off = session ends when the app closes), Expo packages were
aligned to SDK 58 (expo-doctor: 20/20 checks pass), and a baseline database migration was added.

## 2. New features

**App**
- Forgot password with emailed code.
- Profile → Password & Security: change password, sign out on all devices.
- Profile → Blocked People: see and unblock.
- Friends tab: ⋯ menu on friends and friend requests → Report (reason + details, optional block) or Block.
- Profile → Contact Support.
- Real account deletion, confirmed with username and password.

**Admin panel**
- Dashboard: new and active users this week, reminders this week, suspended users, open reports, a 14-day signups chart.
- Users: search by name, @username or email; filter by status; pages.
- User page: activity counts and reports about them; suspend (with reason), reactivate, sign out everywhere, delete. Reminder titles and notes are never shown to staff.
- Reports: open, resolved and dismissed queues, with notes.
- Activity log: every admin sign-in and change, with IP.
- Settings: change admin password, sign out of all admin sessions.

## 3. How it was verified

- 59 end-to-end API checks against a real server and database, all passing (signup, login, brute-force limits, blocking, reporting, uploads, password change/reset, token revocation, admin actions, account deletion). Test accounts were removed afterwards.
- Backend `tsc`, mobile `tsc`, admin `vite build`: no errors.
- Android bundle exported successfully (`expo export --platform android`).
- **Not done:** the app was not run on a phone and the admin pages were not opened in a browser. Click through them before release.

## 4. What you must do before publishing

1. **Change your local admin password now.** The existing admin was probably created with the old default:
   `ADMIN_EMAIL=admin@yaad.app ADMIN_PASSWORD='<strong password>' npm run db:seed` (in `backend/`).
2. **Confirm the package name** `app.yaad.reminders` in `Frontend/app.json`. It can never change after the first upload.
3. **Replace the placeholder emails** `support@yaad.app` and `privacy@yaad.app` (in `Frontend/src/constants/legal.ts` and `ProfileScreen.tsx`) with addresses you actually read, unless you own `yaad.app`.
4. **Production server** (see `backend/.env.example`):
   - New random `JWT_SECRET` (48+ characters). Existing users will need to sign in once more after this update anyway, because the token format changed.
   - Real SMTP settings (the API will not start in production without them).
   - `TRUST_PROXY=1` if behind a proxy or load balancer; `CORS_ORIGINS` set to your admin panel's https address only.
   - HTTPS in front of the API.
   - `npm run build && npm run db:deploy && npm start`.
   - A persistent disk for `UPLOAD_DIR`, and database backups.
5. **App build**: set `EXPO_PUBLIC_API_URL=https://<your-api>/api/v1` as an EAS environment variable for the `production` environment, then `npx eas-cli@latest build -p android --profile production`.
6. **Play Console**
   - Host the privacy policy at a public URL and enter it.
   - Data deletion: point to "Profile → Delete account" plus the email fallback.
   - Data safety form: collected = name, email, user ID, photos (optional), app activity (reminders), user-generated content; encrypted in transit; users can request deletion; not shared or sold.
   - Content rating questionnaire: the app lets users communicate (shared reminders) and has block/report.
   - Release to the **Internal testing** track first (that is what `eas.json` submits to).

## 5. Known limits and next steps

- **Rate limits are kept in memory.** That is correct for one API server. If you run several, move them to Redis.
- **Friends' reminders only arrive while the app is running.** There are no server push notifications yet. Adding Expo push notifications is the most valuable next feature for this app.
- **Paid plans:** if you sell Pro/Family inside the app, Google requires Google Play Billing for digital subscriptions. Payment links to other processors are not allowed for this.
- **Alarms may be late by a few minutes on Android** in battery-saving mode, because the app does not use exact alarms. Exact alarms need extra Play Console approval and are only allowed for alarm-clock and calendar apps.
- Some `npm audit` warnings remain in the Prisma and Expo command-line tools (not shipped in the app); their only "fixes" are downgrades. Re-check after the next Expo/Prisma release.
- 30+ lint errors that were already in the existing screens (mostly `setState` inside effects) are unchanged; they are code-quality issues, not security issues.

## Later fix: UPI "Pay" button removed

The reminder details sheet had a "Pay ₹X via UPI" button that opened UPI with a hard-coded payee (`bills@okhdfcbank`). Every payment would have gone to that one account, not to the user's real biller. The button is removed and the amount now shows as a plain row. To bring payments back, let the user save the payee's UPI ID on the reminder and confirm it before the UPI app opens.
