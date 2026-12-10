# participants

**Purpose:** participant records, imports, cleanup.

**Key files** (`src/`)
- `pages/participants/` — `AllParticipants`, `ParticipantProfile`, `BulkImportParticipants` (super admin)
- `components/cohorts/ParticipantImportBox.jsx` — CSV import on a cohort page (admin)
- `services/googleFormImportService.js` (718 lines) — parse, preview, `runImport`
- `services/participantImportService.js` + `builders/participantImportBuilder.js`
- `services/participantService.js` — queries, `updateParticipant`, duplicate detection
- `services/participantDeletionService.js` — `previewParticipantDelete`, `hardDeleteParticipants`

**Server:** `POST /api/participants/bulk-delete-auth` (super admin).

**Collections:** `participants`, `form_responses`, plus related cleanup.

**Status fields on a participant:** `selection_status`, `enrollment_status`, `graduation_status`
(values in `constants/status.js`), `fgd_*`, `batch_id`, `classroom_unlocked`.

**Gotchas**
- Rules: participant updates are super admin only, except narrow field lists for admin (reassign)
  and admin/YC (enrollment status of Selected participants).
- `registered_at` order drives FIFO FGD generation.
