# web-shared

**Purpose:** app shell and pieces every module uses.

**Key files** (under `src/`)
- `App.jsx` — every route, wrapped in `ProtectedRoute`
- `layouts/AdminLayout.jsx` (sidebar, approval badges), `layouts/PageContainer.jsx`
- `constants/` `routes.js`, `menuItems.js`, `collections.js`, `status.js`, `brand.js`
- `services/apiClient.js` — `apiClient.get/post/put/patch/delete(path, ..., {authenticated})`
- `realtime/useLive.js` — `useLiveCollection(key, queryFactory, mapFn, deps)`, `useLiveDocument`
- `hooks/useAsyncData.js` — `{loading, data, error, refresh}` for server fetches
- `context/AlertContext.jsx` — `showAlert(type, message)`
- `components/common/` — `ConfirmDialog`, `AlertToast`, `RichTextEditor`, EmptyState, Loading
- `utils/` — `firestoreBatch`, `csvUtils`, `phone`, `time`, `url`
- `pages/Admin.jsx` — staff dashboard

**Depends on:** firebase.js. **Used by:** everything.

**Gotchas**
- `App.jsx` declares some routes twice (FGD pages, `/admin/participants/:id`, `/access-denied`).
- Brand text comes from `constants/brand.js` ("BYP" + "MIS"); Login.jsx hardcodes it separately.
- Participant codes keep the `ANN-` prefix; champion codes `ANN-CH-`. Do not rename.
- `pages/Cohorts.jsx` is not imported by App.jsx (looks unused).
