import {
  addDoc,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db } from "../firebase";
import { COLLECTIONS } from "../constants/collections";
import {
  COHORT_APPROVAL_ACTION as ACTION,
  COHORT_APPROVAL_STATUS as STATUS,
  getCohortApprovalStatus,
} from "../constants/cohortApproval";

// Batches: groups of enrolled participants who attend class together. A
// Youth Coordinator creates them for an approved cohort and submits each to the
// Programme Head, who approves it, asks for changes or rejects it with a
// remark. Only approved batches are shown to participants, who take a seat
// through the server (see ann-mis-server/routes/participantPortal.js).
// enrolled_count is written only by the server so the seat count stays exact.

export const BATCH_NAME_MAX = 60;

// A batch is named by its shift.
export const BATCH_NAME_OPTIONS = ["Morning", "Evening"];
export const BATCH_CAPACITY_MAX = 500;

export const BLANK_BATCH_FORM = {
  name: "",
  start_date: "",
  session_days: "",
  start_time: "",
  end_time: "",
  venue: "",
  capacity: "",
};

export const batchToForm = (batch) => ({
  name: batch.name || "",
  start_date: batch.start_date || "",
  session_days: batch.session_days || "",
  start_time: batch.start_time || "",
  end_time: batch.end_time || "",
  venue: batch.venue || "",
  capacity: String(batch.capacity || ""),
});

// A row the user has typed something into (a blank row is just ignored).
export const isBatchFormFilled = (form) =>
  Object.values(form).some((value) => String(value || "").trim() !== "");

export const batchesByCohortQuery = (cohortId) =>
  query(collection(db, COLLECTIONS.BATCHES), where("cohort_id", "==", cohortId));

export const allBatchesQuery = () => query(collection(db, COLLECTIONS.BATCHES));

// What a participant may read: approved batches of their own cohort.
export const approvedBatchesForCohortQuery = (cohortId) =>
  query(
    collection(db, COLLECTIONS.BATCHES),
    where("cohort_id", "==", cohortId),
    where("approval_status", "==", STATUS.APPROVED)
  );

export const batchApprovalStatus = getCohortApprovalStatus;

export const seatsLeft = (batch) =>
  Math.max(0, (Number(batch.capacity) || 0) - (Number(batch.enrolled_count) || 0));

export const isBatchEditable = (batch) =>
  [STATUS.NOT_SUBMITTED, STATUS.CHANGES_REQUESTED].includes(batchApprovalStatus(batch));

// Returns an error message, or "" when the form is fine. `otherBatches` are
// the cohort's other batches: with only two shift names, a batch is a
// duplicate when another has the same shift AND the same start date.
export const validateBatch = (form, otherBatches = []) => {
  const name = (form.name || "").trim();
  const capacity = Number(form.capacity);

  if (!name) return "Choose the batch (Morning or Evening).";
  if (name.length > BATCH_NAME_MAX) return `The name can be at most ${BATCH_NAME_MAX} characters.`;

  if (!form.start_date) return "Choose the start date.";

  if (
    otherBatches.some(
      (other) =>
        (other.name || "").trim().toLowerCase() === name.toLowerCase() &&
        other.start_date === form.start_date
    )
  ) {
    return `This cohort already has a ${name} batch starting on that date.`;
  }

  if (!Number.isInteger(capacity) || capacity < 1 || capacity > BATCH_CAPACITY_MAX) {
    return `Capacity must be a whole number from 1 to ${BATCH_CAPACITY_MAX}.`;
  }

  if (form.start_time && form.end_time && form.end_time <= form.start_time) {
    return "The end time must be after the start time.";
  }

  return "";
};

const actorOf = (user) => ({
  name: user?.displayName || user?.name || "",
  email: user?.email || "",
});

const historyEntry = (action, actor, remarks = "") => ({
  action,
  by_name: actor.name,
  by_email: actor.email,
  at: new Date().toISOString(),
  remarks: remarks.trim(),
});

const detailsFrom = (form) => ({
  name: form.name.trim(),
  start_date: form.start_date,
  session_days: (form.session_days || "").trim(),
  start_time: form.start_time || "",
  end_time: form.end_time || "",
  venue: (form.venue || "").trim(),
  capacity: Number(form.capacity),
});

// The document for a brand-new batch (also used to create a cohort and its
// batches in one commit, see cohortPackageService.js).
export const buildBatchDoc = ({ cohort, form, user, inCohortPackage = false }) => {
  const actor = actorOf(user);

  return {
    ...detailsFrom(form),
    // A batch created together with its cohort is approved with the cohort,
    // so it stays out of the standalone batch approvals inbox.
    in_cohort_package: inCohortPackage,
    cohort_id: cohort.id,
    cohort_code: cohort.cohort_code || "",
    cohort_name: cohort.cohort_name || "",
    enrolled_count: 0,
    sessions_unlocked: 0,
    facilitator_id: "",
    facilitator_name: "",
    co_facilitator_id: "",
    co_facilitator_name: "",
    approval_status: STATUS.NOT_SUBMITTED,
    approval_history: [],
    is_deleted: false,
    created_by_name: actor.name,
    created_by_email: actor.email,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  };
};

export const createBatch = async ({ cohort, form, user, inCohortPackage = false }) => {
  const ref = await addDoc(
    collection(db, COLLECTIONS.BATCHES),
    buildBatchDoc({ cohort, form, user, inCohortPackage })
  );

  return ref.id;
};

