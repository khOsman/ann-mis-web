import { useEffect, useMemo, useRef, useState } from "react";
import * as XLSX from "xlsx";
import { auth } from "../../firebase";
import AdminLayout from "../../layouts/AdminLayout";
import PageContainer from "../../layouts/PageContainer";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import { useAlert } from "../../context/AlertContext";
import { useCohorts, useParticipantsByCohort } from "../../hooks";
import { useLiveCollection } from "../../realtime/useLive";
import { COHORT_STATUS } from "../../constants/status";
import { exportExcel } from "../../services/exportService";
import {
  RESULT,
  applyEnrollmentUpdates,
  enrollmentBulkUpdatesQuery,
  fileProblem,
  findCodesInOtherCohorts,
  normalizeCode,
  parseEnrollmentWorkbook,
  validateRows,
} from "../../services/enrollmentBulkService";

const FILTERS = [
  { key: "all", label: "All rows" },
  { key: RESULT.UPDATE, label: "Will update" },
  { key: RESULT.UNCHANGED, label: "No change" },
  { key: RESULT.PROBLEM, label: "Problems" },
];

const RESULT_STYLE = {
  [RESULT.UPDATE]: "bg-green-50 text-green-700 border-green-200",
  [RESULT.UNCHANGED]: "bg-gray-100 text-gray-600 border-gray-200",
  [RESULT.PROBLEM]: "bg-red-50 text-red-700 border-red-200",
};

const RESULT_LABEL = {
  [RESULT.UPDATE]: "Update",
  [RESULT.UNCHANGED]: "No change",
  [RESULT.PROBLEM]: "Problem",
};

const mapDoc = (doc) => ({ ...doc.data(), id: doc.id });

const formatStamp = (stamp) =>
  stamp?.toDate
    ? stamp.toDate().toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      })
    : "-";

