import { useState } from "react";
import { auth } from "../../firebase";
import { useAlert } from "../../context/AlertContext";
import { useAuth } from "../../context/AuthContext";
import {
  BATCH_DECISION,
  batchApprovalStatus,
  decideBatchApproval,
  submitBatchForApproval,
  withdrawBatchRequest,
} from "../../services/batchService";
import { COHORT_APPROVAL_STATUS as STATUS } from "../../constants/cohortApproval";

const DECISION_COPY = {
  [BATCH_DECISION.APPROVE]: {
    title: "Approve this batch?",
    body: "Enrolled participants of the cohort can then see it and choose a seat.",
    confirm: "Approve",
    label: "Remarks (optional)",
    required: false,
    button: "bg-green-600 hover:bg-green-700",
  },
  [BATCH_DECISION.CHANGES]: {
    title: "Request changes",
    body: "The batch goes back to the Youth Coordinator to edit and resubmit.",
    confirm: "Send back for changes",
    label: "What needs to change? (required)",
    required: true,
    button: "bg-orange-500 hover:bg-orange-600",
  },
  [BATCH_DECISION.REJECT]: {
    title: "Reject this batch",
    body: "The batch is rejected. A new batch would have to be created.",
    confirm: "Reject",
    label: "Reason for rejection (required)",
    required: true,
    button: "bg-red-600 hover:bg-red-700",
  },
};

// Buttons for what the signed-in user may do with one batch's approval:
//  * batchManage: submit / resubmit, and withdraw a pending request
//  * cohortApproval (Programme Head) or super admin: approve / request changes / reject
export default function BatchApprovalActions({ batch, compact = false, only = "all" }) {
  const { showAlert } = useAlert();
  const { hasPermission, isSuperAdmin } = useAuth();

  const [dialog, setDialog] = useState(null);
  const [remarks, setRemarks] = useState("");
  const [busy, setBusy] = useState(false);

  const status = batchApprovalStatus(batch);
  const canRequest = hasPermission("batchManage") && only !== "decide";
  const canDecide = (hasPermission("cohortApproval") || isSuperAdmin) && only !== "request";

  const run = async (task, message) => {
    setBusy(true);

    try {
      await task();
      showAlert("success", message);
      setDialog(null);
      setRemarks("");
    } catch (error) {
      console.error("Batch approval action failed:", error);
      showAlert("error", error.message || "Action failed.");
    } finally {
      setBusy(false);
    }
  };

  const base =
    "rounded-xl font-semibold disabled:opacity-50 " + (compact ? "px-3 py-2 text-xs" : "px-4 py-2.5 text-sm");
  const buttons = [];

  if (canRequest && (status === STATUS.NOT_SUBMITTED || status === STATUS.CHANGES_REQUESTED)) {
    buttons.push(
      <button
        key="submit"
        type="button"
        disabled={busy}
        onClick={() =>
          run(
            () => submitBatchForApproval({ batchId: batch.id, user: auth.currentUser }),
            "Submitted for approval."
          )
        }
        className={`${base} bg-[var(--ann-pink)] text-white hover:opacity-90`}
      >
        {status === STATUS.CHANGES_REQUESTED ? "Resubmit" : "Submit for Approval"}
      </button>
    );
  }

  if (canRequest && status === STATUS.PENDING) {
    buttons.push(
      <button
        key="withdraw"
        type="button"
        disabled={busy}
        onClick={() =>
          run(
            () => withdrawBatchRequest({ batchId: batch.id, user: auth.currentUser }),
            "Request withdrawn."
          )
        }
        className={`${base} border border-gray-300 text-gray-700 hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]`}
      >
        Withdraw
      </button>
    );
  }

  if (canDecide && status === STATUS.PENDING) {
    buttons.push(
      <button
        key="approve"
        type="button"
        disabled={busy}
        onClick={() => setDialog(BATCH_DECISION.APPROVE)}
        className={`${base} bg-green-600 text-white hover:bg-green-700`}
      >
        Approve
      </button>,
      <button
        key="changes"
        type="button"
        disabled={busy}
        onClick={() => setDialog(BATCH_DECISION.CHANGES)}
        className={`${base} border border-orange-300 text-orange-700 hover:bg-orange-50`}
      >
        Request Changes
      </button>,
      <button
        key="reject"
        type="button"
        disabled={busy}
        onClick={() => setDialog(BATCH_DECISION.REJECT)}
        className={`${base} border border-red-200 text-red-600 hover:bg-red-50`}
      >
        Reject
      </button>
    );
  }

  if (buttons.length === 0) return null;

  const copy = dialog ? DECISION_COPY[dialog] : null;

  return (
    <>
      <div className="flex flex-wrap gap-2">{buttons}</div>

      {copy && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-md rounded-3xl bg-white shadow-2xl border border-gray-100 p-6">
            <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">{copy.title}</h3>
            <p className="text-sm text-gray-600 mt-1">
              {batch.name} · {batch.cohort_code}
            </p>
            <p className="text-sm text-gray-500 mt-3">{copy.body}</p>

            <label className="block text-sm font-semibold text-gray-700 mt-5 mb-2">{copy.label}</label>
            <textarea
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              rows={4}
              maxLength={1000}
              className="w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--ann-pink)]"
              placeholder="Write your remarks here..."
            />

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDialog(null);
                  setRemarks("");
                }}
                className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:border-gray-400 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || (copy.required && !remarks.trim())}
                onClick={() =>
                  run(
                    () =>
                      decideBatchApproval({
                        batchId: batch.id,
                        decision: dialog,
                        remarks,
                        user: auth.currentUser,
                      }),
                    dialog === BATCH_DECISION.APPROVE
                      ? "Batch approved."
                      : dialog === BATCH_DECISION.CHANGES
                      ? "Sent back for changes."
                      : "Batch rejected."
                  )
                }
                className={`px-5 py-2.5 rounded-xl text-white text-sm font-semibold disabled:opacity-50 ${copy.button}`}
              >
                {busy ? "Saving..." : copy.confirm}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
