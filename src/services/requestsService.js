import {
  equalTo,
  get,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  runTransaction,
  set,
  update,
} from "firebase/database";
import { db } from "../config/firebase";
import { OFFICIAL_SERVICE_CATEGORIES } from "../data/seedData";
import { deleteRequestAttachments } from "./attachmentsService";
import { todayCairoIso } from "../utils/date";
import { generateSecureDigits } from "../utils/validation";

const DEPRECATED_SERVICE_IDS = new Set(["srv_renew", "srv_card"]);

export const REQUEST_STATUS_META = {
  draft: { label: "مسودة", cls: "border-outline-variant bg-surface-container text-on-surface-variant" },
  pending_review: { label: "قيد المراجعة", cls: "border-primary/25 bg-primary-tint text-on-primary-tint" },
  needs_info: { label: "مطلوب استكمال", cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container" },
  awaiting_payment: {
    label: "بانتظار السداد بالخزينة",
    cls: "border-primary/20 bg-surface-container-high text-primary",
  },
  issued: { label: "معتمد وصادر", cls: "border-secondary/30 bg-secondary-container text-on-secondary-container" },
  rejected: { label: "مرفوض", cls: "border-error/30 bg-error-container text-on-error-container" },
};

export function normalizeAuditLog(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw.filter(Boolean) : Object.values(raw).filter(Boolean);
  return [...list].sort((a, b) => (a.at || "").localeCompare(b.at || ""));
}

export function normalizeServices(rawVal) {
  if (!rawVal) return [];
  const categoryOrder = new Map(
    OFFICIAL_SERVICE_CATEGORIES.map((cat, idx) => [cat, idx])
  );
  return Object.entries(rawVal)
    .filter(([key, item]) => {
      if (!item || typeof item !== "object") return false;
      const resolvedId = item.id || key;
      return !DEPRECATED_SERVICE_IDS.has(resolvedId) && !DEPRECATED_SERVICE_IDS.has(key);
    })
    .map(([key, item]) => ({
      ...item,
      id: item.id || key,
      fee: Number(item.fee || 0),
      requiredDocs: Array.isArray(item.requiredDocs)
        ? item.requiredDocs
        : Array.isArray(item.documents)
        ? item.documents
        : [],
    }))
    .sort((a, b) => {
      const catA = categoryOrder.has(a.category) ? categoryOrder.get(a.category) : 99;
      const catB = categoryOrder.has(b.category) ? categoryOrder.get(b.category) : 99;
      return catA - catB;
    });
}

export function getMissingRequiredDocs(service, attachments = []) {
  const requiredDocs = Array.isArray(service?.requiredDocs) ? service.requiredDocs : [];
  if (!requiredDocs.length) return [];
  const safeAttachments = Array.isArray(attachments) ? attachments : [];
  return requiredDocs.filter(
    (docName) => !safeAttachments.some((att) => att && att.docName === docName && att.name)
  );
}

export function subscribeServices(callback, onError) {
  return onValue(
    ref(db, "services"),
    (snap) => callback(snap.exists() ? normalizeServices(snap.val()) : []),
    onError
  );
}

export function subscribeMyRequests(uid, callback, onError) {
  const q = query(ref(db, "requests"), orderByChild("engineerId"), equalTo(uid));
  return onValue(
    q,
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({
          id,
          ...item,
          auditLog: normalizeAuditLog(item.auditLog),
        }))
        .sort((a, b) =>
          (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || "")
        );
      callback(list);
    },
    onError
  );
}

export function subscribeAllRequests(callback, onError) {
  return onValue(
    ref(db, "requests"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({
          id,
          ...item,
          auditLog: normalizeAuditLog(item.auditLog),
        }))
        .sort((a, b) =>
          (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || "")
        );
      callback(list);
    },
    onError
  );
}

export async function getRequestById(reqId) {
  const snap = await get(ref(db, `requests/${reqId}`));
  if (!snap.exists()) return null;
  const val = snap.val();
  return {
    id: reqId,
    ...val,
    auditLog: normalizeAuditLog(val.auditLog),
  };
}

function makeReferenceCode() {
  const year = todayCairoIso().slice(0, 4);
  return `REQ-${year}-${generateSecureDigits(6)}`;
}

