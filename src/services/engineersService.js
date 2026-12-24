import { onValue, ref, update } from "firebase/database";
import { db } from "../config/firebase";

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