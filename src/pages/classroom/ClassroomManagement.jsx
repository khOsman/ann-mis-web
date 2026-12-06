import { useMemo, useState } from "react";
import AdminLayout from "../../layouts/AdminLayout";
import PageContainer from "../../layouts/PageContainer";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import ClassSessionEditor from "../../components/classroom/ClassSessionEditor";
import ClassroomBatchCard from "../../components/classroom/ClassroomBatchCard";
import { useAlert } from "../../context/AlertContext";
import { useChampions, useCohorts } from "../../hooks";
import { useLiveCollection } from "../../realtime/useLive";
import { COHORT_STATUS } from "../../constants/status";
import { COHORT_APPROVAL_STATUS } from "../../constants/cohortApproval";
import { batchApprovalStatus, batchesByCohortQuery } from "../../services/batchService";
import {
  SESSION_COUNT,
  classSessionsByCohortQuery,
  copyClassSessions,
} from "../../services/classroomService";

const mapDoc = (doc) => ({ ...doc.data(), id: doc.id });

const TABS = [
  { key: "batches", label: "Batches" },
  { key: "sessions", label: "Sessions" },
];

// Youth Coordinator and above: write the 10 sessions of a cohort (the same for
// its Morning and Evening batch), place Facilitators and Co-Facilitators, and
// open each batch's sessions one by one.
export default function ClassroomManagement() {
  const { showAlert } = useAlert();
  const { data: cohorts, loading: loadingCohorts } = useCohorts();
  const { data: champions } = useChampions();

  const [cohortId, setCohortId] = useState("");
  const [tab, setTab] = useState("batches");
  const [copyFrom, setCopyFrom] = useState("");
  const [copyConfirm, setCopyConfirm] = useState(false);
  const [copying, setCopying] = useState(false);

  const activeCohorts = useMemo(
    () => cohorts.filter((cohort) => cohort.status === COHORT_STATUS.ACTIVE && cohort.is_deleted !== true),
    [cohorts]
  );
  const cohort = activeCohorts.find((item) => item.id === cohortId) || null;

  const { data: batches, loading: loadingBatches } = useLiveCollection(
    cohortId ? `batches:cohort:${cohortId}` : null,
    () => batchesByCohortQuery(cohortId),
    mapDoc,
    [cohortId]
  );

  const { data: savedSessions, loading: loadingSessions } = useLiveCollection(
    cohortId ? `class_sessions:${cohortId}` : null,
    () => classSessionsByCohortQuery(cohortId),
    mapDoc,
    [cohortId]
  );

  // Always exactly 10 slots, written or not.
  const sessions = useMemo(() => {
    const byNumber = new Map(savedSessions.map((item) => [item.session_number, item]));

    return Array.from({ length: SESSION_COUNT }, (_, index) => {
      const saved = byNumber.get(index + 1);

      return {
        number: index + 1,
        title: saved?.title || "",
        saved,
      };
    });
  }, [savedSessions]);

  const approvedBatches = useMemo(
    () =>
      batches
        .filter((batch) => batch.is_deleted !== true && batchApprovalStatus(batch) === COHORT_APPROVAL_STATUS.APPROVED)
        .sort(
          (a, b) =>
            String(a.start_date || "").localeCompare(String(b.start_date || "")) ||
            String(a.name || "").localeCompare(String(b.name || ""))
        ),
    [batches]
  );

  const written = sessions.filter((session) => session.title).length;

  const handleCopy = async () => {
    setCopying(true);

    try {
      const result = await copyClassSessions({ cohortId, sourceCohortId: copyFrom });
      showAlert("success", `${result.copied} session${result.copied === 1 ? "" : "s"} copied.`);
      setCopyFrom("");
    } catch (error) {
      showAlert("error", error.message || "Failed to copy the sessions.");
    } finally {
      setCopying(false);
      setCopyConfirm(false);
    }
  };

  return (
    <AdminLayout title="Classroom" subtitle="Sessions, Facilitators and Co-Facilitators for each batch">
      <PageContainer className="py-6 lg:py-8 space-y-6">
        <div className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
          <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Choose the cohort</h3>
          <select
            value={cohortId}
            onChange={(e) => setCohortId(e.target.value)}
            disabled={loadingCohorts}
            className="mt-3 w-full max-w-xl rounded-xl border border-gray-300 px-4 py-3 focus:outline-none focus:border-[var(--ann-pink)]"
          >
            <option value="">{loadingCohorts ? "Loading cohorts..." : "Select a cohort"}</option>
            {activeCohorts.map((item) => (
              <option key={item.id} value={item.id}>
                {item.cohort_code} - {item.cohort_name}
              </option>
            ))}
          </select>
          <p className="mt-3 text-sm text-gray-500">
            Each cohort has {SESSION_COUNT} sessions, the same for its Morning and Evening batch. Each batch opens
            them one at a time, in order, as its classes are held.
          </p>
        </div>

        {cohort && (
          <>
            <div className="flex gap-2">
              {TABS.map(({ key, label }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`rounded-xl border px-5 py-2 text-sm font-bold ${
                    tab === key
                      ? "border-[var(--ann-pink)] bg-[var(--ann-pink)] text-white"
                      : "border-gray-300 bg-white text-gray-700 hover:border-[var(--ann-pink)]"
                  }`}
                >
                  {label}
                  {key === "sessions" ? ` (${written}/${SESSION_COUNT})` : ` (${approvedBatches.length})`}
                </button>
              ))}
            </div>

            {tab === "batches" ? (
              loadingBatches ? (
                <p className="text-gray-500">Loading batches...</p>
              ) : approvedBatches.length === 0 ? (
                <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-gray-500">
                  This cohort has no approved batches yet.
                </div>
              ) : (
                <div className="space-y-5">
                  {written < SESSION_COUNT && (
                    <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                      Only {written} of {SESSION_COUNT} sessions are written. A session can be opened only after its
                      content is added on the Sessions tab.
                    </p>
                  )}

                  {approvedBatches.map((batch) => (
                    <ClassroomBatchCard key={batch.id} batch={batch} sessions={sessions} champions={champions} />
                  ))}
                </div>
              )
            ) : loadingSessions ? (
              <p className="text-gray-500">Loading sessions...</p>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
                  <p className="text-sm font-semibold text-gray-700">Copy the sessions from another cohort</p>
                  <select
                    value={copyFrom}
                    onChange={(e) => setCopyFrom(e.target.value)}
                    className="min-w-[14rem] rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:outline-none focus:border-[var(--ann-pink)]"
                  >
                    <option value="">Choose a cohort</option>
                    {activeCohorts
                      .filter((item) => item.id !== cohortId)
                      .map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.cohort_code} - {item.cohort_name}
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    disabled={!copyFrom || copying}
                    onClick={() => setCopyConfirm(true)}
                    className="rounded-xl border border-gray-300 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)] disabled:opacity-50"
                  >
                    Copy
                  </button>
                </div>

                {sessions.map((session) => (
                  <ClassSessionEditor
                    key={`${cohortId}-${session.number}-${session.saved?.updated_at?.seconds || 0}`}
                    cohortId={cohortId}
                    number={session.number}
                    saved={session.saved}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </PageContainer>

      <ConfirmDialog
        open={copyConfirm}
        title="Copy these sessions?"
        message="Sessions written in the other cohort replace the ones here with the same number. Empty sessions there are skipped."
        confirmText={copying ? "Copying..." : "Copy"}
        onConfirm={handleCopy}
        onCancel={() => !copying && setCopyConfirm(false)}
      />
    </AdminLayout>
  );
}
