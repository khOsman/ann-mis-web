import { useMemo, useState } from "react";
import AdminLayout from "../../layouts/AdminLayout";
import PageContainer from "../../layouts/PageContainer";
import { useAlert } from "../../context/AlertContext";
import { useAuth } from "../../context/AuthContext";
import { useCohorts, useParticipantsByCohort } from "../../hooks";
import { useLiveCollection } from "../../realtime/useLive";
import { COHORT_STATUS } from "../../constants/status";
import { COHORT_APPROVAL_STATUS as STATUS } from "../../constants/cohortApproval";
import { batchesByCohortQuery, seatsLeft } from "../../services/batchService";
import { assessmentResultsByCohortQuery } from "../../services/assessmentService";
import { assignBatchToParticipant } from "../../services/participantQuestService";
import { exportExcel } from "../../services/exportService";
import {
  PRE_ASSESSMENT,
  computeJourney,
  isEnrolled,
  preAssessmentStatusOf,
} from "../../services/journeyProgress";

const mapDoc = (doc) => ({ ...doc.data(), id: doc.id });

const FILTERS = [
  { key: "enrolled", label: "Enrolled" },
  { key: "selected", label: "All selected" },
  { key: "all", label: "Everyone" },
];

// Staff view of the participant quests: who has chosen a batch, who has
// completed the pre-assessment, whose Classroom is unlocked, and how far each
// participant is overall. Youth Coordinators and admins can place or move a
// participant in a batch here; test scores are shown only to the roles allowed
// to see them (Youth Coordinator and above).
export default function ParticipantProgress() {
  const { showAlert } = useAlert();
  const { hasPermission } = useAuth();
  const { data: cohorts, loading: loadingCohorts } = useCohorts();

  const canAssign = hasPermission("batchManage");
  const canSeeScores = hasPermission("assessmentResults");

  const [cohortId, setCohortId] = useState("");
  const [filter, setFilter] = useState("enrolled");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState("");

  const choosable = useMemo(
    () =>
      cohorts.filter(
        (cohort) => cohort.status === COHORT_STATUS.ACTIVE || cohort.status === COHORT_STATUS.CLOSED
      ),
    [cohorts]
  );

  const { data: participants, loading: loadingParticipants } = useParticipantsByCohort(cohortId || null);
  const { data: batches } = useLiveCollection(
    cohortId ? `batches:cohort:${cohortId}` : null,
    () => batchesByCohortQuery(cohortId),
    mapDoc,
    [cohortId]
  );
  const { data: results } = useLiveCollection(
    cohortId && canSeeScores ? `assessment_results:cohort:${cohortId}` : null,
    () => assessmentResultsByCohortQuery(cohortId),
    mapDoc,
    [cohortId, canSeeScores]
  );

  const approvedBatches = useMemo(
    () =>
      batches
        .filter((batch) => batch.approval_status === STATUS.APPROVED && batch.is_deleted !== true)
        .sort((a, b) => String(a.name).localeCompare(String(b.name))),
    [batches]
  );

  const resultByParticipant = useMemo(
    () => new Map(results.map((result) => [result.participant_id, result])),
    [results]
  );

  const rows = useMemo(() => {
    const keyword = search.toLowerCase().trim();

    return participants
      .filter((participant) => {
        if (filter === "enrolled" && !isEnrolled(participant)) return false;
        if (filter === "selected" && participant.selection_status !== "Selected") return false;

        if (!keyword) return true;

        return [participant.participant_code, participant.name, participant.email]
          .filter(Boolean)
          .some((value) => String(value).toLowerCase().includes(keyword));
      })
      .map((participant) => ({
        participant,
        journey: computeJourney(participant),
        result: resultByParticipant.get(participant.id) || null,
      }))
      .sort((a, b) =>
        String(a.participant.participant_code || "").localeCompare(String(b.participant.participant_code || ""))
      );
  }, [participants, filter, search, resultByParticipant]);

  const enrolledRows = useMemo(
    () => participants.filter((participant) => isEnrolled(participant)),
    [participants]
  );

  const summary = useMemo(() => {
    const done = (predicate) => enrolledRows.filter(predicate).length;
    const scores = [...resultByParticipant.values()]
      .filter((result) => result.status === PRE_ASSESSMENT.COMPLETED && typeof result.score_percent === "number")
      .map((result) => result.score_percent);

    return {
      enrolled: enrolledRows.length,
      batch: done((p) => Boolean(p.batch_id)),
      pre: done((p) => p.pre_assessment_status === PRE_ASSESSMENT.COMPLETED),
      classroom: done((p) => p.classroom_unlocked === true),
      average: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
    };
  }, [enrolledRows, resultByParticipant]);

  const handleAssign = async (participant, batchId) => {
    setBusyId(participant.id);

    try {
      await assignBatchToParticipant({ participantId: participant.id, batchId });
      showAlert("success", batchId ? "Batch updated." : "Batch removed.");
    } catch (error) {
      showAlert("error", error.message || "Failed to change the batch.");
    } finally {
      setBusyId("");
    }
  };

  const handleExport = () => {
    const cohort = choosable.find((item) => item.id === cohortId);

    exportExcel({
      sourceLabel: `Participant Progress ${cohort?.cohort_code || ""}`.trim(),
      columns: [
        { key: "code", label: "Participant Code" },
        { key: "name", label: "Name" },
        { key: "enrollment", label: "Enrollment" },
        { key: "batch", label: "Batch" },
        { key: "pre", label: "Pre-assessment" },
        ...(canSeeScores ? [{ key: "score", label: "Score %" }, { key: "correct", label: "Correct answers" }] : []),
        { key: "classroom", label: "Classroom" },
        { key: "progress", label: "Progress %" },
      ],
      rows: rows.map(({ participant, journey, result }) => ({
        code: participant.participant_code || "",
        name: participant.name || "",
        enrollment: participant.enrollment_status || "Pending",
        batch: participant.batch_name || "",
        pre: preAssessmentStatusOf(participant),
        score: result?.score_percent ?? "",
        correct: result ? `${result.correct_count}/${result.scored_count}` : "",
        classroom: participant.classroom_unlocked ? "Unlocked" : "Locked",
        progress: journey.percent,
      })),
    });
  };

  const cards = [
    { label: "Enrolled", value: summary.enrolled },
    { label: "Batch chosen", value: `${summary.batch} / ${summary.enrolled}` },
    { label: "Pre-assessment done", value: `${summary.pre} / ${summary.enrolled}` },
    { label: "Classroom unlocked", value: `${summary.classroom} / ${summary.enrolled}` },
    ...(canSeeScores ? [{ label: "Average score", value: summary.average === null ? "-" : `${summary.average}%` }] : []),
  ];

  return (
    <AdminLayout title="Participant Progress" subtitle="Batch choice, pre-assessment and Classroom, per participant">
      <PageContainer className="py-6 lg:py-8 space-y-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
          <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Choose the cohort</h3>
          <select
            value={cohortId}
            onChange={(e) => setCohortId(e.target.value)}
            disabled={loadingCohorts}
            className="mt-3 w-full max-w-xl border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:border-[var(--ann-pink)]"
          >
            <option value="">{loadingCohorts ? "Loading cohorts..." : "Select a cohort"}</option>
            {choosable.map((item) => (
              <option key={item.id} value={item.id}>
                {item.cohort_code} - {item.cohort_name}
              </option>
            ))}
          </select>
        </div>

        {cohortId && (
          <>
            <div className={`grid grid-cols-2 ${canSeeScores ? "md:grid-cols-5" : "md:grid-cols-4"} gap-3`}>
              {cards.map((card) => (
                <div key={card.label} className="rounded-2xl border border-gray-200 bg-white p-4">
                  <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{card.label}</p>
                  <p className="mt-1 text-2xl font-extrabold text-[var(--ann-text-dark)]">{card.value}</p>
                </div>
              ))}
            </div>

            {approvedBatches.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
                <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Batches</h3>
                <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {approvedBatches.map((batch) => (
                    <div key={batch.id} className="rounded-xl border border-gray-200 p-4">
                      <p className="font-semibold">{batch.name}</p>
                      <p className="text-xs text-gray-500 mt-0.5">Starts {batch.start_date || "-"}</p>
                      <div className="mt-2 h-1.5 rounded-full bg-gray-100">
                        <div
                          className="h-1.5 rounded-full bg-[var(--ann-pink)]"
                          style={{ width: `${batch.capacity ? Math.min(100, ((batch.enrolled_count || 0) / batch.capacity) * 100) : 0}%` }}
                        />
                      </div>
                      <p className="text-xs text-gray-600 mt-1">
                        {batch.enrolled_count || 0} / {batch.capacity} seats
                        {seatsLeft(batch) === 0 ? " (full)" : ""}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-200 flex flex-wrap items-center gap-3">
                {FILTERS.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
                      filter === key
                        ? "bg-[var(--ann-pink)] text-white border-[var(--ann-pink)]"
                        : "bg-white text-gray-700 border-gray-300 hover:border-[var(--ann-pink)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search by code, name or email..."
                  className="flex-1 min-w-48 max-w-md border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-[var(--ann-pink)]"
                />
                <button
                  type="button"
                  onClick={handleExport}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]"
                >
                  Export
                </button>
              </div>

              {loadingParticipants ? (
                <div className="p-8 text-center text-gray-500">Loading participants...</div>
              ) : rows.length === 0 ? (
                <div className="p-8 text-center text-gray-500">No participants match.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1000px] text-sm">
                    <thead className="bg-gray-50 text-gray-600">
                      <tr>
                        <th className="text-left px-4 py-3">Code</th>
                        <th className="text-left px-4 py-3">Name</th>
                        <th className="text-left px-4 py-3">Enrollment</th>
                        <th className="text-left px-4 py-3">Batch</th>
                        <th className="text-left px-4 py-3">Pre-assessment</th>
                        {canSeeScores && <th className="text-left px-4 py-3">Score</th>}
                        <th className="text-left px-4 py-3">Classroom</th>
                        <th className="text-left px-4 py-3">Progress</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map(({ participant, journey, result }) => {
                        const enrolled = isEnrolled(participant);
                        const pre = preAssessmentStatusOf(participant);
                        const current = participant.batch_id || "";
                        const options = approvedBatches.filter(
                          (batch) => batch.id === current || seatsLeft(batch) > 0
                        );

                        return (
                          <tr key={participant.id} className="border-t border-gray-100 align-top">
                            <td className="px-4 py-3 font-mono text-xs">{participant.participant_code || "-"}</td>
                            <td className="px-4 py-3 font-semibold">{participant.name || "-"}</td>
                            <td className="px-4 py-3 text-gray-600">{participant.enrollment_status || "Pending"}</td>
                            <td className="px-4 py-3">
                              {canAssign && enrolled ? (
                                <select
                                  value={current}
                                  disabled={busyId === participant.id}
                                  onChange={(e) => handleAssign(participant, e.target.value || null)}
                                  className="border border-gray-300 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-[var(--ann-pink)] disabled:opacity-50"
                                >
                                  <option value="">Not chosen</option>
                                  {options.map((batch) => (
                                    <option key={batch.id} value={batch.id}>
                                      {batch.name} ({seatsLeft(batch)} left)
                                    </option>
                                  ))}
                                  {current && !options.some((batch) => batch.id === current) && (
                                    <option value={current}>{participant.batch_name || current}</option>
                                  )}
                                </select>
                              ) : (
                                <span className="text-gray-600">{participant.batch_name || "Not chosen"}</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`px-3 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${
                                  pre === PRE_ASSESSMENT.COMPLETED
                                    ? "bg-green-50 text-green-700 border-green-200"
                                    : "bg-gray-100 text-gray-600 border-gray-200"
                                }`}
                              >
                                {pre === PRE_ASSESSMENT.COMPLETED
                                  ? "Completed"
                                  : result?.status === PRE_ASSESSMENT.IN_PROGRESS
                                  ? "In progress"
                                  : "Not started"}
                              </span>
                            </td>
                            {canSeeScores && (
                              <td className="px-4 py-3">
                                {result?.status === PRE_ASSESSMENT.COMPLETED ? (
                                  <span className="font-semibold">
                                    {result.score_percent}%{" "}
                                    <span className="text-xs text-gray-500">
                                      ({result.correct_count}/{result.scored_count})
                                    </span>
                                  </span>
                                ) : (
                                  <span className="text-gray-300">-</span>
                                )}
                              </td>
                            )}
                            <td className="px-4 py-3">
                              <span
                                className={`px-3 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${
                                  participant.classroom_unlocked
                                    ? "bg-green-50 text-green-700 border-green-200"
                                    : "bg-gray-100 text-gray-600 border-gray-200"
                                }`}
                              >
                                {participant.classroom_unlocked ? "Unlocked" : "Locked"}
                              </span>
                            </td>
                            <td className="px-4 py-3 w-40">
                              <div className="h-2 rounded-full bg-gray-100">
                                <div
                                  className="h-2 rounded-full bg-[var(--ann-pink)]"
                                  style={{ width: `${journey.percent}%` }}
                                />
                              </div>
                              <p className="text-xs text-gray-500 mt-1">
                                {journey.percent}% · {journey.level}
                              </p>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </PageContainer>
    </AdminLayout>
  );
}
