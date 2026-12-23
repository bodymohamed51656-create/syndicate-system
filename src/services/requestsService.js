import {
  equalTo,
  get,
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

export const REQUEST_STATUS_META = {
  draft: { label: "مسودة", cls: "border-slate-200 bg-slate-100 text-slate-700" },
  pending_review: { label: "قيد المراجعة", cls: "border-blue-200 bg-blue-50 text-blue-700" },
  needs_info: { label: "مطلوب استكمال", cls: "border-amber-200 bg-amber-50 text-amber-800" },
  awaiting_payment: {
    label: "بانتظار السداد بالخزينة",
    cls: "border-indigo-200 bg-indigo-50 text-indigo-700",
  },
  issued: { label: "معتمد وصادر", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  rejected: { label: "مرفوض", cls: "border-rose-200 bg-rose-50 text-rose-700" },
};

export function normalizeAuditLog(raw) {
  if (!raw) return [];
  const list = Array.isArray(raw) ? raw.filter(Boolean) : Object.values(raw).filter(Boolean);
  return [...list].sort((a, b) => (a.at || "").localeCompare(b.at || ""));
}

export function normalizeServices(rawVal) {
  if (!rawVal) return [];
  return Object.entries(rawVal).map(([key, item]) => ({
    ...item,
    id: item.id || key,
    fee: Number(item.fee || 0),
    requiredDocs: Array.isArray(item.requiredDocs)
      ? item.requiredDocs
      : Array.isArray(item.documents)
      ? item.documents
      : [],
  }));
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
  const year = new Date().getFullYear();
  const tail = String(Date.now()).slice(-5);
  return `REQ-${year}-${tail}`;
}

export async function saveEngineerRequest({
  existingId = null,
  status = "draft",
  engineer,
  service,
  notes = "",
  checkedDocs = [],
  attachments = [],
  contactPhone = "",
  deliveryMethod = "branch",
}) {
  const now = new Date().toISOString();
  const safeStatus = status === "pending_review" ? "pending_review" : "draft";

  // تأكيد ربط كل مستند مطلوب بملف فعلي قبل الإرسال للمراجعة
  if (safeStatus === "pending_review") {
    const missingDocs = getMissingRequiredDocs(service, attachments);
    if (missingDocs.length > 0) {
      throw new Error(
        `لا يمكن إرسال الطلب قبل إرفاق جميع المستندات المطلوبة: ${missingDocs.join("، ")}`
      );
    }
  }

  // لا يُسمح باعتبار المستند مؤكداً إلا إذا كان له ملف مربوط فعلياً
  const verifiedCheckedDocs = (Array.isArray(service?.requiredDocs) ? service.requiredDocs : []).filter(
    (docName) => attachments.some((att) => att && att.docName === docName && att.name)
  );
  const finalCheckedDocs = verifiedCheckedDocs.length > 0 ? verifiedCheckedDocs : checkedDocs.filter(() => false);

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
      checkedDocs: finalCheckedDocs,
      attachments,
      contactPhone: contactPhone.trim(),
      deliveryMethod,
      status: safeStatus,
      updatedAt: now,
    };
    if (safeStatus === "pending_review") {
      patch.submittedAt = now;
      patch.adminNote = "";
    }

    await update(ref(db, `requests/${existingId}`), patch);

    if (safeStatus === "pending_review") {
      await push(ref(db, `requests/${existingId}/auditLog`), {
        action: "إرسال / إعادة إرسال الطلب للمراجعة",
        status: "pending_review",
        by: engineer.fullName || engineer.email || "مهندس",
        role: "engineer",
        note: notes.trim() ? "تم إرفاق ملاحظات المهندس." : "",
        at: now,
      });
    }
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
    checkedDocs: finalCheckedDocs,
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

  await set(newRef, record);
  return newRef.key;
}

export async function deleteDraftRequest(reqId) {
  await remove(ref(db, `requests/${reqId}`));
}

export async function adminDecideRequest({
  reqId,
  newStatus,
  adminNote = "",
  adminName = "مسؤول النقابة",
}) {
  // منع اتخاذ قرار ثانٍ على نفس الطلب وهو خارج حالة المراجعة
  const statusSnap = await get(ref(db, `requests/${reqId}/status`));
  const currentStatus = statusSnap.exists() ? statusSnap.val() : null;
  if (currentStatus !== "pending_review") {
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
    [`requests/${reqId}/status`]: newStatus,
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