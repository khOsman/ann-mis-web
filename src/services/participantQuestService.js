import { apiClient } from "./apiClient";

// Calls to the server for a participant's own quests (the pre-assessment and
// the batch choice) and for staff placing a participant in a batch. All of the
// rules live on the server; these are thin wrappers.

export const getAssessmentProgress = () =>
  apiClient.get("/api/participant/assessment", { authenticated: true });

// submit: false saves progress, true finishes the assessment.
export const saveAssessment = ({ answers, submit = false }) =>
  apiClient.post("/api/participant/assessment", { answers, submit }, { authenticated: true });

export const chooseBatch = (batchId) =>
  apiClient.post("/api/participant/batch", { batchId }, { authenticated: true });

// Staff: place, move (batchId = the new batch) or remove (batchId = null).
export const assignBatchToParticipant = ({ participantId, batchId }) =>
  apiClient.post("/api/batches/assign", { participantId, batchId: batchId || null }, { authenticated: true });
