import { get, onValue, ref, update } from "firebase/database";
import { db } from "../config/firebase";
import { normalizeEgyptPhone, normalizeSyndicateIdKey } from "../utils/validation";

const ALLOWED_ADMIN_FIELDS = new Set([
  "verifiedBySyndicate",
  "subscriptionStatus",
  "subscriptionExpiry",
  "accountStatus",
  "adminNotes",
]);

export function subscribeEngineersList(callback, onError) {
  return onValue(
    ref(db, "engineers"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (a.fullName || "").localeCompare(b.fullName || "", "ar"));
      callback(list);
    },
    onError
  );
}

/**
 * Updates only admin-approved membership fields for a registered engineer.
 */
export async function updateEngineerAdminFields(uid, rawPatch = {}) {
  if (!uid) throw new Error("معرّف المهندس غير صالح.");
  const patch = { updatedAt: new Date().toISOString() };

  Object.entries(rawPatch).forEach(([key, value]) => {
    if (ALLOWED_ADMIN_FIELDS.has(key)) {
      patch[key] = value;
    }
  });

  await update(ref(db, `engineers/${uid}`), patch);
}

/**
 * Backfills missing uniqueSyndicateIds and uniquePhones entries for pre-existing engineers.
 * Intended to be invoked safely by super_admin accounts.
 */
export async function backfillUniqueEngineerIndexes(engineers = []) {
  if (!Array.isArray(engineers) || engineers.length === 0) return;
  try {
    const [synSnap, phoneSnap] = await Promise.all([
      get(ref(db, "uniqueSyndicateIds")),
      get(ref(db, "uniquePhones")),
    ]);
    const existingSyn = synSnap.exists() ? synSnap.val() || {} : {};
    const existingPhones = phoneSnap.exists() ? phoneSnap.val() || {} : {};

    const patch = {};
    engineers.forEach((eng) => {
      if (!eng?.id) return;
      const synKey = normalizeSyndicateIdKey(eng.syndicateId);
      const phoneKey = normalizeEgyptPhone(eng.phone);
      if (synKey && !existingSyn[synKey] && !patch[`uniqueSyndicateIds/${synKey}`]) {
        patch[`uniqueSyndicateIds/${synKey}`] = eng.id;
      }
      if (phoneKey && !existingPhones[phoneKey] && !patch[`uniquePhones/${phoneKey}`]) {
        patch[`uniquePhones/${phoneKey}`] = eng.id;
      }
    });

    if (Object.keys(patch).length > 0) {
      await update(ref(db), patch);
    }
  } catch {
    // Non-fatal if rules are not yet deployed or user is not super_admin
  }
}