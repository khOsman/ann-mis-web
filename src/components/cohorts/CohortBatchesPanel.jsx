import { useState } from "react";
import { Link } from "react-router-dom";
import { auth } from "../../firebase";
import ConfirmDialog from "../common/ConfirmDialog";
import BatchFormFields from "../enrollment/BatchFormFields";
import BatchSummaryList from "../enrollment/BatchSummaryList";
import { useAlert } from "../../context/AlertContext";
import { useAuth } from "../../context/AuthContext";
import { useLiveCollection } from "../../realtime/useLive";
import { ROUTES } from "../../constants/routes";
import {
  COHORT_APPROVAL_STATUS,
  getCohortApprovalStatus,
  isCohortEditableByRequester,
} from "../../constants/cohortApproval";
import {
  BLANK_BATCH_FORM,

  batchToForm,
  batchesByCohortQuery,
  createBatch,
  deleteBatch,
  isBatchEditable,
  updateBatch,
  validateBatch,
} from "../../services/batchService";

const mapDoc = (doc) => ({ ...doc.data(), id: doc.id });

// The batches that go to the Programme Head together with this cohort. While
// the cohort is a draft (or sent back for changes) its owner adds, edits and
// removes batches here; after that the list is read-only. Batches added to an
// approved cohort later are managed under Enrollment > Batches.
export default function CohortBatchesPanel({ cohort }) {
  const { showAlert } = useAlert();
  const { isAdmin, isSuperAdmin, hasPermission } = useAuth();

  const { data: batches, loading } = useLiveCollection(
    `batches:cohort:${cohort.id}`,
    () => batchesByCohortQuery(cohort.id),
    mapDoc,
    [cohort.id]
  );

  const [editing, setEditing] = useState(null); // null | "new" | batch
  const [form, setForm] = useState(BLANK_BATCH_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const live = batches.filter((batch) => batch.is_deleted !== true);
  const status = getCohortApprovalStatus(cohort);
  const myEmail = auth.currentUser?.email || "";

  const canEdit =
    hasPermission("batchManage") &&
    isCohortEditableByRequester(cohort) &&
    (isAdmin || isSuperAdmin || cohort.created_by_email === myEmail);

  const canManageLater =
    hasPermission("batchManage") && status === COHORT_APPROVAL_STATUS.APPROVED;

  if (!canEdit && !loading && live.length === 0 && !canManageLater) return null;

  const openNew = () => {
    setForm(BLANK_BATCH_FORM);
    setEditing("new");
  };

  const openEdit = (batch) => {
    setForm(batchToForm(batch));
    setEditing(batch);
  };

  const handleSave = async () => {
    const others = live.filter((item) => item.id !== editing?.id);
    const problem = validateBatch(form, others);

    if (problem) {
      showAlert("warning", problem);
      return;
    }

    setSaving(true);

    try {
      if (editing === "new") {
        await createBatch({ cohort, form, user: auth.currentUser, inCohortPackage: true });
        showAlert("success", "Batch added.");
      } else {
        await updateBatch({ batchId: editing.id, form, user: auth.currentUser });
        showAlert("success", "Batch updated.");
      }

      setEditing(null);
    } catch (error) {
      console.error("Failed to save batch:", error);
      showAlert("error", error.message || "Failed to save the batch.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    try {
      await deleteBatch(deleteTarget);
      showAlert("success", "Batch removed.");
    } catch (error) {
      showAlert("error", error.message || "Failed to remove the batch.");
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Batches</h3>
          <p className="mt-1 text-sm text-gray-500">
            {canEdit
              ? "These go to the Programme Head together with the cohort. Add at least one before you submit."
              : "Approved together with the cohort. Participants of this cohort choose from the approved batches."}
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openNew}
            className="px-4 py-2.5 rounded-xl bg-[var(--ann-pink)] text-white text-sm font-semibold hover:opacity-90"
          >
            + Add Batch
          </button>
        )}

        {canManageLater && (
          <Link
            to={ROUTES.enrollmentBatches}
            className="px-4 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]"
          >
            Manage batches
          </Link>
        )}
      </div>

      {loading ? (
        <p className="text-sm text-gray-500">Loading batches...</p>
      ) : (
        <BatchSummaryList batches={live} showStatus={!canEdit}>
          {(batch) =>
            canEdit && isBatchEditable(batch) ? (
              <>
                <button
                  type="button"
                  onClick={() => openEdit(batch)}
                  className="px-3 py-2 rounded-lg border border-gray-300 text-gray-700 text-xs font-semibold hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(batch)}
                  className="px-3 py-2 rounded-lg border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50"
                >
                  Remove
                </button>
              </>
            ) : null
          }
        </BatchSummaryList>
      )}

      {canEdit && !loading && live.length === 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          This cohort has no batches yet, so it cannot be submitted for approval.
        </p>
      )}

      {editing && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-gray-100 p-6">
            <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">
              {editing === "new" ? "Add a batch" : `Edit ${editing.name}`}
            </h3>
            <p className="text-sm text-gray-500 mt-1">
              {cohort.cohort_code} - {cohort.cohort_name}
            </p>

            <div className="mt-5">
              <BatchFormFields
                form={form}
                onChange={(name, value) => setForm((prev) => ({ ...prev, [name]: value }))}
              />
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={saving}
                onClick={() => setEditing(null)}
                className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:border-gray-400 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="px-5 py-2.5 rounded-xl bg-[var(--ann-pink)] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save batch"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove this batch?"
        message={deleteTarget ? `${deleteTarget.name} will be removed from this cohort.` : ""}
        confirmText="Remove"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
