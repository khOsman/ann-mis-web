# server-core (`D:\BYP\ann-mis-server`)

**Key files**
- `index.js` — CORS (`FRONTEND_ORIGINS`), mounts routers, `/health`
- `firebaseAdmin.js` — exports `auth`, `db`; uses emulators when their env vars are set
- `middleware/auth.js` — `requireAuth`, `loadCallerProfile` (@brac.net, active),
  `requirePermission`, `requireAnyPermission`, `requireAdmin`, `requireSuperAdmin`,
  `requireParticipant`, `requireActiveChampion`
- `email.js` — Brevo: champion activation, access update, FGD assignment
- `tokens.js` — activation tokens
- `constants/` — `collections`, `champions`, `classroom`, `evaluation`, `assessment` (answer key)

**Gotchas**
- Viewer is rejected by every `requirePermission` route.
- Impersonated requests are logged to `audit_log`.
- Use modular imports (`firebase-admin/firestore`), not `admin.firestore()`.
- `.env.example` and `BI_FEED.md` mention Render. A move to Vercel was discussed and postponed.
