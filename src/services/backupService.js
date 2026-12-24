import { get, ref, set, update } from "firebase/database";
import { db } from "../config/firebase";
import { BACKUP_COLLECTIONS, validateBackupObject } from "../utils/backupValidation";

export { BACKUP_COLLECTIONS };

const ALLOWED_COLLECTION_SET = new Set(BACKUP_COLLECTIONS);

export async function exportBackupJson() {
  const skippedCollections = [];
  const data = {};

  // Read all collections except requestAttachments first so we can fall back per-request if root read is denied
  const primaryCollections = BACKUP_COLLECTIONS.filter((name) => name !== "requestAttachments");

  await Promise.all(
    primaryCollections.map(async (name) => {
      try {
        const snap = await get(ref(db, name));
        data[name] = snap.exists() ? snap.val() : {};
      } catch (err) {
        console.warn(`exportBackupJson skipped "${name}":`, err?.message || err);
        skippedCollections.push(name);
        data[name] = {};
      }
    })
  );

  // Try root read of requestAttachments; if RTDB rules only allow $reqId reads, fetch per request ID
  try {
    const snap = await get(ref(db, "requestAttachments"));
    data.requestAttachments = snap.exists() ? snap.val() : {};
  } catch {
    const reqIds = Object.keys(data.requests || {});
    if (reqIds.length === 0) {
      data.requestAttachments = {};
    } else {
      const perReqEntries = await Promise.all(
        reqIds.map(async (reqId) => {
          try {
            const snap = await get(ref(db, `requestAttachments/${reqId}`));
            return snap.exists() ? [reqId, snap.val()] : null;
          } catch {
            return null;
          }
        })
      );
      data.requestAttachments = Object.fromEntries(perReqEntries.filter(Boolean));
    }
  }

  if (skippedCollections.length === primaryCollections.length) {
    throw new Error(
      "تعذر قراءة بيانات قاعدة البيانات (تحقق من صلاحيات الحساب ونشر database.rules.json في Firebase)."
    );
  }

  const counts = {};
  let totalRecords = 0;

  Object.entries(data).forEach(([key, val]) => {
    const count =
      key === "meta"
        ? val && Object.keys(val).length
          ? 1
          : 0
        : val && typeof val === "object"
        ? Object.keys(val).length
        : 0;
    counts[key] = count;
    totalRecords += count;
  });

  const payload = {
    project: "Smart Syndicate 360 - نقابة المهندسين بالبحيرة",
    schemaVersion: "2.0",
    exportedAt: new Date().toISOString(),
    counts,
    data,
  };

  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `smart-syndicate-backup-${dateTag}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { filename, totalRecords, counts, skippedCollections };
}

/**
 * Parses and validates an uploaded backup JSON file before previewing or restoring.
 * Explicitly strips any non-whitelisted keys (including "admins").
 */
export async function parseAndValidateBackupFile(file) {
  if (!file) throw new Error("لم يتم اختيار ملف نسخة احتياطية.");
  if (file.size > 25 * 1024 * 1024) {
    throw new Error("حجم ملف النسخة الاحتياطية كبير جداً (الحد الأقصى 25 MB).");
  }

  let parsed;
  try {
    const text = await file.text();
    parsed = JSON.parse(text);
  } catch {
    throw new Error("ملف JSON غير صالح أو تالف.");
  }

  return validateBackupObject(parsed);
}

/**
 * Restores a validated backup payload into Firebase RTDB.
 * mode: "merge" (patches records without deleting extras) | "replace" (replaces each included collection).
 */
export async function restoreBackupPayload(payload, { mode = "merge" } = {}) {
  const sourceData = payload?.data;
  if (!sourceData || typeof sourceData !== "object") {
    throw new Error("بيانات الاستعادة غير صالحة.");
  }

  const safeEntries = Object.entries(sourceData).filter(
    ([key, val]) => ALLOWED_COLLECTION_SET.has(key) && val && typeof val === "object"
  );

  if (safeEntries.length === 0) {
    throw new Error("لا توجد جداول مسموح باستعادتها.");
  }

  let totalRecords = 0;

  if (mode === "replace") {
    await Promise.all(
      safeEntries.map(async ([collection, val]) => {
        totalRecords += collection === "meta" ? 1 : Object.keys(val).length;
        await set(ref(db, collection), val);
      })
    );
  } else {
    const patch = {};
    safeEntries.forEach(([collection, val]) => {
      if (collection === "meta") {
        patch["meta"] = val;
        totalRecords += 1;
        return;
      }
      Object.entries(val).forEach(([recordId, record]) => {
        patch[`${collection}/${recordId}`] = record;
        totalRecords += 1;
      });
    });
    await update(ref(db), patch);
  }

  return {
    restoredCollections: safeEntries.length,
    totalRecords,
  };
}