export async function saveEngineerRequest({
  existingId = null,
  status = "draft",
  engineer,
  service,
  notes = "",
  attachments = [],
  contactPhone = "",
  deliveryMethod = "branch",
  aiPrecheck = null,
}) {
  const now = new Date().toISOString();
  const safeStatus = status === "pending_review" ? "pending_review" : "draft";

  if (safeStatus === "pending_review") {
    const missingDocs = getMissingRequiredDocs(service, attachments);
    if (missingDocs.length > 0) {
      throw new Error(
        `لا يمكن إرسال الطلب قبل إرفاق جميع المستندات المطلوبة: ${missingDocs.join("، ")}`
      );
    }
  }

  const requiredDocs = Array.isArray(service?.requiredDocs) ? service.requiredDocs : [];
  const verifiedCheckedDocs = requiredDocs.filter((docName) =>
    attachments.some((att) => att && att.docName === docName && att.name)
  );

  if (existingId) {
    const currentSnap = await get(ref(db, `requests/${existingId}/status`));
    if (!currentSnap.exists()) {
      throw new Error("الطلب غير موجود أو تم حذفه.");
    }
    const currentStatus = currentSnap.val();
    if (currentStatus !== "draft" && currentStatus !== "needs_info") {
      throw new Error("لا يمكن تعديل هذا الطلب في حالته الحالية.");
    }
    if (currentStatus === "needs_info" && safeStatus === "draft") {
      throw new Error("هذا الطلب مطلوب استكماله — أعد إرساله للمراجعة بدلاً من حفظه كمسودة.");
    }

    const patch = {
      serviceId: service.id,
      serviceTitle: service.title,
      serviceCategory: service.category || "",
      fee: Number(service.fee || 0),
      notes: notes.trim(),
      checkedDocs: verifiedCheckedDocs,
      attachments,
      contactPhone: contactPhone.trim(),
      deliveryMethod,
      status: safeStatus,
      updatedAt: now,
    };
    if (aiPrecheck && typeof aiPrecheck === "object") {
      patch.aiPrecheck = aiPrecheck;
    }
    if (safeStatus === "pending_review") {
      patch.submittedAt = now;
      patch.adminNote = "";
      const logKey = push(ref(db, `requests/${existingId}/auditLog`)).key;
      patch[`auditLog/${logKey}`] = {
        action: "إرسال / إعادة إرسال الطلب للمراجعة",
        status: "pending_review",
        by: engineer.fullName || engineer.email || "مهندس",
        role: "engineer",
        note: notes.trim() ? "تم إرفاق ملاحظات المهندس." : "",
        at: now,
      };
    }

    await update(ref(db, `requests/${existingId}`), patch);
    return existingId;
  }

  const newRef = push(ref(db, "requests"));
  const logKey = push(ref(db, `requests/${newRef.key}/auditLog`)).key;
  const referenceCode = makeReferenceCode();

  const record = {
    referenceCode,
    engineerId: engineer.id,
    engineerName: engineer.fullName || engineer.email || "مهندس",
    syndicateId: engineer.syndicateId || "—",
    division: engineer.division || "—",
    branch: engineer.branch || "—",
    serviceId: service.id,
    serviceTitle: service.title,
    serviceCategory: service.category || "",
    fee: Number(service.fee || 0),
    notes: notes.trim(),
    checkedDocs: verifiedCheckedDocs,
    attachments,
    contactPhone: contactPhone.trim() || engineer.phone || "",
    deliveryMethod,
    status: safeStatus,
    adminNote: "",
    receiptNumber: "",
    certCode: "",
    createdAt: now,
    updatedAt: now,
    submittedAt: safeStatus === "pending_review" ? now : "",
    auditLog: {
      [logKey]: {
        action: safeStatus === "pending_review" ? "تقديم الطلب للمراجعة" : "حفظ كمسودة",
        status: safeStatus,
        by: engineer.fullName || engineer.email || "مهندس",
        role: "engineer",
        note: "",
        at: now,
      },
    },
  };

  if (aiPrecheck && typeof aiPrecheck === "object") {
    record.aiPrecheck = aiPrecheck;
  }

  await set(newRef, record);
  return newRef.key;
}

export async function deleteDraftRequest(reqId) {
  if (!reqId) throw new Error("معرف الطلب غير صالح.");
  const statusSnap = await get(ref(db, `requests/${reqId}/status`));
  if (!statusSnap.exists()) {
    throw new Error("الطلب غير موجود أو تم حذفه مسبقاً.");
  }
  if (statusSnap.val() !== "draft") {
    throw new Error("لا يمكن حذف إلا المسودات غير المرسلة للمراجعة.");
  }
  // Delete attachments BEFORE removing the request so RTDB rules can still verify engineerId ownership
  await deleteRequestAttachments(reqId).catch(() => {});
  await remove(ref(db, `requests/${reqId}`));
}

export async function adminDecideRequest({
  reqId,
  newStatus,
  adminNote = "",
  adminName = "مسؤول النقابة",
}) {
  if (newStatus === "awaiting_payment") {
    const feeSnap = await get(ref(db, `requests/${reqId}/fee`));
    if (feeSnap.exists() && Number(feeSnap.val() || 0) <= 0) {
      throw new Error("الخدمات المجانية لا تُحال إلى الخزينة — اعتمدها مباشرة من صفحة المراجعة.");
    }
  }

  const statusRef = ref(db, `requests/${reqId}/status`);
  const tx = await runTransaction(statusRef, (current) => {
    if (current === "pending_review") return newStatus;
    return undefined;
  });

  if (!tx.committed) {
    throw new Error("تم اتخاذ قرار مسبقاً لهذا الطلب ولا يمكن تعديل القرار حالياً.");
  }

  const now = new Date().toISOString();
  const actionMap = {
    awaiting_payment: "اعتماد مبدئي وإحالة للخزينة",
    needs_info: "طلب استكمال بيانات أو مستندات",
    rejected: "رفض الطلب",
  };

  const logKey = push(ref(db, `requests/${reqId}/auditLog`)).key;
  const patch = {
    [`requests/${reqId}/adminNote`]: adminNote.trim(),
    [`requests/${reqId}/reviewedBy`]: adminName,
    [`requests/${reqId}/reviewedAt`]: now,
    [`requests/${reqId}/updatedAt`]: now,
    [`requests/${reqId}/auditLog/${logKey}`]: {
      action: actionMap[newStatus] || `تحديث الحالة إلى ${newStatus}`,
      status: newStatus,
      by: adminName,
      role: "admin",
      note: adminNote.trim(),
      at: now,
    },
  };

  await update(ref(db), patch);
}