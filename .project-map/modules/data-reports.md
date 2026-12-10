# data-reports

**Purpose:** canonical data fields and reporting/export.

**Key files** (`src/`)
- `pages/database/{AllDatabases,DatabaseDetail}.jsx`
- `services/{databaseService,dataPointService,dataPointColumns,dataFieldBackfillService}.js`
- `pages/reports/{ReportsDashboard,CustomReportBuilder}.jsx` (builder 868 lines)
- `services/{reportDatasets,reportService,exportService}.js`
- `constants/{reportColumns,reportFilters}.js`

**Collections:** `databases`, `data_points`; reads participants, form_fields, form_responses, fgds.

**Depends on:** users-auth, forms-registration, selection-fgd, champions.

**Gotchas**
- Form fields carry their data-point mapping denormalized.
- `SYSTEM_DATA_POINTS` / `is_system` entries cannot be deleted from the UI.
- Rules: database/data point delete is super admin only (the button also shows to admin).
- Bengali PDF export uses an embedded Noto Sans Bengali font.
