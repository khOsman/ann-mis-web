import {
  addDoc,
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from "firebase/firestore";
import { auth, db } from "../firebase";
import { COLLECTIONS } from "../constants/collections";
import { batchUpdateWhere } from "../utils/firestoreBatch";

export const formsQuery = () =>
  query(collection(db, COLLECTIONS.FORMS), orderBy("created_at", "desc"));

export const formDocRef = (formId) => doc(db, COLLECTIONS.FORMS, formId);

export const formFieldsQuery = (formId) =>
  query(collection(db, COLLECTIONS.FORM_FIELDS), where("form_id", "==", formId));

// form_title is denormalized onto every participant/form_response created
// through this form — no Firestore triggers exist here to keep those in
// sync, so an edit that actually changes the title fans out to them.
export const updateFormRecord = async (formId, updates) => {
  const formRef = doc(db, COLLECTIONS.FORMS, formId);

  let titleChanged = false;

  if (updates.form_title !== undefined) {
    const currentSnap = await getDoc(formRef);
    titleChanged = updates.form_title !== (currentSnap.data() || {}).form_title;
  }

  await updateDoc(formRef, {
    ...updates,
    updated_at: serverTimestamp(),
  });

  if (titleChanged) {
    const titleUpdate = { form_title: updates.form_title };

    await Promise.all([
      batchUpdateWhere(COLLECTIONS.PARTICIPANTS, "form_id", formId, titleUpdate),
      batchUpdateWhere(COLLECTIONS.FORM_RESPONSES, "form_id", formId, titleUpdate),
    ]);
  }
};

export const normalizeSlug = (slug) => {
  return String(slug || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
};

// Forms used to store the email of whoever created or changed them. A
// published form is public, so those addresses must not be on it.
const FORM_EMAIL_FIELDS = ["created_by_email", "updated_by_email", "deleted_by_email"];

export const hasStaffEmail = (form) => FORM_EMAIL_FIELDS.some((field) => field in form);

// Removes the addresses from every form (names are kept). A deleted form that
// was still marked Published is closed too, so the public can't read it.
export const removeStaffEmailsFromForms = async () => {
  const snapshot = await getDocs(collection(db, COLLECTIONS.FORMS));
  const changes = [];

  snapshot.docs.forEach((item) => {
    const data = item.data();
    const updates = {};

    FORM_EMAIL_FIELDS.forEach((field) => {
      if (field in data) updates[field] = deleteField();
    });

    if (data.is_deleted === true && data.status === "Published") updates.status = "Closed";

    if (Object.keys(updates).length > 0) changes.push([item.ref, updates]);
  });

  for (let start = 0; start < changes.length; start += 450) {
    const batch = writeBatch(db);
    changes.slice(start, start + 450).forEach(([ref, updates]) => batch.update(ref, updates));
    await batch.commit();
  }

  return changes.length;
};

export const isSlugAvailable = async (slug, currentFormId = null) => {
  const normalizedSlug = normalizeSlug(slug);

  if (!normalizedSlug) return false;

  const q = query(
    collection(db, "forms"),
    where("public_slug", "==", slug),
    where("is_deleted", "==", false)
  );

  const snapshot = await getDocs(q);

  if (snapshot.empty) return true;

  if (currentFormId) {
    return snapshot.docs.every((item) => item.id === currentFormId);
  }

  return false;
};

export const cloneForm = async (formId) => {
  const sourceRef = doc(db, COLLECTIONS.FORMS, formId);
  const sourceSnap = await getDoc(sourceRef);

  if (!sourceSnap.exists()) {
    throw new Error("Source form not found.");
  }

  const source = sourceSnap.data();
  const user = auth.currentUser;

  const baseSlug = normalizeSlug(
    `${source.public_slug || source.form_title || "form"}-copy`
  );

  let newSlug = baseSlug;
  let suffix = 2;

  while (!(await isSlugAvailable(newSlug))) {
    newSlug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  const newFormRef = await addDoc(collection(db, COLLECTIONS.FORMS), {
    form_title: `${source.form_title || "Untitled Form"} (Copy)`,
    description_en: source.description_en || "",
    description_bn: source.description_bn || "",
    cohort_id: source.cohort_id || "",
    cohort_name: source.cohort_name || "",
    cohort_code: source.cohort_code || "",
    form_type: source.form_type || "registration",
    status: "Draft",
    public_slug: newSlug,
    banner_type: source.banner_type || "default",
    banner_url: source.banner_url || "/default-form-banner.png",
    banner_file_name: source.banner_file_name || "",

    total_responses: 0,
    is_deleted: false,

    created_at: serverTimestamp(),
    created_by_name: user?.displayName || "",

    updated_at: serverTimestamp(),
    updated_by_name: user?.displayName || "",
  });

  const fieldsSnap = await getDocs(formFieldsQuery(formId));

  if (!fieldsSnap.empty) {
    const batch = writeBatch(db);

    // Every field gets a brand-new doc ID in the clone, so a field's
    // conditional_logic.source_field_id — which points at another field's
    // OLD id — has to be remapped to that same field's NEW id, or the
    // condition can never match anything and the cloned field stays
    // permanently hidden.
    const idMap = new Map();
    const newRefs = fieldsSnap.docs.map((fieldDoc) => {
      const newFieldRef = doc(collection(db, COLLECTIONS.FORM_FIELDS));
      idMap.set(fieldDoc.id, newFieldRef.id);
      return { fieldDoc, newFieldRef };
    });

    newRefs.forEach(({ fieldDoc, newFieldRef }) => {
      const data = fieldDoc.data();
      const payload = {
        ...data,
        form_id: newFormRef.id,
        created_at: serverTimestamp(),
        updated_at: serverTimestamp(),
      };

      // Only set the key when the source field actually had one — Firestore
      // rejects an explicit `undefined` value, which is what data.conditional_logic
      // would be for every ordinary field that never had this key at all.
      if (data.conditional_logic) {
        payload.conditional_logic = {
          ...data.conditional_logic,
          source_field_id: idMap.get(data.conditional_logic.source_field_id) || null,
        };
      }

      batch.set(newFieldRef, payload);
    });

    await batch.commit();
  }

  return newFormRef.id;
};

