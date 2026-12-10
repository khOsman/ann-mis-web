# forms-registration

**Purpose:** build registration forms and take public registrations.

**Key files** (`src/`)
- `pages/forms/` — `AllForms`, `CreateForm`, `EditForm`, `FormBuilder` (1448 lines; read in parts)
- `pages/public/PublicForm.jsx` — route `/form/:slug`, no sign-in
- `components/forms/` — `DynamicFormFields`, `RegistrationSuccess`; `constants/fieldTypes.js`
- `services/publicRegistrationService.js` — `submitPublicRegistration` (transaction; mints
  participant code; also used by manual entry)
- `services/emailLockService.js` — one registration per (cohort, email), `registration_emails`
- `services/formService.js` — slug, `cloneForm`, update

**Collections:** `forms`, `form_fields`, `form_responses`, `registration_emails`, `participants`.

**Depends on:** cohorts, participants, data-reports, users-auth.

**Gotchas**
- Anonymous writes are allowed only as exact +1 counter bumps (see firestore-rules). Adding a field
  to that transaction usually needs a rules change.
- Form create/edit/builder routes are `adminOnly`; delete buttons show only to admins.
- 5 pre-existing lint errors live in FormBuilder/EditForm.
