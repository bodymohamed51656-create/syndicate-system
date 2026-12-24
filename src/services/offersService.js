import {
  equalTo,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  set,
  update,
} from "firebase/database";
import { db } from "../config/firebase";
import { todayCairoIso } from "../utils/date";

export const todayIso = todayCairoIso;

export function subscribeActiveOffers(callback, onError) {
  const q = query(ref(db, "offers"), orderByChild("status"), equalTo("active"));
  return onValue(
    q,
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const today = todayIso();
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .filter((item) => !item.expiresAt || item.expiresAt >= today)
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      callback(list);
    },
    onError
  );
}

export function subscribeAllOffers(callback, onError) {
  return onValue(
    ref(db, "offers"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      callback(list);
    },
    onError
  );
}

export function subscribeMedicalNetwork(callback, onError) {
  return onValue(
    ref(db, "medicalNetwork"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val()).map(([id, item]) => ({
        id,
        ...item,
      }));
      callback(list);
    },
    onError
  );
}

export async function saveOfferItem(data, existingId = null) {
  const now = new Date().toISOString();
  const payload = {
    providerName: data.providerName.trim(),
    category: data.category,
    offerTitle: data.offerTitle.trim(),
    discountText: data.discountText.trim(),
    terms: (data.terms || "").trim(),
    validFrom: data.validFrom || "",
    expiresAt: data.expiresAt || "",
    contact: (data.contact || "").trim(),
    updatedAt: now,
  };

  if (existingId) {
    await update(ref(db, `offers/${existingId}`), payload);
    return existingId;
  }

  const newRef = push(ref(db, "offers"));
  await set(newRef, {
    ...payload,
    status: "active",
    createdBy: data.createdBy || "مسؤول النقابة",
    createdAt: now,
  });
  return newRef.key;
}

export async function setOfferStatus(id, status) {
  await update(ref(db, `offers/${id}`), {
    status,
    updatedAt: new Date().toISOString(),
  });
}

export async function deactivateOffersBatch(ids) {
  if (!ids.length) return;
  const now = new Date().toISOString();
  const patch = {};
  ids.forEach((id) => {
    patch[`offers/${id}/status`] = "inactive";
    patch[`offers/${id}/updatedAt`] = now;
  });
  await update(ref(db), patch);
}

export async function deleteOfferItem(id) {
  await remove(ref(db, `offers/${id}`));
}