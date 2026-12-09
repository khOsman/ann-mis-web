import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from "firebase/firestore";
import { db } from "../firebase";
import { COLLECTIONS } from "../constants/collections";
import { createCohort } from "../entities";
import { COHORT_APPROVAL_STATUS as STATUS } from "../constants/cohortApproval";
import {
  assertCohortPending,
  assertCohortSubmittable,
  cohortDecisionFields,
  cohortSubmitFields,
  cohortWithdrawFields,
} from "./cohortApprovalService";
import {
  batchApprovalStatus,
  batchDecisionFields,
  batchSubmitFields,
  batchWithdrawFields,
  buildBatchDoc,
  getBatchesOfCohort,
  validateBatch,
} from "./batchService";

// A cohort and its batches go to the Programme Head as ONE request. These
// functions move the cohort and its batches together in a single commit, so
// they can never end up in different states: the cohort is submitted,
// withdrawn or decided, and every batch that rides with it follows.
//
// A batch rides with its cohort until the cohort is approved. After that, a
// batch added later is its own small request (Enrollment > Batches).

const cohortRef = (cohortId) => doc(db, COLLECTIONS.COHORTS, cohortId);
const batchRef = (batchId) => doc(db, COLLECTIONS.BATCHES, batchId);

const readCohort = async (cohortId) => {
  const snapshot = await getDoc(cohortRef(cohortId));

  if (!snapshot.exists()) throw new Error("Cohort not found.");

  return snapshot.data();
};

export const NO_BATCH_MESSAGE =
  "Add at least one batch to this cohort before submitting it for approval.";

// Returns a message for the first problem in the batch rows, or "".
export const validateBatchRows = (rows) => {
  for (let index = 0; index < rows.length; index += 1) {
    const problem = validateBatch(
      rows[index],
      rows.filter((_, other) => other !== index)
    );

    if (problem) return `Batch ${index + 1}: ${problem}`;
  }

  return "";
};

// Creates the cohort (as a draft) and all its batches in one commit.
export const createCohortWithBatches = async ({ payload, batchForms, user }) => {
  const problem = validateBatchRows(batchForms);

  if (problem) throw new Error(problem);

  const newCohortRef = doc(collection(db, COLLECTIONS.COHORTS));
  const cohortData = createCohort({
    ...payload,
    created_at: serverTimestamp(),
    updated_at: serverTimestamp(),
  });

  const commit = writeBatch(db);

  commit.set(newCohortRef, cohortData);

  const cohortInfo = {
    id: newCohortRef.id,
    cohort_code: cohortData.cohort_code,
    cohort_name: cohortData.cohort_name,
  };

  batchForms.forEach((form) => {
    commit.set(doc(collection(db, COLLECTIONS.BATCHES)), buildBatchDoc({ cohort: cohortInfo, form, user, inCohortPackage: true }));
  });

  await commit.commit();

  return newCohortRef.id;
};

// Requester: send the cohort, and every batch not yet submitted, to the
// Programme Head. A cohort needs at least one batch to be submitted.
export const submitCohortPackage = async ({ cohortId, user }) => {
  const current = await readCohort(cohortId);
  const status = assertCohortSubmittable(current);
  const batches = await getBatchesOfCohort(cohortId);

  const sendable = batches.filter((batch) =>
    [STATUS.NOT_SUBMITTED, STATUS.CHANGES_REQUESTED].includes(batchApprovalStatus(batch))
  );

  if (sendable.length === 0) throw new Error(NO_BATCH_MESSAGE);

  const commit = writeBatch(db);

  commit.update(cohortRef(cohortId), cohortSubmitFields(status, user));
  sendable.forEach((batch) =>
    commit.update(batchRef(batch.id), batchSubmitFields(batchApprovalStatus(batch), user))
  );

  await commit.commit();
};

// Requester: take the whole pending request back.
export const withdrawCohortPackage = async ({ cohortId, user }) => {
  const current = await readCohort(cohortId);

  assertCohortPending(current, "Only a request that is still pending can be withdrawn.");

  const batches = await getBatchesOfCohort(cohortId);
  const pending = batches.filter((batch) => batchApprovalStatus(batch) === STATUS.PENDING);

  const commit = writeBatch(db);

  commit.update(cohortRef(cohortId), cohortWithdrawFields(user));
  pending.forEach((batch) => commit.update(batchRef(batch.id), batchWithdrawFields(user)));

  await commit.commit();
};

// Programme Head: one decision for the cohort and all its pending batches.
// Approving activates the cohort and approves every batch, so participants
// can choose them as soon as they are enrolled.
export const decideCohortPackage = async ({ cohortId, decision, remarks = "", user }) => {
  const cohortUpdates = cohortDecisionFields({ decision, remarks, user });
  const current = await readCohort(cohortId);

  assertCohortPending(current, "This request is no longer pending. Refresh to see its latest state.");

  const batches = await getBatchesOfCohort(cohortId);
  const pending = batches.filter((batch) => batchApprovalStatus(batch) === STATUS.PENDING);

  const commit = writeBatch(db);

  commit.update(cohortRef(cohortId), cohortUpdates);
  pending.forEach((batch) =>
    commit.update(batchRef(batch.id), batchDecisionFields({ decision, remarks, user }))
  );

  await commit.commit();
};

// Youth Coordinator: delete a draft cohort they created, together with the
// batches under it, in one commit (so a cohort is never left without its
// batches or the other way round). Only a draft that was never approved, has no
// registrations and no registration form; the rules refuse anything else.
export const deleteDraftCohort = async (cohortId) => {
  const current = await readCohort(cohortId);

  if (current.status !== "Draft" || Number(current.total_registrations) > 0) {
    throw new Error("Only a draft cohort with no registrations can be deleted.");
  }

  if ([STATUS.PENDING, STATUS.APPROVED].includes(current.approval_status || STATUS.APPROVED)) {
    throw new Error(
      current.approval_status === STATUS.PENDING
        ? "Withdraw the request first, then delete the cohort."
        : "An approved cohort cannot be deleted here."
    );
  }

  const forms = await getDocs(
    query(collection(db, COLLECTIONS.FORMS), where("cohort_id", "==", cohortId), limit(5))
  );

  if (forms.docs.some((item) => item.data().is_deleted !== true)) {
    throw new Error("This cohort already has a registration form. Ask an admin to remove it.");
  }

  const batches = await getBatchesOfCohort(cohortId);
  const commit = writeBatch(db);

  batches.forEach((batch) => commit.delete(batchRef(batch.id)));
  commit.delete(cohortRef(cohortId));

  await commit.commit();
};
