import { useMemo, useState } from "react";
import { auth } from "../../firebase";
import AdminLayout from "../../layouts/AdminLayout";
import PageContainer from "../../layouts/PageContainer";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import CohortApprovalBadge from "../../components/cohorts/CohortApprovalBadge";
import BatchApprovalActions from "../../components/enrollment/BatchApprovalActions";
import { useAlert } from "../../context/AlertContext";
import { useAuth } from "../../context/AuthContext";
import { useCohorts } from "../../hooks";
import { useLiveCollection } from "../../realtime/useLive";
import { COHORT_STATUS } from "../../constants/status";
import { COHORT_APPROVAL_STATUS as STATUS } from "../../constants/cohortApproval";
import {
  BATCH_CAPACITY_MAX,
  batchApprovalStatus,
  batchesByCohortQuery,
  createBatch,
  deleteBatch,
  isBatchEditable,
  raiseBatchCapacity,
  updateBatch,
  validateBatch,
} from "../../services/batchService";

const mapDoc = (doc) => ({ ...doc.data(), id: doc.id });

const BLANK_FORM = {
  name: "",
  start_date: "",
  session_days: "",
  start_time: "",
  end_time: "",
  venue: "",
  capacity: "",
};

const scheduleText = (batch) =>
  [
    batch.session_days,
    batch.start_time ? `${batch.start_time}${batch.end_time ? ` to ${batch.end_time}` : ""}` : "",
  ]
    .filter(Boolean)
    .join(" · ") || "-";

