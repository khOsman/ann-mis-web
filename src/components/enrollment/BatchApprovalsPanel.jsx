import { useMemo } from "react";
import CohortApprovalBadge from "../cohorts/CohortApprovalBadge";
import BatchApprovalActions from "./BatchApprovalActions";
import { useLiveCollection } from "../../realtime/useLive";
import { allBatchesQuery, batchApprovalStatus } from "../../services/batchService";
import { COHORT_APPROVAL_STATUS as STATUS } from "../../constants/cohortApproval";

const mapDoc = (doc) => ({ ...doc.data(), id: doc.id });
const millis = (value) => value?.toMillis?.() ?? 0;

const scheduleText = (batch) =>
  [batch.session_days, batch.start_time ? `${batch.start_time}${batch.end_time ? ` to ${batch.end_time}` : ""}` : ""]
    .filter(Boolean)
    .join(" · ") || "-";

// The Programme Head's batch inbox: batches submitted for approval, and the
// ones already decided.
export default function BatchApprovalsPanel({ tab }) {
  const { data: batches, loading } = useLiveCollection("batches:all", allBatchesQuery, mapDoc, []);

  const { pending, decided } = useMemo(() => {
    // Batches created with their cohort are decided with it (Cohorts tab).
    const live = batches.filter(
      (batch) => batch.is_deleted !== true && batch.in_cohort_package !== true
    );

    return {
      pending: live
        .filter((batch) => batchApprovalStatus(batch) === STATUS.PENDING)
        .sort((a, b) => millis(a.approval_requested_at) - millis(b.approval_requested_at)),
      decided: live
        .filter((batch) => batch.approval_decided_at)
        .sort((a, b) => millis(b.approval_decided_at) - millis(a.approval_decided_at)),
    };
  }, [batches]);

  const list = tab === "pending" ? pending : decided;

  if (loading) return <p className="text-gray-500">Loading...</p>;

  if (list.length === 0) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-gray-500">
        {tab === "pending" ? "No batches are waiting for approval." : "No batch decisions have been made yet."}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {list.map((batch) => (
        <div key={batch.id} className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">
                {batch.name}{" "}
                <span className="text-gray-400 font-semibold">
                  ({batch.cohort_code} - {batch.cohort_name})
                </span>
              </h3>
              <p className="text-sm text-gray-500 mt-1">Requested by {batch.approval_requested_by_name || batch.approval_requested_by_email || "-"}</p>
            </div>
            <CohortApprovalBadge cohort={batch} />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-gray-500">Starts</p>
              <p className="font-semibold">{batch.start_date || "-"}</p>
            </div>
            <div>
              <p className="text-gray-500">Schedule</p>
              <p className="font-semibold">{scheduleText(batch)}</p>
            </div>
            <div>
              <p className="text-gray-500">Venue / link</p>
              <p className="font-semibold break-all">{batch.venue || "-"}</p>
            </div>
            <div>
              <p className="text-gray-500">Seats</p>
              <p className="font-semibold">{Number(batch.enrolled_count) || 0} / {batch.capacity || 0}</p>
            </div>
          </div>

          {tab === "decided" && batch.approval_remarks && (
            <div className="rounded-xl bg-gray-50 border border-gray-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Remarks</p>
              <p className="mt-1 text-sm text-gray-800 whitespace-pre-wrap">{batch.approval_remarks}</p>
            </div>
          )}

          {tab === "pending" && <BatchApprovalActions batch={batch} only="decide" />}
        </div>
      ))}
    </div>
  );
}
