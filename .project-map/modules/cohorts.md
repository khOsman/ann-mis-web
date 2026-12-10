# cohorts

**Purpose:** cohorts, their approval by the Programme Head, and deletion.

**Key files** (`src/`)
- `pages/cohorts/` — `AllCohorts` (archive, delete, YC "Delete draft"), `CreateCohort` (cohort +
  batches), `EditCohort`, `CohortDetails` (stats, import, participant delete), `CohortApprovals`,
  `AddParticipant` (manual entry)
- `components/cohorts/` — approval panel/actions/badge, `CohortBatchesPanel`, `CohortJourney`
- `constants/cohortApproval.js` — statuses, `canEditCohort`, `canDeleteDraftCohort`
- `services/cohortPackageService.js` — `createCohortWithBatches`, `submit/withdraw/decideCohortPackage`,
  `deleteDraftCohort`
- `services/cohortApprovalService.js`, `cohortService.js` (`archiveCohort` is soft)
- `services/cohortDataDeletionService.js` — `deleteAllCohortData`, `deleteCohortCompletely`

**Flow:** Draft/Not Submitted -> Pending Approval -> Approved (becomes Active) | Changes Requested |
Rejected. Cohort and batches move in one writeBatch; `in_cohort_package` marks those batches.

**Collections:** `cohorts`, `batches`; deletion also touches participants, forms, fgds, phone_calls.

**Depends on:** enrollment-batches, forms-registration, participants, data-reports, selection-fgd.

**Gotchas**
- A cohort with no `approval_status` counts as Approved (pre-workflow data).
- `deleteCohortCompletely` also removes batches, class_sessions, assessment_results and
  enrollment_bulk_updates. `deleteAllCohortData` (reset, keeps the cohort) leaves those four.
- Editing a draft cohort's code/name leaves the copies on its batches stale.
- Delete: super admin any cohort; YC only own never-approved Draft with 0 registrations and no form.
