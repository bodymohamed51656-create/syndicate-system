import { get, ref, remove, set } from "firebase/database";
import { db } from "../config/firebase";
import { toSafeAttachmentKey } from "../utils/validation";

/**
 * Stores heavy attachment previews outside /requests to keep list subscriptions fast on Spark.
 */
export async function saveRequestAttachments(requestId, items = []) {
  if (!requestId) return;
  const safeItems = Array.isArray(items) ? items : [];
  const validItems = safeItems.filter((item) => item && item.previewUrl);

  if (validItems.length === 0) return;

  const payload = {};
  const now = new Date().toISOString();

  validItems.forEach((item, index) => {
    const key = item.key || toSafeAttachmentKey(item.docName || item.name, index);
    payload[key] = {
      key,
      docName: item.docName || "",
      name: item.name || "attachment",
      mimeType: item.mimeType || item.type || "image/jpeg",
      sizeKb: Number(item.sizeKb || 1),
      previewUrl: item.previewUrl,
      storageType: item.storageType || "rtdb_compressed",
      updatedAt: now,
    };
  });

  await set(ref(db, `requestAttachments/${requestId}`), payload);
}

/**
 * Loads attachment previews on demand for a single request.
 */
export async function getRequestAttachments(requestId) {
  if (!requestId) return [];
  const snap = await get(ref(db, `requestAttachments/${requestId}`));
  if (!snap.exists()) return [];
  const val = snap.val();
  if (Array.isArray(val)) return val.filter(Boolean);
  return Object.entries(val || {})
    .filter(([, item]) => item && typeof item === "object")
    .map(([key, item]) => ({ key, ...item }));
}

/**
 * Removes stored attachment previews for a request (e.g., when deleting a draft).
 */
export async function deleteRequestAttachments(requestId) {
  if (!requestId) return;
  await remove(ref(db, `requestAttachments/${requestId}`));
}
