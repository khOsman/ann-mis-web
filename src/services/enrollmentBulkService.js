import * as XLSX from "xlsx";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  runTransaction,
  serverTimestamp,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { COLLECTIONS } from "../constants/collections";
import { ENROLLMENT_STATUS, SELECTION_STATUS } from "../constants/status";

// Bulk enrollment status update: a CSV / Excel file with only a Participant
// Code and a Status column, applied to one cohort. Everything up to
// applyEnrollmentUpdates is pure (no database access), so the preview the
// user confirms is exactly what will be applied.

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_ROWS = 3000;
export const ACCEPTED_EXTENSIONS = [".csv", ".xlsx", ".xls"];

const TRANSACTION_CHUNK = 150;
const MAX_LOGGED_PROBLEMS = 500;

// Past uploads for one cohort (sorted newest first by the page).
export const enrollmentBulkUpdatesQuery = (cohortId) =>
  query(
    collection(db, COLLECTIONS.ENROLLMENT_BULK_UPDATES),
    where("cohort_id", "==", cohortId)
  );

export const RESULT = {
  UPDATE: "update",
  UNCHANGED: "unchanged",
  PROBLEM: "problem",
};

const normalizeHeader = (value) => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");

const CODE_HEADERS = ["participantcode", "participantid", "code", "id"];
const STATUS_HEADERS = ["enrollmentstatus", "status"];

// Spelling and capital-letter variants people really type.
const STATUS_ALIASES = {
  pending: ENROLLMENT_STATUS.PENDING,
  enrolled: ENROLLMENT_STATUS.ENROLLED,
  cancelled: ENROLLMENT_STATUS.CANCELLED,
  canceled: ENROLLMENT_STATUS.CANCELLED,
};

export const normalizeStatus = (raw) =>
  STATUS_ALIASES[String(raw || "").trim().toLowerCase().replace(/\s+/g, "")] || null;

// Codes are compared without regard to capitals, spaces or stray invisible
// characters Excel and copy-paste leave behind.
export const normalizeCode = (raw) =>
  String(raw || "")
    .replace(/[\u200B-\u200D\uFEFF\u00A0]/g, "")
    .trim()
    .toUpperCase();

export const fileProblem = (file) => {
  if (!file) return "Choose a file first.";

  const name = (file.name || "").toLowerCase();

  if (!ACCEPTED_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return "Please attach a .csv, .xlsx or .xls file.";
  }

  if (file.size > MAX_FILE_BYTES) {
    return `The file is larger than ${MAX_FILE_BYTES / (1024 * 1024)} MB.`;
  }

  if (file.size === 0) return "The file is empty.";

  return "";
};

// ---- parsing --------------------------------------------------------------

// Returns { rows: [{ rowNumber, code, statusRaw }] } or throws an Error with
// a message safe to show. Only the first sheet is read. Blank rows are
// skipped; the row number is the spreadsheet row, so a message such as
// "row 14" matches what the person sees in Excel.
export const parseEnrollmentWorkbook = (arrayBuffer) => {
  let workbook;

  try {
    workbook = XLSX.read(arrayBuffer, { type: "array" });
  } catch {
    throw new Error("The file could not be read. Is it a valid CSV or Excel file?");
  }

  const sheet = workbook.Sheets[workbook.SheetNames[0]];

  if (!sheet || !sheet["!ref"]) throw new Error("The file has no data.");

  const startRow = XLSX.utils.decode_range(sheet["!ref"]).s.r;
  const table = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false, defval: "" });

  const headerIndex = table.findIndex((cells) => cells.some((cell) => String(cell).trim()));

  if (headerIndex === -1) throw new Error("The file has no data.");

  const headers = table[headerIndex].map(normalizeHeader);
  const codeColumn = headers.findIndex((header) => CODE_HEADERS.includes(header));
  const statusColumn = headers.findIndex((header) => STATUS_HEADERS.includes(header));

  if (codeColumn === -1 || statusColumn === -1) {
    throw new Error(
      'The first row must have the headings "Participant Code" and "Status".'
    );
  }

  const rows = [];

  table.slice(headerIndex + 1).forEach((cells, index) => {
    const code = String(cells[codeColumn] ?? "").trim();
    const statusRaw = String(cells[statusColumn] ?? "").trim();

    if (!code && !statusRaw) return; // a blank row

    rows.push({ rowNumber: startRow + headerIndex + index + 2, code, statusRaw });
  });

  if (rows.length === 0) throw new Error("The file has headings but no rows.");

  if (rows.length > MAX_ROWS) {
    throw new Error(`The file has ${rows.length} rows; the most allowed at once is ${MAX_ROWS}.`);
  }

  return { rows };
};

