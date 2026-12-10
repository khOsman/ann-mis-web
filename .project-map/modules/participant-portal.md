# participant-portal

**Purpose:** gamified journey for an enrolled participant.

**Key files** (`src/`)
- `pages/participants/portal/` — `ParticipantDashboard` (quest map), `ParticipantBatch`,
  `ParticipantPreAssessment`, `ParticipantAchievements`
- `layouts/ParticipantLayout.jsx`, `components/participants/{QuestCelebration,CertificateTemplate}.jsx`
- `services/journeyProgress.js` — `computeJourney`, `MILESTONES`
- `services/participantQuestService.js` — assessment progress/save, `chooseBatch`,
  `assignBatchToParticipant` (staff)
- `constants/assessment.js` (questions), `services/assessmentService.js` (staff results query)
- `services/certificateService.js`

**Server:** `/api/participant/{assessment,batch,classroom}`, `/api/batches/assign`.

**Gotchas**
- The answer key exists only in the server's `constants/assessment.js`.
- Classroom unlocks when the participant has a batch AND finished the pre-assessment.
- `assessment_results` readable by YC, Programme Head, admin, super admin only.
- Answer key not yet confirmed by the user (especially Q4 and Q20).
