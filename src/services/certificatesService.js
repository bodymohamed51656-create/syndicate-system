import { get, ref, set, update } from "firebase/database";
import { db } from "../config/firebase";

export function generateCertCode(prefix = "BEH") {
  const year = new Date().getFullYear();
  const rand = Math.floor(1000 + Math.random() * 9000);
  const stamp = String(Date.now()).slice(-2);
  return `${prefix}-${year}-${rand}${stamp}`;
}

export function oneYearFromNowIso() {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

export function buildCertificateRecord({
  certCode,
  request,
  receiptNumber = "FREE",
  issuedBy = "مسؤول النقابة",
  expiresAt = "",
}) {
  const issuedAt = new Date().toISOString().slice(0, 10);
  const validUntil = expiresAt || oneYearFromNowIso();

  return {
    certCode,
    requestId: request.id || "",
    engineerId: request.engineerId,
    engineerName: request.engineerName || "مهندس",
    syndicateId: request.syndicateId || "—",
    division: request.division || "—",
    branch: request.branch || "—",
    serviceId: request.serviceId || "",
    serviceTitle: request.serviceTitle || "شهادة نقابية",
    type: request.serviceTitle || "شهادة نقابية",
    fee: Number(request.fee || 0),
    receiptNumber: receiptNumber.trim() || "—",
    issuedAt,
    expiresAt: validUntil,
    validUntil,
    status: "valid",
    issuedBy,
    createdAt: new Date().toISOString(),
  };
}

export async function issueCertificateForFreeRequest({
  request,
  adminName = "مسؤول النقابة",
  activateSubscription = false,
  subscriptionExpiry = "",
}) {
  // منع إصدار شهادة مكررة لو تم البت في الطلب مسبقاً
  const statusSnap = await get(ref(db, `requests/${request.id}/status`));
  const currentStatus = statusSnap.exists() ? statusSnap.val() : null;
  if (currentStatus !== "pending_review") {
    throw new Error("تم البت في هذا الطلب مسبقاً ولا يمكن إصدار شهادة مكررة.");
  }

  const now = new Date().toISOString();
  const certCode = generateCertCode("BEH");
  const validUntil = subscriptionExpiry || oneYearFromNowIso();
  const cert = buildCertificateRecord({
    certCode,
    request,
    receiptNumber: "مجاني",
    issuedBy: adminName,
    expiresAt: validUntil,
  });

  const patch = {
    [`certificates/${certCode}`]: cert,
    [`requests/${request.id}/status`]: "issued",
    [`requests/${request.id}/certCode`]: certCode,
    [`requests/${request.id}/receiptNumber`]: "مجاني",
    [`requests/${request.id}/issuedAt`]: now,
    [`requests/${request.id}/updatedAt`]: now,
    [`requests/${request.id}/reviewedBy`]: adminName,
  };

  const logKey = `${Date.now()}_issued`;
  patch[`requests/${request.id}/auditLog/${logKey}`] = {
    action: "اعتماد وإصدار الوثيقة الرقمية (خدمة مجانية)",
    status: "issued",
    by: adminName,
    role: "admin",
    note: `كود الشهادة: ${certCode}`,
    at: now,
  };

  if (activateSubscription && request.engineerId) {
    patch[`engineers/${request.engineerId}/subscriptionStatus`] = "active";
    patch[`engineers/${request.engineerId}/subscriptionExpiry`] = validUntil;
    patch[`engineers/${request.engineerId}/cardCertCode`] = certCode;
  }

  await update(ref(db), patch);
  return { certCode, validUntil };
}

export async function verifyCertificateByCode(certCode) {
  const snap = await get(ref(db, `certificates/${certCode.trim().toUpperCase()}`));
  return snap.exists() ? snap.val() : null;
}

export async function revokeCertificate(certCode, reason = "") {
  await update(ref(db, `certificates/${certCode}`), {
    status: "revoked",
    revokeReason: reason.trim(),
    revokedAt: new Date().toISOString(),
  });
}

export async function saveCertificateRaw(certCode, record) {
  await set(ref(db, `certificates/${certCode}`), record);
}