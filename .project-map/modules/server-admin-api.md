# server-admin-api

| Route | Who |
|---|---|
| `POST /api/champions/register`, `/:id/activate` | public |
| `POST /api/champions/:id/{approve,roles,reject,create-account,activate-member}` | permission `champions` |
| `PATCH /api/champions/:id`, `DELETE /api/champions/:id` | super admin |
| `POST /api/champions/:id/{assign-fgd,unassign-fgd}` | `selection` or `champions` |
| `POST /api/champions/fgd-change-requests/:id/resolve` | `champions` |
| `POST /api/users/:id/notify-access` | permission `users` |
| `DELETE /api/users/:id` | super admin |
| `POST /api/impersonation/start` | admin; `/redeem` takes a 60 s one-time code |
| `POST /api/participants/bulk-delete-auth` | super admin (max 200 ids) |

**Files:** `routes/{champions,users,impersonation,participants}.js`, `services/fgdAssignment.js`
(`FGD_ROSTER_CAP` = 3).

**Collections:** `champions_pool`, `counters`, `fgds`, `fgd_change_requests`, `users`,
`impersonation_sessions`, `participants`.
