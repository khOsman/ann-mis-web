import { collection, query, where } from "firebase/firestore";
import { db } from "../firebase";
import { COLLECTIONS } from "../constants/collections";

// Pre-assessment results of one cohort. Only Youth Coordinator and above can
// read these (see firestore.rules); anyone else gets a permission error, so
// callers only subscribe when the user has the assessmentResults permission.
export const assessmentResultsByCohortQuery = (cohortId) =>
  query(collection(db, COLLECTIONS.ASSESSMENT_RESULTS), where("cohort_id", "==", cohortId));
