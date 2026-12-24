import { onValue, push, ref, remove, set, update } from "firebase/database";
import { db } from "../config/firebase";

export function subscribeCommittees(callback, onError) {
  return onValue(
    ref(db, "committees"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val() || {})
        .filter(([, item]) => item && typeof item === "object")
        .map(([id, item]) => ({
          id,
          ...item,
          responsibilities: Array.isArray(item.responsibilities)
            ? item.responsibilities.filter(Boolean)
            : typeof item.responsibilities === "object" && item.responsibilities
            ? Object.values(item.responsibilities).filter(Boolean)
            : [],
        }))
        .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "ar"));
      callback(list);
    },
    onError
  );
}

export async function saveCommitteeItem(data, existingId = null) {
  const now = new Date().toISOString();
  const responsibilities = Array.isArray(data.responsibilities)
    ? data.responsibilities.map((r) => String(r).trim()).filter(Boolean)
    : String(data.responsibilities || "")
        .split(/\r?\n|،/)
        .map((r) => r.trim())
        .filter(Boolean);

  const payload = {
    name: String(data.name || "").trim(),
    icon: String(data.icon || "groups").trim(),
    description: String(data.description || "").trim(),
    responsibilities,
    chairTitle: String(data.chairTitle || "").trim(),
    meetingSchedule: String(data.meetingSchedule || "").trim(),
    contactEmail: String(data.contactEmail || "").trim(),
    active: data.active !== false,
    updatedAt: now,
  };

  if (existingId) {
    await update(ref(db, `committees/${existingId}`), payload);
    return existingId;
  }

  const newRef = push(ref(db, "committees"));
  await set(newRef, { ...payload, createdAt: now });
  return newRef.key;
}

export async function deleteCommitteeItem(id) {
  await remove(ref(db, `committees/${id}`));
}
