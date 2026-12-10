# firestore-rules (`firestore.rules`)

Helpers: `isActiveUser`, `isAdmin`, `isSuperAdmin`, `isYouthCoordinator`, `isProgrammeHead`,
`isActiveChampion`, `isSelectionUser` (staff or champion). Collections not listed are server only.

| Collection | Read | Write | Delete |
|---|---|---|---|
| users | self / active staff | super admin | super admin |
| cohorts | get: anyone | admin; YC own drafts; PH decides | super admin; YC own draft |
| forms | anyone | admin | super admin |
| form_fields | anyone | admin | admin |
| form_responses | selection users | create anyone | super admin |
| participants | selection users / self | create: admin, or anyone as a new applicant; update: super admin + narrow clauses | super admin |
| batches | staff; ENROLLED participant (approved, own cohort) | admin/YC; PH decides | super admin; admin or owner YC if never approved |
| assessment_results | admin, YC, PH | server | super admin |
| class_sessions | active staff | server | super admin |
| enrollment_bulk_updates | active staff | create: admin, YC | super admin |
| fgds, databases, data_points | selection users | admin | super admin |
| champions_pool | admin / self | admin | super admin |
| participant_evaluations | admin, champion | server | admin |
| phone_calls | staff / named caller | create only | admin |
| registration_emails | get: anyone | create anyone | admin |
| audit_log | admin | server | - |

**Gotchas**
- A new field in `participantEntity.js` must be added to `isNewRegistration()` or public
  registration is refused.
- Not live until the user runs `firebase deploy --only firestore:rules`.
- Anonymous cohort/form updates are limited to exact +1 counters.
- Test with the emulator: seed over REST with `Authorization: Bearer owner`, then use the client SDK.
