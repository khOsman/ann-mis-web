import CohortApprovalBadge from "../cohorts/CohortApprovalBadge";

const scheduleText = (batch) =>
  [
    batch.session_days,
    batch.start_time ? `${batch.start_time}${batch.end_time ? ` to ${batch.end_time}` : ""}` : "",
  ]
    .filter(Boolean)
    .join(" · ") || "-";

// A read-only list of a cohort's batches, used in the Programme Head's
// approval card and on the cohort page. `children(batch)` can add buttons.
export default function BatchSummaryList({ batches, showStatus = false, children }) {
  const sorted = [...batches].sort((a, b) =>
    String(a.start_date || "").localeCompare(String(b.start_date || ""))
  );

  if (sorted.length === 0) {
    return <p className="text-sm text-gray-500">No batches yet.</p>;
  }

  return (
    <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200">
      {sorted.map((batch) => (
        <li key={batch.id} className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <p className="font-semibold text-[var(--ann-text-dark)]">{batch.name}</p>
            <p className="mt-0.5 text-xs text-gray-500">
              Starts {batch.start_date || "-"} · {scheduleText(batch)} · {batch.capacity || 0} seats
            </p>
            {batch.venue && <p className="mt-0.5 break-all text-xs text-gray-500">{batch.venue}</p>}
          </div>

          <div className="flex items-center gap-2">
            {showStatus && <CohortApprovalBadge cohort={batch} />}
            {children?.(batch)}
          </div>
        </li>
      ))}
    </ul>
  );
}
