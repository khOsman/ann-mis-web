import { collection, doc, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { COLLECTIONS } from "../constants/collections";
import { apiClient } from "./apiClient";

// The classroom: 10 sessions per cohort, each batch opening them one at a
// time, and a Facilitator + Co-Facilitator per batch. The rules (who may take
// a seat, which sessions a participant may see) all live on the server; these
// are thin wrappers.

export const SESSION_COUNT = 10;

export const SEATS = {
  FACILITATOR: "facilitator",
  CO_FACILITATOR: "co_facilitator",
};

export const SEAT_LABELS = {
  [SEATS.FACILITATOR]: "Facilitator",
  [SEATS.CO_FACILITATOR]: "Co-Facilitator",
};

export const SEAT_FIELDS = {
  [SEATS.FACILITATOR]: { id: "facilitator_id", name: "facilitator_name" },
  [SEATS.CO_FACILITATOR]: { id: "co_facilitator_id", name: "co_facilitator_name" },
};

export const MATERIAL_LIMIT = 10;

// Staff read a cohort's saved sessions straight from Firestore (to edit them).
export const classSessionsByCohortQuery = (cohortId) =>
  query(collection(db, COLLECTIONS.CLASS_SESSIONS), where("cohort_id", "==", cohortId));

export const classSessionRef = (cohortId, number) =>
  doc(db, COLLECTIONS.CLASS_SESSIONS, `${cohortId}_${number}`);

// Only ever follow web links: anything else (javascript:, data:) is not a link.
export const safeUrl = (value) => {
  try {
    const url = new URL(String(value || ""));

    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
};

// ---- Staff (Youth Coordinator, admin, super admin) ----

export const saveClassSession = ({ cohortId, number, session }) =>
  apiClient.put(`/api/classroom/cohorts/${cohortId}/sessions/${number}`, session, { authenticated: true });

export const copyClassSessions = ({ cohortId, sourceCohortId }) =>
  apiClient.post(`/api/classroom/cohorts/${cohortId}/sessions/copy`, { sourceCohortId }, { authenticated: true });

export const assignFacilitator = ({ batchId, championId, seat }) =>
  apiClient.post(`/api/classroom/batches/${batchId}/facilitators`, { championId, seat }, { authenticated: true });

export const removeFacilitator = ({ batchId, seat }) =>
  apiClient.post(`/api/classroom/batches/${batchId}/facilitators/remove`, { seat }, { authenticated: true });

// action: "open" (the next session) or "close" (the latest one again).
export const stepBatchSessions = ({ batchId, action }) =>
  apiClient.post(`/api/classroom/batches/${batchId}/sessions`, { action }, { authenticated: true });

// ---- Facilitator / Co-Facilitator ----

export const getClassroomRoster = () =>
  apiClient.get("/api/champion/classroom/batches", { authenticated: true });

export const joinClassroomBatch = ({ batchId, seat }) =>
  apiClient.post(`/api/champion/classroom/batches/${batchId}/join`, seat ? { seat } : {}, { authenticated: true });

export const leaveClassroomBatch = (batchId) =>
  apiClient.post(`/api/champion/classroom/batches/${batchId}/leave`, {}, { authenticated: true });

export const getMyClassroomBatch = (batchId) =>
  apiClient.get(`/api/champion/classroom/batches/${batchId}`, { authenticated: true });

export const openNextSession = (batchId) =>
  apiClient.post(`/api/champion/classroom/batches/${batchId}/sessions`, { action: "open" }, { authenticated: true });

// ---- Participant ----

export const getParticipantClassroom = () =>
  apiClient.get("/api/participant/classroom", { authenticated: true });