export const updateBatch = async ({ batchId, form, user }) => {
  const actor = actorOf(user);

  await updateDoc(doc(db, COLLECTIONS.BATCHES, batchId), {
    ...detailsFrom(form),
    updated_by_name: actor.name,
    updated_by_email: actor.email,
    updated_at: serverTimestamp(),
  });
};

// After approval only the capacity may change, and never below the seats
// already taken.
export const raiseBatchCapacity = async ({ batch, capacity, user }) => {
  const next = Number(capacity);

  if (!Number.isInteger(next) || next < (Number(batch.enrolled_count) || 0) || next > BATCH_CAPACITY_MAX) {
    throw new Error(
      `Capacity must be a whole number from ${Number(batch.enrolled_count) || 0} (seats already taken) to ${BATCH_CAPACITY_MAX}.`
    );
  }

  const actor = actorOf(user);

  await updateDoc(doc(db, COLLECTIONS.BATCHES, batch.id), {
    capacity: next,
    updated_by_name: actor.name,
    updated_by_email: actor.email,
    updated_at: serverTimestamp(),
  });
};

export const deleteBatch = async (batch) => {
  if ((Number(batch.enrolled_count) || 0) > 0) {
    throw new Error("This batch has participants in it, so it cannot be deleted.");
  }

  await deleteDoc(doc(db, COLLECTIONS.BATCHES, batch.id));
};

const readBatch = async (batchId) => {
  const snap = await getDoc(doc(db, COLLECTIONS.BATCHES, batchId));

  if (!snap.exists()) throw new Error("Batch not found.");

  return snap.data();
};

// The fields each approval step writes, kept apart from the writes
// themselves so a cohort and its batches can move together in one commit
// (cohortPackageService.js).
export const batchSubmitFields = (status, user) => {
  const actor = actorOf(user);

  return {
    approval_status: STATUS.PENDING,
    approval_requested_by_name: actor.name,
    approval_requested_by_email: actor.email,
    approval_requested_at: serverTimestamp(),
    approval_history: arrayUnion(
      historyEntry(status === STATUS.CHANGES_REQUESTED ? ACTION.RESUBMITTED : ACTION.SUBMITTED, actor)
    ),
    updated_at: serverTimestamp(),
    updated_by_name: actor.name,
    updated_by_email: actor.email,
  };
};

export const batchWithdrawFields = (user) => {
  const actor = actorOf(user);

  return {
    approval_status: STATUS.NOT_SUBMITTED,
    approval_history: arrayUnion(historyEntry(ACTION.WITHDRAWN, actor)),
    updated_at: serverTimestamp(),
    updated_by_name: actor.name,
    updated_by_email: actor.email,
  };
};

export const BATCH_DECISION = {
  APPROVE: "approve",
  CHANGES: "changes",
  REJECT: "reject",
};

export const batchDecisionFields = ({ decision, remarks = "", user }) => {
  const trimmed = remarks.trim();

  if (decision !== BATCH_DECISION.APPROVE && !trimmed) {
    throw new Error("Please add a remark explaining your decision.");
  }

  const outcome = {
    [BATCH_DECISION.APPROVE]: { status: STATUS.APPROVED, action: ACTION.APPROVED },
    [BATCH_DECISION.CHANGES]: { status: STATUS.CHANGES_REQUESTED, action: ACTION.CHANGES_REQUESTED },
    [BATCH_DECISION.REJECT]: { status: STATUS.REJECTED, action: ACTION.REJECTED },
  }[decision];

  if (!outcome) throw new Error("Unknown decision.");

  const actor = actorOf(user);

  return {
    approval_status: outcome.status,
    approval_decided_by_name: actor.name,
    approval_decided_by_email: actor.email,
    approval_decided_at: serverTimestamp(),
    approval_remarks: trimmed,
    approval_history: arrayUnion(historyEntry(outcome.action, actor, trimmed)),
    updated_at: serverTimestamp(),
    updated_by_name: actor.name,
    updated_by_email: actor.email,
  };
};

export const submitBatchForApproval = async ({ batchId, user }) => {
  const current = await readBatch(batchId);
  const status = batchApprovalStatus(current);

  if (status !== STATUS.NOT_SUBMITTED && status !== STATUS.CHANGES_REQUESTED) {
    throw new Error(`A batch that is "${status}" cannot be submitted for approval.`);
  }

  await updateDoc(doc(db, COLLECTIONS.BATCHES, batchId), batchSubmitFields(status, user));
};

export const withdrawBatchRequest = async ({ batchId, user }) => {
  const current = await readBatch(batchId);

  if (batchApprovalStatus(current) !== STATUS.PENDING) {
    throw new Error("Only a request that is still pending can be withdrawn.");
  }

  await updateDoc(doc(db, COLLECTIONS.BATCHES, batchId), batchWithdrawFields(user));
};

export const decideBatchApproval = async ({ batchId, decision, remarks = "", user }) => {
  const updates = batchDecisionFields({ decision, remarks, user });
  const current = await readBatch(batchId);

  if (batchApprovalStatus(current) !== STATUS.PENDING) {
    throw new Error("This request is no longer pending. Refresh to see its latest state.");
  }

  await updateDoc(doc(db, COLLECTIONS.BATCHES, batchId), updates);
};

// One-time read of a cohort's batches (not the deleted ones).
export const getBatchesOfCohort = async (cohortId) => {
  const snap = await getDocs(batchesByCohortQuery(cohortId));

  return snap.docs
    .map((item) => ({ ...item.data(), id: item.id }))
    .filter((batch) => batch.is_deleted !== true);
};