const downloadTemplate = () => {
  const workbook = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([
    ["Participant Code", "Status"],
    ["ANN-XXXX-0001-1700000000", "Enrolled"],
    ["ANN-XXXX-0002-1700000000", "Pending"],
    ["ANN-XXXX-0003-1700000000", "Cancelled"],
  ]);

  sheet["!cols"] = [{ wch: 30 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(workbook, sheet, "Enrollment");
  XLSX.writeFile(workbook, "Enrollment_Status_Template.xlsx");
};

// Bulk update of enrollment status: pick a cohort, attach a CSV / Excel file
// with a Participant Code and a Status per row, review the preview, then
// apply the valid rows. See enrollmentBulkService.js for the rules.
export default function EnrollmentBulkUpdate() {
  const { showAlert } = useAlert();
  const { data: cohorts, loading: loadingCohorts } = useCohorts();

  const [cohortId, setCohortId] = useState("");
  const [parsed, setParsed] = useState(null); // { fileName, rows }
  const [parseError, setParseError] = useState("");
  // Result of the other-cohort lookup, tagged with what it was for so a stale
  // answer is never used for a different file or cohort.
  const [lookup, setLookup] = useState({ key: "", found: null });
  const [filter, setFilter] = useState("all");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [outcome, setOutcome] = useState(null);
  const fileInput = useRef(null);

  const choosableCohorts = useMemo(
    () =>
      cohorts.filter(
        (cohort) =>
          cohort.status === COHORT_STATUS.ACTIVE || cohort.status === COHORT_STATUS.CLOSED
      ),
    [cohorts]
  );

  const cohort = useMemo(
    () => choosableCohorts.find((item) => item.id === cohortId) || null,
    [choosableCohorts, cohortId]
  );

  const { data: participants, loading: loadingParticipants } = useParticipantsByCohort(
    cohortId || null
  );
  const { data: pastUploads } = useLiveCollection(
    cohortId ? `enrollment_bulk_updates:${cohortId}` : null,
    () => enrollmentBulkUpdatesQuery(cohortId),
    mapDoc,
    [cohortId]
  );

  const recentUploads = useMemo(
    () =>
      [...pastUploads]
        .sort(
          (a, b) => (b.created_at?.toMillis?.() || 0) - (a.created_at?.toMillis?.() || 0)
        )
        .slice(0, 5),
    [pastUploads]
  );

  // Codes the cohort does not have: look them up once, so the preview can say
  // "belongs to another cohort" instead of "not found".
  const unknownCodes = useMemo(() => {
    if (!parsed || loadingParticipants) return "";

    const known = new Set(participants.map((p) => normalizeCode(p.participant_code)));

    return [
      ...new Set(
        parsed.rows
          .map((row) => normalizeCode(row.code))
          .filter((code) => code && !known.has(code))
      ),
    ].join("|");
  }, [parsed, participants, loadingParticipants]);

  const lookupKey = `${cohortId}@${unknownCodes}`;

  useEffect(() => {
    let cancelled = false;

    if (!unknownCodes || !cohortId) return undefined;

    findCodesInOtherCohorts(unknownCodes.split("|"), cohortId)
      .then((found) => {
        if (!cancelled) setLookup({ key: lookupKey, found });
      })
      .catch((error) => console.warn("Other-cohort lookup failed:", error));

    return () => {
      cancelled = true;
    };
  }, [unknownCodes, cohortId, lookupKey]);

  const otherCohortCodes = useMemo(
    () => (lookup.key === lookupKey && lookup.found ? lookup.found : new Map()),
    [lookup, lookupKey]
  );

  const validation = useMemo(() => {
    if (!parsed || loadingParticipants) return null;

    return validateRows({ rows: parsed.rows, participants, otherCohortCodes });
  }, [parsed, participants, loadingParticipants, otherCohortCodes]);

  const visibleItems = useMemo(
    () =>
      validation
        ? validation.items.filter((item) => filter === "all" || item.result === filter)
        : [],
    [validation, filter]
  );

  const resetFile = () => {
    setParsed(null);
    setParseError("");
    setOutcome(null);
    setFilter("all");
    if (fileInput.current) fileInput.current.value = "";
  };

  const handleCohortChange = (event) => {
    setCohortId(event.target.value);
    resetFile();
  };

  const handleFile = async (event) => {
    const file = event.target.files?.[0];

    setOutcome(null);
    setFilter("all");

    if (!file) return;

    const problem = fileProblem(file);

    if (problem) {
      setParsed(null);
      setParseError(problem);
      return;
    }

    try {
      const { rows } = parseEnrollmentWorkbook(await file.arrayBuffer());

      setParsed({ fileName: file.name, rows });
      setParseError("");
    } catch (error) {
      setParsed(null);
      setParseError(error.message || "The file could not be read.");
    }
  };

  const handleApply = async () => {
    setApplying(true);

    try {
      const result = await applyEnrollmentUpdates({
        cohort,
        items: validation.items,
        fileName: parsed.fileName,
        user: auth.currentUser,
      });

      setOutcome({ ...result, fileName: parsed.fileName });
      setParsed(null);
      if (fileInput.current) fileInput.current.value = "";

      showAlert(
        result.skipped.length > 0 ? "warning" : "success",
        `${result.applied.length} participant(s) updated${
          result.skipped.length > 0 ? `, ${result.skipped.length} skipped` : ""
        }.`
      );
    } catch (error) {
      console.error("Bulk enrollment update failed:", error);
      showAlert("error", error.message || "The update failed.");
    } finally {
      setApplying(false);
      setConfirmOpen(false);
    }
  };

  const downloadProblems = () => {
    exportExcel({
      sourceLabel: `Enrollment upload problems ${cohort?.cohort_code || ""}`.trim(),
      columns: [
        { key: "row", label: "Row" },
        { key: "code", label: "Participant Code" },
        { key: "status", label: "Status in file" },
        { key: "problem", label: "Problem" },
      ],
      rows: validation.items
        .filter((item) => item.result === RESULT.PROBLEM)
        .map((item) => ({
          row: item.rowNumber,
          code: item.code,
          status: item.statusRaw,
          problem: item.message,
        })),
    });
  };

  const counts = validation?.counts;

  return (
    <AdminLayout
      title="Bulk Enrollment Status Update"
      subtitle="Update many participants' enrollment status from one file"
    >
      <PageContainer className="py-6 lg:py-8 space-y-6">
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-6">
          <div>
            <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">1. Choose the cohort</h3>
            <select
              value={cohortId}
              onChange={handleCohortChange}
              disabled={loadingCohorts}
              className="mt-3 w-full max-w-xl border border-gray-300 rounded-xl px-4 py-3 focus:outline-none focus:border-[var(--ann-pink)]"
            >
              <option value="">
                {loadingCohorts ? "Loading cohorts..." : "Select a cohort"}
              </option>
              {choosableCohorts.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.cohort_code} - {item.cohort_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">2. Attach the file</h3>
            <p className="text-sm text-gray-500 mt-1">
              A CSV or Excel file (.csv, .xlsx, .xls) with two columns, <strong>Participant Code</strong>{" "}
              and <strong>Status</strong>. Status can be Pending, Enrolled or Cancelled. Only selected
              participants of the chosen cohort can be updated.
            </p>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              <input
                ref={fileInput}
                type="file"
                accept=".csv,.xlsx,.xls"
                disabled={!cohortId}
                onChange={handleFile}
                className="block text-sm text-gray-700 file:mr-3 file:rounded-xl file:border-0 file:bg-[var(--ann-pink)] file:px-4 file:py-2.5 file:text-sm file:font-semibold file:text-white disabled:opacity-50"
              />
              <button
                type="button"
                onClick={downloadTemplate}
                className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]"
              >
                Download template
              </button>
            </div>

            {!cohortId && (
              <p className="text-xs text-gray-400 mt-2">Choose a cohort first.</p>
            )}

            {parseError && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {parseError}
              </div>
            )}
          </div>
        </div>

        {parsed && loadingParticipants && (
          <p className="text-gray-500">Checking the file against the cohort...</p>
        )}

        {validation && (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-5 border-b border-gray-200 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">3. Review and apply</h3>
                <p className="text-sm text-gray-500 mt-1">
                  {parsed.fileName}: {counts.total} row(s). Only the rows marked Update are
                  applied; problems are left out.
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {counts.problem > 0 && (
                  <button
                    type="button"
                    onClick={downloadProblems}
                    className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:border-[var(--ann-pink)] hover:text-[var(--ann-pink)]"
                  >
                    Download problems
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetFile}
                  disabled={applying}
                  className="px-4 py-2 rounded-xl border border-gray-300 text-gray-700 text-sm font-semibold hover:border-gray-400 disabled:opacity-50"
                >
                  Remove file
                </button>
                <button
                  type="button"
                  disabled={counts.update === 0 || applying}
                  onClick={() => setConfirmOpen(true)}
                  className="px-5 py-2 rounded-xl bg-[var(--ann-pink)] text-white text-sm font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  Apply {counts.update} update(s)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 p-6 border-b border-gray-200">
              {FILTERS.map(({ key, label }) => {
                const value = key === "all" ? counts.total : counts[key];

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFilter(key)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      filter === key
                        ? "border-[var(--ann-pink)] bg-pink-50/60"
                        : "border-gray-200 bg-white hover:border-[var(--ann-pink)]"
                    }`}
                  >
                    <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                      {label}
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-[var(--ann-text-dark)]">
                      {value}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="overflow-x-auto max-h-[28rem]">
              <table className="w-full min-w-[800px] text-sm">
                <thead className="bg-gray-50 text-gray-600 sticky top-0">
                  <tr>
                    <th className="text-left px-4 py-3">Row</th>
                    <th className="text-left px-4 py-3">Participant Code</th>
                    <th className="text-left px-4 py-3">Name</th>
                    <th className="text-left px-4 py-3">Current</th>
                    <th className="text-left px-4 py-3">New</th>
                    <th className="text-left px-4 py-3">Result</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleItems.map((item) => (
                    <tr key={item.rowNumber} className="border-t border-gray-100 align-top">
                      <td className="px-4 py-3 text-gray-500">{item.rowNumber}</td>
                      <td className="px-4 py-3 font-mono text-xs">{item.code || "-"}</td>
                      <td className="px-4 py-3">{item.participant?.name || "-"}</td>
                      <td className="px-4 py-3 text-gray-600">
                        {item.participant ? item.current : "-"}
                      </td>
                      <td className="px-4 py-3 font-semibold">{item.status || item.statusRaw || "-"}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-3 py-1 rounded-full border text-xs font-semibold whitespace-nowrap ${
                            RESULT_STYLE[item.result]
                          }`}
                        >
                          {RESULT_LABEL[item.result]}
                        </span>
                        {item.result !== RESULT.UPDATE && (
                          <p className="text-xs text-gray-500 mt-1">{item.message}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {outcome && (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-3">
            <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Update complete</h3>
            <p className="text-sm text-gray-700">
              <strong>{outcome.applied.length}</strong> participant(s) updated from{" "}
              {outcome.fileName}.
              {outcome.skipped.length > 0 && (
                <>
                  {" "}
                  <strong>{outcome.skipped.length}</strong> could not be updated:
                </>
              )}
            </p>

            {outcome.skipped.length > 0 && (
              <ul className="list-disc pl-5 text-sm text-red-700 space-y-1">
                {outcome.skipped.map((item) => (
                  <li key={`${item.code}-${item.reason}`}>
                    <span className="font-mono text-xs">{item.code}</span>: {item.reason}
                  </li>
                ))}
              </ul>
            )}

            {!outcome.logId && (
              <p className="text-xs text-amber-700">
                The changes were applied, but the record of this upload could not be saved.
              </p>
            )}
          </div>
        )}

        {cohortId && recentUploads.length > 0 && (
          <div className="bg-white border border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200">
              <h3 className="text-lg font-bold text-[var(--ann-text-dark)]">Recent uploads</h3>
              <p className="text-sm text-gray-500 mt-1">Last 5 for this cohort.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-sm">
                <thead className="bg-gray-50 text-gray-600">
                  <tr>
                    <th className="text-left px-5 py-3">When</th>
                    <th className="text-left px-5 py-3">By</th>
                    <th className="text-left px-5 py-3">File</th>
                    <th className="text-center px-5 py-3">Updated</th>
                    <th className="text-center px-5 py-3">No change</th>
                    <th className="text-center px-5 py-3">Problems</th>
                  </tr>
                </thead>
                <tbody>
                  {recentUploads.map((upload) => (
                    <tr key={upload.id} className="border-t border-gray-100">
                      <td className="px-5 py-3 text-gray-600">{formatStamp(upload.created_at)}</td>
                      <td className="px-5 py-3">
                        {upload.created_by_name || upload.created_by_email || "-"}
                      </td>
                      <td className="px-5 py-3 text-gray-600">{upload.file_name || "-"}</td>
                      <td className="px-5 py-3 text-center font-semibold text-green-700">
                        {upload.applied_count}
                      </td>
                      <td className="px-5 py-3 text-center text-gray-600">{upload.unchanged_count}</td>
                      <td className="px-5 py-3 text-center text-red-700">
                        {(upload.problem_count || 0) + (upload.skipped_count || 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </PageContainer>

      <ConfirmDialog
        open={confirmOpen}
        variant="primary"
        title="Apply these updates?"
        message={
          counts
            ? `${counts.update} participant(s) in ${cohort?.cohort_code || "this cohort"} will have their enrollment status changed. ${counts.problem} problem row(s) and ${counts.unchanged} unchanged row(s) are left out.`
            : ""
        }
        confirmText={applying ? "Applying..." : "Apply"}
        onConfirm={handleApply}
        onCancel={() => !applying && setConfirmOpen(false)}
      />
    </AdminLayout>
  );
}
