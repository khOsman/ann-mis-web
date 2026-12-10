# champions

**Purpose:** volunteers/staff helpers (Champions Pool) and their portal.

**Key files** (`src/`)
- Staff: `pages/champions/{AllChampions,ChampionProfile,SelectionCommittee}.jsx`
- Public: `pages/champions/{ChampionRegistration,ChampionActivateAccount}.jsx`
- Portal: `pages/champions/ChampionHome.jsx`, `pages/champions/portal/*` (FGDs, evaluation, rosters,
  phone calls, profile, projects; classroom pages belong to the classroom module)
- `layouts/ChampionLayout.jsx`, `constants/champions.js` (`getChampionRoles`)
- `services/championsService.js` (staff actions), `championPortalService.js` (own actions)

**Server:** `/api/champions/*`, `/api/me/*`.

**Collections:** `champions_pool`, `fgd_change_requests`.

**Depends on:** users-auth, selection-fgd.

**Gotchas**
- Champion Auth uid = `champions_pool` doc id.
- Active means both `member_status` and `account_status` are "Active".
- Projects pages and parts of ChampionHome use mock data (`constants/mockMentorData.js`).
