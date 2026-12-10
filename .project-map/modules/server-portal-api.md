# server-portal-api

| Route | Who |
|---|---|
| `PATCH /api/me/profile` | active champion |
| `POST /api/me/fgds/:fgdId/{request-change,book}` | active champion |
| `POST /api/me/participants/:id/{attendance,evaluate}` | active champion (assigned FGD) |
| `GET,POST /api/participant/assessment` | participant |
| `POST /api/participant/batch` | participant (choose batch, seat transaction) |
| `GET /api/participant/classroom` | participant, unlocked |
| `POST /api/batches/assign` | staff |
| `PUT /api/classroom/cohorts/:cohortId/sessions/:n`, `POST .../sessions/copy` | super admin, admin, YC |
| `POST /api/classroom/batches/:id/{facilitators,facilitators/remove,sessions}` | same |
| `GET /api/champion/classroom/batches[/:id]`, `POST .../:id/{join,leave,sessions}` | champion |

**Files:** `routes/{championPortal,participantPortal,batches,classroom,championClassroom}.js`,
`services/{classroom,participantQuests}.js`.

**Gotchas**
- Seats, session counters and batch seats change inside Firestore transactions.
- `evaluate` also recalculates the participant's selection status.
