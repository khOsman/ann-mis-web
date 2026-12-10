# classroom

**Purpose:** 10 sessions per cohort, opened one by one for each batch.

**Key files** (`src/`)
- Staff: `pages/classroom/ClassroomManagement.jsx` (Batches tab, Sessions tab, copy from cohort)
- Facilitator: `pages/champions/portal/{ChampionClassroom,ChampionClassroomBatch}.jsx`
- Participant: `pages/participants/portal/ParticipantClassroom.jsx`
- `components/classroom/{ClassSessionEditor,ClassroomBatchCard,SessionContent}.jsx`
- `services/classroomService.js` (`SESSION_COUNT`, `SEATS`, `safeUrl`, all API calls)

**Server:** `/api/classroom/*` (staff), `/api/champion/classroom/*`, `GET /api/participant/classroom`.

**Data:** `class_sessions/{cohortId}_{n}` (shared by Morning and Evening);
`batches.sessions_unlocked` (0-10, per batch), `facilitator_id`, `co_facilitator_id`.

**Rules of the domain:** one Facilitator + one Co-Facilitator per batch, first come first served.
Roster = approved batches of Active cohorts. A session needs a title before it can open. Only staff
close a session. Locked sessions send participants the title only. Managing: super admin, admin, YC.

**Gotchas**
- Champions and participants cannot read these collections directly; go through the server.
- Not built: attendance, per-session feedback. UI not yet checked visually in a browser.
