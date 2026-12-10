# selection-fgd

**Purpose:** FGD (focus group) selection of participants.

**Key files** (`src/`)
- `services/fgdRoundPlanner.js` (pure planning: FIFO, pools) + `fgdRoundService.js` (`executeFgdRound`)
- `components/fgd/FGDGenerationPanel.jsx`
- `services/fgdService.js` (584 lines) — queries, schedule, status, `reassignParticipants`
- `pages/selection/fgd/` — `AllFGDs`, `CohortFGDs`, `FGDDetails` (824 lines), `AllRosters`,
  `RosterDetail`, `AllReassign`, `ReassignParticipants`
- `pages/selection/phoneCalls/*`, `components/phoneCalls/*`, `services/phoneCallService.js`
- `components/selection/ParticipantEvaluationModal.jsx`, `constants/evaluation.js`, `evaluationService.js`

**Collections:** `fgds`, `participants`, `participant_evaluations`, `participant_evaluation_history`,
`phone_calls`, `champions_pool`.

**Rules of the domain:** 3 evaluations per participant; average >= 65 Selected, >= 40 Waitlisted.
Rubric is versioned per FGD (v2 = 4 criteria). Phone call log is append-only.

**Depends on:** champions, users-auth, data-reports, cohorts.

**Gotchas**
- Evaluations are written only by the server (`/api/me/.../evaluate`).
- `constants/evaluation.js` is mirrored in the server; change both.