// ---- validating -----------------------------------------------------------

// Checks every row against the cohort's participants. `participants` are all
// participants of the chosen cohort; `otherCohortCodes` maps a code that
// belongs to a different cohort to that cohort's name (see
// findCodesInOtherCohorts), so the message can say so rather than "not found".
export const validateRows = ({ rows, participants, otherCohortCodes = new Map() }) => {
  const byCode = new Map(participants.map((p) => [normalizeCode(p.participant_code), p]));

  // Repeats of one code: the same status twice is harmless (counted once);
  // different statuses are ambiguous, so none of those rows is applied.
  const firstRowOfCode = new Map();
  const statusesByCode = new Map();

  rows.forEach((row) => {
    const code = normalizeCode(row.code);

    if (!code) return;
    if (!firstRowOfCode.has(code)) firstRowOfCode.set(code, row.rowNumber);
    if (!statusesByCode.has(code)) statusesByCode.set(code, new Set());

    const status = normalizeStatus(row.statusRaw);

    if (status) statusesByCode.get(code).add(status);
  });

  const items = rows.map((row) => {
    const code = normalizeCode(row.code);
    const status = normalizeStatus(row.statusRaw);
    const participant = code ? byCode.get(code) || null : null;

    const base = {
      rowNumber: row.rowNumber,
      code: row.code,
      statusRaw: row.statusRaw,
      status,
      participant,
      current: participant?.enrollment_status || ENROLLMENT_STATUS.PENDING,
    };

    const problem = (message) => ({ ...base, result: RESULT.PROBLEM, message });

    if (!code) return problem("Participant Code is missing.");
    if (!row.statusRaw) return problem("Status is missing.");
    if (!status) {
      return problem(
        `"${row.statusRaw}" is not a valid status. Use Pending, Enrolled or Cancelled.`
      );
    }

    if (firstRowOfCode.get(code) !== row.rowNumber) {
      if (statusesByCode.get(code).size > 1) {
        return problem(
          `Appears more than once with different statuses (first on row ${firstRowOfCode.get(code)}); not applied.`
        );
      }

      return { ...base, result: RESULT.UNCHANGED, message: `Repeat of row ${firstRowOfCode.get(code)}; counted once.` };
    }

    if (statusesByCode.get(code).size > 1) {
      return problem("Appears more than once with different statuses; not applied.");
    }

    if (!participant) {
      const elsewhere = otherCohortCodes.get(code);

      return problem(
        elsewhere
          ? `This participant belongs to ${elsewhere}, not the chosen cohort.`
          : "No participant has this code."
      );
    }

    if ((participant.selection_status || SELECTION_STATUS.PENDING) !== SELECTION_STATUS.SELECTED) {
      return problem(
        `Not selected (selection status: ${participant.selection_status || SELECTION_STATUS.PENDING}). Only selected participants can be enrolled.`
      );
    }

    if (base.current === status) {
      return { ...base, result: RESULT.UNCHANGED, message: `Already ${status}.` };
    }

    return { ...base, result: RESULT.UPDATE, message: `${base.current} to ${status}` };
  });

  const counts = {
    total: items.length,
    update: items.filter((item) => item.result === RESULT.UPDATE).length,
    unchanged: items.filter((item) => item.result === RESULT.UNCHANGED).length,
    problem: items.filter((item) => item.result === RESULT.PROBLEM).length,
  };

  return { items, counts };
};

