# BYP MIS (formerly ANN MIS) — project map

Management system for a youth programme: public registration -> FGD selection (phone confirmation,
3-evaluator scoring) -> enrollment -> batch choice + pre-assessment -> 10-session classroom ->
(planned: project groups, mentors, Pitch Day).

## Repos
| Part | Path | Git | Deploys from `main` to |
|---|---|---|---|
| Web (this repo) | `D:\BYP\ann-mis-web` | khOsman | Cloudflare Pages |
| API server | `D:\BYP\ann-mis-server` | khOsman/ANN-Server | Render |
| Firestore rules | `firestore.rules` (web repo) | | `firebase deploy --only firestore:rules` (user runs it) |

Firebase project: `ann-data-warehouse` (Firestore + Auth).

## Stack
- Web: React 19, Vite 8, react-router 7, Tailwind 4, Firebase JS SDK 12. JavaScript, no TypeScript.
  Also tiptap, dnd-kit, jspdf, html2canvas, papaparse, xlsx (vendored tarball in `vendor/`).
- Server: Node ESM, Express 5, firebase-admin 14. Email via Brevo HTTP API.

## Commands
| What | Command |
|---|---|
| Web dev / build / lint | `npm run dev` / `npm run build` / `npm run lint` |
| Server dev | `npm run dev` (in server repo, port 8080) |
| Emulators + test script | `firebase emulators:exec --only firestore,auth --project demo-ann "node <script>"` (ports 8085, 9099) |

No test suite exists. Checks are done with throwaway emulator scripts plus build and lint.

## Env vars (names only)
- Web: `VITE_API_BASE_URL`
- Server: `FIREBASE_SERVICE_ACCOUNT_JSON`, `FRONTEND_ORIGINS`, `FRONTEND_URL`, `BREVO_API_KEY`,
  `BREVO_SENDER_EMAIL`, `BREVO_SENDER_NAME`, `BI_API_KEY`, `BI_CACHE_SECONDS`, `BI_INCLUDE_PII`, `PORT`

## Entry points
- Web: `src/main.jsx` -> `src/App.jsx` (all routes). Paths in `src/constants/routes.js`,
  sidebar in `src/constants/menuItems.js`, collection names in `src/constants/collections.js`.
- Server: `index.js` (mounts every router).

## Module index (notes in `modules/`)
| Module | What it owns | Size |
|---|---|---|
| [web-shared](modules/web-shared.md) | App shell, layouts, common components, realtime hooks, API client | 34 files |
| [users-auth](modules/users-auth.md) | Sign-in, roles, permissions, route guard, "Log in as" | 18 |
| [cohorts](modules/cohorts.md) | Cohort CRUD, approval workflow, cohort deletion | 27 |
| [forms-registration](modules/forms-registration.md) | Form builder, public registration, email locks | 17 |
| [participants](modules/participants.md) | Participant list/profile, imports, duplicate + hard delete | 14 |
| [selection-fgd](modules/selection-fgd.md) | FGD generation, evaluation, rosters, phone calls, reassign | 33 |
| [champions](modules/champions.md) | Champions pool, champion portal | 28 |
| [enrollment-batches](modules/enrollment-batches.md) | Bulk enrollment status, batches and their approval | 10 |
| [classroom](modules/classroom.md) | 10 sessions per cohort, facilitator seats, unlocking | 8 |
| [participant-portal](modules/participant-portal.md) | Quest map, batch choice, pre-assessment, certificate | 12 |
| [data-reports](modules/data-reports.md) | Data-point registry, reports, exports | 18 |
| [firestore-rules](modules/firestore-rules.md) | Who can read/write/delete each collection | 1 |
| [server-core](modules/server-core.md) | Express app, auth middleware, email, tokens, constants | |
| [server-admin-api](modules/server-admin-api.md) | `/api/champions`, `/api/users`, `/api/impersonation`, `/api/participants` | |
| [server-portal-api](modules/server-portal-api.md) | `/api/me`, `/api/participant`, `/api/batches`, `/api/classroom` | |
| [server-bi](modules/server-bi.md) | `/api/bi` Power BI feed | |

## Dependency graph (web, main edges; everything also uses web-shared)
```
users-auth          -> champions
cohorts             -> enrollment-batches, users-auth, forms-registration, participants
forms-registration  -> cohorts, participants, data-reports, users-auth
participants        -> forms-registration, selection-fgd, users-auth
selection-fgd       -> users-auth, champions, data-reports, cohorts
champions           -> users-auth, selection-fgd
enrollment-batches  -> cohorts, participant-portal, users-auth, data-reports
classroom           -> champions, participant-portal, enrollment-batches, cohorts, users-auth
participant-portal  -> users-auth, enrollment-batches
data-reports        -> users-auth, forms-registration, selection-fgd, champions
web-shared (App, menu) -> all
```
Web -> server: through `src/services/apiClient.js` only. Web -> Firestore: directly for most staff CRUD.

## Roles
- Staff (`users/{uid}`, @brac.net): `super_admin`, `admin`, `youth_coordinator` (YC), `programme_head`,
  `viewer`, `pending`.
- Champions (`champions_pool/{uid}`): selection committee, facilitator, co_facilitator, mentor, YCN.
- Participants (`participants/{uid}`): sign in only through staff "Log in as" today.

## Collections
`users`, `cohorts`, `forms`, `form_fields`, `form_responses`, `registration_emails`, `participants`,
`fgds`, `participant_evaluations`, `participant_evaluation_history`, `phone_calls`,
`champions_pool`, `fgd_change_requests`, `batches`, `class_sessions`, `assessment_results`,
`enrollment_bulk_updates`, `databases`, `data_points`; server only: `counters`,
`impersonation_sessions`, `audit_log`.

## Conventions
- Branches: commit and push to `Dev` freely. Merge to `main` (production) only when the user says
  "merge": `git merge --no-ff Dev`, push, switch back to `Dev`.
- The user deploys `firestore.rules`; remind them whenever rules change.
- Pages call `services/*`; services own Firestore queries and API calls; `hooks/*` wrap live queries.
- A permission change usually needs 3 places: `constants/roles.js`, `firestore.rules`, server middleware.
- Constants mirrored in both repos (change together): `evaluation.js`, `assessment.js` (answer key
  server only), `champions.js`, classroom constants, `collections.js`.
- Files are CRLF. Scripted edits must keep line endings.
- Lint rule `react-hooks/set-state-in-effect` is on: load server data with `hooks/useAsyncData.js`.
  `FormBuilder.jsx` and `EditForm.jsx` have 5 older lint errors.
