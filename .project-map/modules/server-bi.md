# server-bi

**Purpose:** read-only Power BI feed. File `routes/bi.js`; docs `BI_FEED.md`.

**Endpoints** (header `X-API-Key` = `BI_API_KEY`; disabled if unset)
- `GET /api/bi/:table` — `cohorts`, `participants`, `fgds`, `evaluations`, `champions` (CSV, or
  `?format=json`; `?refresh=1` skips cache)
- `GET /api/bi/raw`, `GET /api/bi/raw/:collection`

**Gotchas**
- De-identified unless `BI_INCLUDE_PII=true` (raw feed).
- In-memory cache, `BI_CACHE_SECONDS` default 600.
- `batches`, `class_sessions` coverage in the raw feed: not checked.