// For codes the chosen cohort does not have: which other cohort (if any) holds
// them, so the message can say "belongs to X" instead of "not found". Looks up
// only the unknown codes, in groups of 30 (the most an "in" query allows).
export const findCodesInOtherCohorts = async (codes, cohortId) => {
  const found = new Map();
  const unique = [...new Set(codes.map(normalizeCode).filter(Boolean))];

  for (let i = 0; i < unique.length; i += 30) {
    const snapshot = await getDocs(
      query(
        collection(db, COLLECTIONS.PARTICIPANTS),
        where("participant_code", "in", unique.slice(i, i + 30))
      )
    );

    snapshot.docs.forEach((item) => {
      const data = item.data();

      if (data.cohort_id && data.cohort_id !== cohortId) {
        found.set(
          normalizeCode(data.participant_code),
          data.cohort_name ? `${data.cohort_name} (${data.cohort_code})` : data.cohort_code || "another cohort"
        );
      }
    });
  }

  return found;
};

// ---- applying -------------------------------------------------------------

// Writes the rows marked UPDATE. Each chunk is one transaction that re-reads
// every participant first: someone whose selection result changed since the
// preview (or who was deleted) is skipped with a reason instead of being
// written, and the rest of the chunk still applies. The write itself is also
// limited by the database rules to selected participants and these three
// statuses. A log of the upload is saved afterwards.
export const applyEnrollmentUpdates = async ({ cohort, items, fileName, user }) => {
  const updates = items.filter((item) => item.result === RESULT.UPDATE);
  const applied = [];
  const skipped = [];

  for (let i = 0; i < updates.length; i += TRANSACTION_CHUNK) {
    const chunk = updates.slice(i, i + TRANSACTION_CHUNK);

    try {
      const outcome = await runTransaction(db, async (transaction) => {
        const refs = chunk.map((item) => doc(db, COLLECTIONS.PARTICIPANTS, item.participant.id));
        const snaps = await Promise.all(refs.map((ref) => transaction.get(ref)));
        const done = [];
        const skippedHere = [];

        snaps.forEach((snap, index) => {
          const item = chunk[index];
          const label = item.code;

          if (!snap.exists()) {
            skippedHere.push({ code: label, reason: "No longer exists." });
            return;
          }

          const current = snap.data();

          if (current.cohort_id !== cohort.id) {
            skippedHere.push({ code: label, reason: "Moved to another cohort." });
            return;
          }

          if ((current.selection_status || SELECTION_STATUS.PENDING) !== SELECTION_STATUS.SELECTED) {
            skippedHere.push({ code: label, reason: "No longer selected." });
            return;
          }

          transaction.update(refs[index], {
            enrollment_status: item.status,
            enrollment_status_updated_at: serverTimestamp(),
            enrollment_status_updated_by: user?.email || "",
            updated_at: serverTimestamp(),
          });

          done.push({
            code: current.participant_code || label,
            from: current.enrollment_status || ENROLLMENT_STATUS.PENDING,
            to: item.status,
          });
        });

        return { done, skippedHere };
      });

      applied.push(...outcome.done);
      skipped.push(...outcome.skippedHere);
    } catch (error) {
      // A refused or failed chunk: record every row in it and carry on, so one
      // bad chunk never hides what the others did.
      chunk.forEach((item) =>
        skipped.push({ code: item.code, reason: error.message || "The update failed." })
      );
    }
  }

  const problems = items
    .filter((item) => item.result === RESULT.PROBLEM)
    .map((item) => ({ row: item.rowNumber, code: item.code, reason: item.message }));

  let logId = "";

  try {
    const ref = await addDoc(collection(db, COLLECTIONS.ENROLLMENT_BULK_UPDATES), {
      cohort_id: cohort.id,
      cohort_code: cohort.cohort_code || "",
      file_name: fileName || "",
      total_rows: items.length,
      applied_count: applied.length,
      unchanged_count: items.filter((item) => item.result === RESULT.UNCHANGED).length,
      problem_count: problems.length,
      skipped_count: skipped.length,
      changes: applied,
      problems: problems.slice(0, MAX_LOGGED_PROBLEMS),
      skipped: skipped.slice(0, MAX_LOGGED_PROBLEMS),
      created_by_name: user?.displayName || "",
      created_by_email: user?.email || "",
      created_at: serverTimestamp(),
    });

    logId = ref.id;
  } catch (error) {
    // The updates themselves are done; only the audit entry is missing.
    console.error("Failed to save the bulk update log:", error);
  }

  return { applied, skipped, logId };
};