// Youth Coordinator / admin: create the batches of a cohort, submit them to
// the Programme Head, and watch the seats fill up. Participants only see a
// batch once it is approved.
export default function BatchManagement() {
  const { showAlert } = useAlert();
  const { isAdmin } = useAuth();
  const { data: cohorts, loading: loadingCohorts } = useCohorts();

  const [cohortId, setCohortId] = useState("");
  const [editing, setEditing] = useState(null); // null | "new" | batch
  const [form, setForm] = useState(BLANK_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [capacityTarget, setCapacityTarget] = useState(null);
  const [capacityText, setCapacityText] = useState("");

  const myEmail = auth.currentUser?.email || "";

  // Batches are for cohorts that are running (approved and Active).
  const activeCohorts = useMemo(
    () => cohorts.filter((cohort) => cohort.status === COHORT_STATUS.ACTIVE),
    [cohorts]
  );
  const cohort = activeCohorts.find((item) => item.id === cohortId) || null;

  const { data: batches, loading } = useLiveCollection(
    cohortId ? `batches:cohort:${cohortId}` : null,
    () => batchesByCohortQuery(cohortId),
    mapDoc,
    [cohortId]
  );

  const sorted = useMemo(
    () => [...batches].sort((a, b) => String(a.start_date || "").localeCompare(String(b.start_date || ""))),
    [batches]
  );

  const isOwner = (batch) => isAdmin || batch.created_by_email === myEmail;

  const openNew = () => {
    setForm(BLANK_FORM);
    setEditing("new");
  };

  const openEdit = (batch) => {
    setForm({
      name: batch.name || "",
      start_date: batch.start_date || "",
      session_days: batch.session_days || "",
      start_time: batch.start_time || "",
      end_time: batch.end_time || "",
      venue: batch.venue || "",
      capacity: String(batch.capacity || ""),
    });
    setEditing(batch);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    const others = batches.filter((item) => item.id !== editing?.id);
    const problem = validateBatch(form, others);

    if (problem) {
      showAlert("warning", problem);
      return;
    }

    setSaving(true);

    try {
      if (editing === "new") {
        await createBatch({ cohort, form, user: auth.currentUser });
        showAlert("success", "Batch created. Submit it for approval when it is ready.");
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
      showAlert("success", "Batch deleted.");
    } catch (error) {
      showAlert("error", error.message || "Failed to delete the batch.");
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleRaiseCapacity = async () => {
    try {
      await raiseBatchCapacity({ batch: capacityTarget, capacity: capacityText, user: auth.currentUser });
      showAlert("success", "Capacity updated.");
      setCapacityTarget(null);
    } catch (error) {
      showAlert("error", error.message || "Failed to update the capacity.");
    }
  };

  const field = "w-full border border-gray-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[var(--ann-pink)]";

  return (
    <AdminLayout title="Batches" subtitle="Create batches for a cohort and send them for approval">
      <PageContainer className="py-6 lg:py-8 space-y-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Choose the cohort</h3>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <select
              value={cohortId}
              onChange={(e) => setCohortId(e.target.value)}
              disabled={loadingCohorts}
              className="w-full max-w-xl border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:border-[var(--ann-pink)]"
            >
              <option value="">{loadingCohorts ? "Loading cohorts..." : "Select a cohort"}</option>
              {activeCohorts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.cohort_code} - {item.cohort_name}
                </option>
              ))}
            </select>

            {cohort && (
              <button
                type="button"
                onClick={openNew}
                className="px-5 py-3 rounded-xl bg-[var(--ann-pink)] text-white text-sm font-semibold hover:opacity-90"
              >
                + Create Batch
              </button>
            )}
          </div>
          <p className="text-sm text-gray-500 mt-3">
            A batch is a group of enrolled participants who attend class together. After the
            Programme Head approves it, enrolled participants of this cohort can see it and take
            a seat, first come first served.
          </p>
        </div>

        {cohortId &&
          (loading ? (
            <p className="text-gray-500">Loading batches...</p>
          ) : sorted.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-gray-500">
              No batches yet for this cohort.
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead className="bg-gray-50 text-gray-600">
                    <tr>
                      <th className="text-left px-5 py-4">Batch</th>
                      <th className="text-left px-5 py-4">Starts</th>
                      <th className="text-left px-5 py-4">Schedule</th>
                      <th className="text-left px-5 py-4">Venue / link</th>
                      <th className="text-left px-5 py-4">Seats</th>
                      <th className="text-left px-5 py-4">Approval</th>
                      <th className="text-left px-5 py-4">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sorted.map((batch) => {
                      const status = batchApprovalStatus(batch);
                      const taken = Number(batch.enrolled_count) || 0;
                      const capacity = Number(batch.capacity) || 0;

                      return (
                        <tr key={batch.id} className="border-t border-gray-100 align-top">
                          <td className="px-5 py-4">
                            <p className="font-semibold">{batch.name}</p>
                            {batch.approval_remarks &&
                              (status === STATUS.CHANGES_REQUESTED || status === STATUS.REJECTED) && (
                                <p className="mt-1 text-xs text-orange-700 whitespace-pre-wrap">
                                  Remarks: {batch.approval_remarks}
                                </p>
                              )}
                          </td>
                          <td className="px-5 py-4 text-gray-600">{batch.start_date || "-"}</td>
                          <td className="px-5 py-4 text-gray-600">{scheduleText(batch)}</td>
                          <td className="px-5 py-4 text-gray-600 break-all">{batch.venue || "-"}</td>
                          <td className="px-5 py-4">
                            <p className="font-semibold">
                              {taken} / {capacity}
                            </p>
                            <div className="mt-1 h-1.5 w-24 rounded-full bg-gray-100">
                              <div
                                className="h-1.5 rounded-full bg-[var(--ann-pink)]"
                                style={{ width: `${capacity ? Math.min(100, (taken / capacity) * 100) : 0}%` }}
                              />
                            </div>
                          </td>
                          <td className="px-5 py-4">
                            <CohortApprovalBadge cohort={batch} />
                          </td>
                          <td className="px-5 py-4">
                            <div className="flex flex-col gap-2 items-start">
                              {isOwner(batch) && <BatchApprovalActions batch={batch} compact only="request" />}

                              {isOwner(batch) && isBatchEditable(batch) && (
                                <button
                                  type="button"
                                  onClick={() => openEdit(batch)}
                                  className="px-3 py-2 rounded-lg border border-gray-300 text-gray-700 text-xs font-semibold hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]"
                                >
                                  Edit
                                </button>
                              )}

                              {isOwner(batch) && status === STATUS.APPROVED && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCapacityTarget(batch);
                                    setCapacityText(String(capacity));
                                  }}
                                  className="px-3 py-2 rounded-lg border border-gray-300 text-gray-700 text-xs font-semibold hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]"
                                >
                                  Change capacity
                                </button>
                              )}

                              {isOwner(batch) &&
                                taken === 0 &&
                                [STATUS.NOT_SUBMITTED, STATUS.CHANGES_REQUESTED, STATUS.REJECTED].includes(status) && (
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(batch)}
                                    className="px-3 py-2 rounded-lg border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50"
                                  >
                                    Delete
                                  </button>
                                )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
      </PageContainer>

      {editing && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white shadow-2xl border border-gray-100 p-6">
            <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">
              {editing === "new" ? "Create a batch" : `Edit ${editing.name}`}
            </h3>
            <p className="text-sm text-gray-500 mt-1">{cohort?.cohort_code} - {cohort?.cohort_name}</p>

            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Batch name</label>
                <input name="name" value={form.name} onChange={handleChange} maxLength={60} placeholder="Batch A" className={field} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Start date</label>
                <input type="date" name="start_date" value={form.start_date} onChange={handleChange} className={field} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Capacity (seats)</label>
                <input type="number" min="1" max={BATCH_CAPACITY_MAX} name="capacity" value={form.capacity} onChange={handleChange} className={field} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Class days</label>
                <input name="session_days" value={form.session_days} onChange={handleChange} placeholder="Saturday and Monday" className={field} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">Start time</label>
                <input type="time" name="start_time" value={form.start_time} onChange={handleChange} className={field} />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1">End time</label>
                <input type="time" name="end_time" value={form.end_time} onChange={handleChange} className={field} />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-semibold text-gray-700 mb-1">Venue or online link</label>
                <input name="venue" value={form.venue} onChange={handleChange} placeholder="Room 4, BRAC Centre, or a Meet link" className={field} />
              </div>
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

      {capacityTarget && (
        <div className="fixed inset-0 z-[9998] flex items-center justify-center bg-black/40 px-4">
          <div className="w-full max-w-sm rounded-3xl bg-white shadow-2xl border border-gray-100 p-6">
            <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Change capacity</h3>
            <p className="text-sm text-gray-500 mt-1">
              {capacityTarget.name}: {Number(capacityTarget.enrolled_count) || 0} seat(s) already taken.
            </p>
            <input
              type="number"
              min={Number(capacityTarget.enrolled_count) || 1}
              max={BATCH_CAPACITY_MAX}
              value={capacityText}
              onChange={(e) => setCapacityText(e.target.value)}
              className={`${field} mt-4`}
            />
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setCapacityTarget(null)}
                className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:border-gray-400"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRaiseCapacity}
                className="px-5 py-2.5 rounded-xl bg-[var(--ann-pink)] text-white text-sm font-semibold hover:opacity-90"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this batch?"
        message={deleteTarget ? `${deleteTarget.name} has no participants and will be removed.` : ""}
        confirmText="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AdminLayout>
  );
}
