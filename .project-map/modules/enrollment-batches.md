# enrollment-batches

**Purpose:** mark who enrolled; group them into class batches.

**Key files** (`src/`)
- `pages/enrollment/EnrollmentBulkUpdate.jsx` + `services/enrollmentBulkService.js` (CSV/Excel;
  logs to `enrollment_bulk_updates`)
- `pages/enrollment/BatchManagement.jsx`, `ParticipantProgress.jsx`
- `services/batchService.js` — build/validate/create/update/delete, submit/withdraw/decide
- `components/enrollment/` — `BatchFormFields` (name Morning/Evening; class day from start date),
  `BatchRowsEditor`, `BatchSummaryList`, `BatchApprovalActions`, `BatchApprovalsPanel`

**Collections:** `batches`, `participants`, `enrollment_bulk_updates`.

**Batch lifecycle:** Not Submitted -> Pending Approval -> Approved | Changes Requested | Rejected.
After approval only capacity may be raised.

**Depends on:** cohorts, participant-portal, users-auth, data-reports.

**Gotchas**
- `enrolled_count`, `sessions_unlocked`, facilitator fields are server-written only.
- Delete: never-approved, 0 enrolled; admin any, YC only own.
- One class day per batch.
