# users-auth

**Purpose:** who is signed in and what they may open.

**Key files** (`src/`)
- `context/AuthContext.jsx` — `useAuth()`: `appUser`, `isAdmin` (admin or super admin),
  `isSuperAdmin`, `isViewer`, `isChampion`, `isParticipant`, `hasPermission(key)`, `logout`
- `constants/roles.js` — `USER_ROLES`, `ROLE_PERMISSIONS`, `getPermissionsByRole`
- `routes/ProtectedRoute.jsx` — props `permission`, `adminOnly`, `superAdminOnly`, `championOnly`,
  `participantOnly`
- `pages/Login.jsx`, `pages/users/{AllUsers,UserProfile}.jsx`, `pages/system/*`
- `services/userService.js`, `services/impersonationService.js` ("Log in as", opens `/session`)

**Sign-in resolution:** @brac.net -> `users/{uid}` (created as pending if missing);
otherwise `champions_pool/{uid}`, then `participants/{uid}`, else signed out.

**Server:** `/api/users/*`, `/api/impersonation/{start,redeem}`

**Gotchas**
- `users.permissions` is a snapshot. Web `hasPermission` falls back to the role default for a missing
  key; the server's `requirePermission` reads only the stored map.
- Super admin bypasses permission checks.
- A YC passes `!isViewer`, so never use that alone to gate an admin-only button.
