import { limitToLast, onValue, orderByChild, push, query, ref, set } from "firebase/database";
import { db } from "../config/firebase";

export const AUDIT_ENTITY_LABELS = {
  request: "الطلبات",
  treasury: "الخزينة",
  news: "الأخبار",
  offer: "العروض",
  opportunity: "الوظائف والتدريب",
  complaint: "الشكاوى",
  notification: "الإشعارات",
  member: "الأعضاء",
  certificate: "الشهادات",
  staff: "الموظفون والصلاحيات",
  backup: "النسخ الاحتياطي",
  committee: "اللجان",
  library: "المكتبة",
  education: "التعليمية",
  salary: "دليل الرواتب",
};

/**
 * Appends an immutable audit entry under systemAuditLog.
 */
export async function recordSystemAudit({
  action,
  entity = "request",
  entityId = "",
  summary = "",
  actorName = "مسؤول النقابة",
  actorUid = "",
  meta = null,
}) {
  const newRef = push(ref(db, "systemAuditLog"));
  const payload = {
    action: String(action || "").trim().slice(0, 160),
    entity: String(entity || "request").trim(),
    entityId: String(entityId || "").trim().slice(0, 120),
    summary: String(summary || "").trim().slice(0, 400),
    actorName: String(actorName || "مسؤول النقابة").trim().slice(0, 120),
    actorUid: String(actorUid || "").trim(),
    at: new Date().toISOString(),
  };

  if (meta && typeof meta === "object") {
    payload.meta = meta;
  }

  await set(newRef, payload);
  return newRef.key;
}

/**
 * Non-blocking wrapper so a secondary audit write error never aborts primary user flows.
 */
export async function recordSystemAuditSafe(entry) {
  try {
    await recordSystemAudit(entry);
  } catch (err) {
    console.warn("recordSystemAuditSafe skipped:", err);
  }
}

/**
 * Subscribes to the most recent system-wide audit entries (newest first).
 */
export function subscribeSystemAuditLog(callback, onError, maxItems = 100) {
  const q = query(ref(db, "systemAuditLog"), orderByChild("at"), limitToLast(maxItems));
  return onValue(
    q,
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val() || {})
        .filter(([, val]) => val && typeof val === "object")
        .map(([id, val]) => ({ id, ...val }))
        .sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
      callback(list);
    },
    onError
  );
}
