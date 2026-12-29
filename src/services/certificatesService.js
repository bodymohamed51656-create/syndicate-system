import { get, onValue, ref, remove, runTransaction, set, update } from "firebase/database";
import { db } from "../config/firebase";
import { oneYearFromNowCairoIso, todayCairoIso } from "../utils/date";
import { generateSecureDigits, sanitizeCertCode } from "../utils/validation";

export function generateCertCode(prefix = "BEH") {
  const year = todayCairoIso().slice(0, 4);
  const digits = generateSecureDigits(6);
  return `${prefix}-${year}-${digits}`;
}

export function oneYearFromNowIso() {
  return oneYearFromNowCairoIso();
}

export function buildCertificateRecord({
  certCode,
  request,
  receiptNumber = "FREE",
  issuedBy = "مسؤول النقابة",
  expiresAt = "",
}) {
  const issuedAt = todayCairoIso();
  const validUntil = expiresAt || oneYearFromNowCairoIso();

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
  adminNote = "",
  activateSubscription = false,
  subscriptionExpiry = "",
}) {
  const now = new Date().toISOString();
  const certCode = generateCertCode("BEH");
  const validUntil = subscriptionExpiry || oneYearFromNowCairoIso();
  const trimmedNote = String(adminNote || "").trim();
  const cert = buildCertificateRecord({
    certCode,
    request,
    receiptNumber: "مجاني",
    issuedBy: adminName,
    expiresAt: validUntil,
  });

  // Pre-write certificate with a unique random code, then claim pending_review -> issued atomically
  // so no intermediate "issuing" status can ever get stuck in the database.
  await set(ref(db, `certificates/${certCode}`), cert);

  const statusRef = ref(db, `requests/${request.id}/status`);
  const tx = await runTransaction(statusRef, (current) => {
    if (current === "pending_review") return "issued";
    return undefined;
  });

  if (!tx.committed) {
    await remove(ref(db, `certificates/${certCode}`)).catch(() => {});
    throw new Error("تم البت في هذا الطلب مسبقاً ولا يمكن إصدار شهادة مكررة.");
  }

  const patch = {
    [`requests/${request.id}/certCode`]: certCode,
    [`requests/${request.id}/receiptNumber`]: "مجاني",
    [`requests/${request.id}/adminNote`]: trimmedNote,
    [`requests/${request.id}/issuedAt`]: now,
    [`requests/${request.id}/reviewedAt`]: now,
    [`requests/${request.id}/updatedAt`]: now,
    [`requests/${request.id}/reviewedBy`]: adminName,
  };

  const logKey = `${Date.now()}_issued`;
  patch[`requests/${request.id}/auditLog/${logKey}`] = {
    action: "موافقة واعتماد الطلب مباشرة (خدمة مجانية بدون خزينة)",
    status: "issued",
    by: adminName,
    role: "admin",
    note: trimmedNote ? `${trimmedNote} — كود التوثيق: ${certCode}` : `كود التوثيق: ${certCode}`,
    at: now,
  };

  if (activateSubscription && request.engineerId) {
    patch[`engineers/${request.engineerId}/subscriptionStatus`] = "active";
    patch[`engineers/${request.engineerId}/subscriptionExpiry`] = validUntil;
    patch[`engineers/${request.engineerId}/cardCertCode`] = certCode;
    patch[`engineers/${request.engineerId}/verifiedBySyndicate`] = true;
  }

  try {
    await update(ref(db), patch);
  } catch (err) {
    await Promise.all([
      set(statusRef, "pending_review").catch(() => {}),
      remove(ref(db, `certificates/${certCode}`)).catch(() => {}),
    ]);
    throw err;
  }

  return { certCode, validUntil };
}

export async function verifyCertificateByCode(rawCertCode) {
  const certCode = sanitizeCertCode(rawCertCode);
  if (!certCode) return null;
  const snap = await get(ref(db, `certificates/${certCode}`));
  return snap.exists() ? snap.val() : null;
}

/**
 * Subscribes to live status changes for a single certificate code (used by VerifyCert).
 */
export function subscribeCertificateByCode(rawCertCode, callback, onError) {
  const certCode = sanitizeCertCode(rawCertCode);
  if (!certCode) {
    callback(null);
    return () => {};
  }
  return onValue(
    ref(db, `certificates/${certCode}`),
    (snap) => callback(snap.exists() ? snap.val() : null),
    onError
  );
}

export async function revokeCertificate(rawCertCode, reason = "") {
  const certCode = sanitizeCertCode(rawCertCode);
  if (!certCode) throw new Error("كود الشهادة غير صالح.");
  await update(ref(db, `certificates/${certCode}`), {
    status: "revoked",
    revokeReason: reason.trim(),
    revokedAt: new Date().toISOString(),
  });
}

export async function saveCertificateRaw(rawCertCode, record) {
  const certCode = sanitizeCertCode(rawCertCode);
  if (!certCode) throw new Error("كود الشهادة غير صالح.");
  await set(ref(db, `certificates/${certCode}`), record);
}

/**
 * Subscribes to all issued certificates (newest first) for admin management.
 */
export function subscribeAllCertificates(callback, onError) {
  return onValue(
    ref(db, "certificates"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val() || {})
        .filter(([, item]) => item && typeof item === "object")
        .map(([code, item]) => ({ certCode: item.certCode || code, ...item }))
        .sort((a, b) =>
          String(b.createdAt || b.issuedAt || "").localeCompare(
            String(a.createdAt || a.issuedAt || "")
          )
        );
      callback(list);
    },
    onError
  );
}