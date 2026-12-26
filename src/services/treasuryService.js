import {
  equalTo,
  get,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  runTransaction,
  set,
  update,
} from "firebase/database";
import { db } from "../config/firebase";
import { oneYearFromNowCairoIso, todayCairoIso } from "../utils/date";
import { generateSecureDigits } from "../utils/validation";
import { buildCertificateRecord, generateCertCode } from "./certificatesService";

export const TREASURY_PERIODS = [
  "09:00 ص – 11:00 ص",
  "11:00 ص – 01:00 م",
  "01:00 م – 03:00 م",
];

export const MAX_SLOTS_PER_PERIOD = 20;

export function subscribeMyTreasurySlots(uid, callback, onError) {
  const q = query(ref(db, "treasurySlots"), orderByChild("engineerId"), equalTo(uid));
  return onValue(
    q,
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.date || "").localeCompare(a.date || ""));
      callback(list);
    },
    onError
  );
}

export function subscribeAllTreasurySlots(callback, onError) {
  return onValue(
    ref(db, "treasurySlots"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => {
          const d = (a.date || "").localeCompare(b.date || "");
          if (d !== 0) return d;
          return (a.createdAt || "").localeCompare(b.createdAt || "");
        });
      callback(list);
    },
    onError
  );
}

function makeTicketCode(dateStr) {
  const day = (dateStr || "").slice(8, 10) || "00";
  return `T${day}-${generateSecureDigits(4)}`;
}

function getPeriodKey(timeSlot) {
  const idx = TREASURY_PERIODS.indexOf(timeSlot);
  return idx >= 0 ? `p${idx}` : "p0";
}

export async function bookTreasurySlot({ request, engineer, date, timeSlot }) {
  const today = todayCairoIso();
  if (!date || date < today) {
    throw new Error("لا يمكن حجز موعد في تاريخ سابق لليوم.");
  }
  if (!request?.id || !engineer?.id) {
    throw new Error("بيانات الطلب أو المهندس غير مكتملة.");
  }
  if (Number(request.fee || 0) <= 0) {
    throw new Error("الخدمات المجانية لا تتطلب حجز موعد بالخزينة — يتم اعتمادها مباشرة من الإدارة.");
  }
  if (request.status && request.status !== "awaiting_payment") {
    throw new Error("لا يمكن حجز موعد خزينة إلا للطلبات المعتمدة مبدئياً وبانتظار السداد.");
  }

  // Query only the engineer's own slots (compliant with RTDB security rules)
  const mySlotsQuery = query(
    ref(db, "treasurySlots"),
    orderByChild("engineerId"),
    equalTo(engineer.id)
  );
  const mySlotsSnap = await get(mySlotsQuery);
  if (mySlotsSnap.exists()) {
    const existingList = Object.values(mySlotsSnap.val() || {});
    const duplicate = existingList.find(
      (s) =>
        s &&
        s.requestId === request.id &&
        (s.status === "booked" || s.status === "paid")
    );
    if (duplicate) {
      throw new Error(
        duplicate.status === "paid"
          ? "تم سداد هذا الطلب بالفعل ولا يحتاج لحجز موعد جديد."
          : `يوجد موعد خزينة محجوز بالفعل لهذا الطلب (${duplicate.date} — ${duplicate.ticketCode || "—"}).`
      );
    }
  }

  // Atomically reserve a capacity slot for (date, timeSlot) without exposing other members' records
  const periodKey = getPeriodKey(timeSlot);
  const counterRef = ref(db, `treasurySlotCounts/${date}/${periodKey}`);
  const tx = await runTransaction(counterRef, (current) => {
    const count = typeof current === "number" ? current : 0;
    if (count >= MAX_SLOTS_PER_PERIOD) return undefined;
    return count + 1;
  });

  if (!tx.committed) {
    throw new Error("اكتمل العدد المسموح به لهذه الفترة. يرجى اختيار فترة أو يوم آخر.");
  }

  const now = new Date().toISOString();
  const newRef = push(ref(db, "treasurySlots"));
  const ticketCode = makeTicketCode(date);

  const slot = {
    requestId: request.id,
    referenceCode: request.referenceCode || request.id.slice(-6).toUpperCase(),
    engineerId: engineer.id,
    engineerName: engineer.fullName || engineer.email || "مهندس",
    syndicateId: engineer.syndicateId || "—",
    division: engineer.division || "—",
    branch: engineer.branch || "—",
    serviceId: request.serviceId || "",
    serviceTitle: request.serviceTitle || "خدمة نقابية",
    fee: Number(request.fee || 0),
    date,
    timeSlot,
    ticketCode,
    status: "booked",
    receiptNumber: "",
    certCode: "",
    createdAt: now,
  };

  try {
    await set(newRef, slot);
  } catch (err) {
    await runTransaction(counterRef, (current) => {
      const count = typeof current === "number" ? current : 0;
      return count > 0 ? count - 1 : 0;
    }).catch(() => {});
    throw err;
  }

  return { id: newRef.key, ...slot };
}

export async function cancelTreasurySlot(slotId) {
  const slotRef = ref(db, `treasurySlots/${slotId}`);
  const preSnap = await get(slotRef);
  if (!preSnap.exists()) {
    throw new Error("الحجز غير موجود أو تم حذفه مسبقاً.");
  }
  const existing = preSnap.val();
  if (existing.status === "paid") {
    throw new Error("لا يمكن إلغاء حجز تم سداده وإصدار شهادته بالفعل.");
  }
  if (existing.status !== "booked") {
    throw new Error("تم إلغاء هذا الحجز مسبقاً أو لم يعد متاحاً للتعديل.");
  }

  const cancelledAt = new Date().toISOString();
  const tx = await runTransaction(slotRef, (current) => {
    if (current === null) return null;
    if (current.status !== "booked") return undefined;
    return {
      ...current,
      status: "cancelled",
      cancelledAt,
    };
  });

  if (!tx.committed) {
    const snap = await get(ref(db, `treasurySlots/${slotId}/status`));
    if (snap.val() === "paid") {
      throw new Error("لا يمكن إلغاء حجز تم سداده وإصدار شهادته بالفعل.");
    }
    throw new Error("تم إلغاء هذا الحجز مسبقاً أو لم يعد متاحاً للتعديل.");
  }

  if (existing.date && existing.timeSlot) {
    const counterRef = ref(
      db,
      `treasurySlotCounts/${existing.date}/${getPeriodKey(existing.timeSlot)}`
    );
    await runTransaction(counterRef, (current) => {
      const count = typeof current === "number" ? current : 0;
      return count > 0 ? count - 1 : 0;
    }).catch(() => {});
  }
}

export async function confirmTreasuryPaymentAndIssue({
  slot,
  receiptNumber,
  adminName = "مسؤول النقابة",
  activateSubscription = false,
  subscriptionExpiry = "",
}) {
  const statusRef = ref(db, `treasurySlots/${slot.id}/status`);
  const tx = await runTransaction(statusRef, (current) => {
    if (current === "booked") return "paid";
    return undefined;
  });

  if (!tx.committed) {
    throw new Error("لا يمكن إتمام السداد: تم تحصيل أو إلغاء هذا الحجز مسبقاً.");
  }

  const now = new Date().toISOString();
  const cleanReceipt = receiptNumber.trim();
  const certCode = generateCertCode("BEH");
  const validUntil = subscriptionExpiry || oneYearFromNowCairoIso();

  const cert = buildCertificateRecord({
    certCode,
    request: {
      id: slot.requestId || "",
      engineerId: slot.engineerId,
      engineerName: slot.engineerName,
      syndicateId: slot.syndicateId,
      division: slot.division,
      branch: slot.branch,
      serviceId: slot.serviceId,
      serviceTitle: slot.serviceTitle,
      fee: slot.fee,
    },
    receiptNumber: cleanReceipt,
    issuedBy: adminName,
    expiresAt: validUntil,
  });

  const patch = {
    [`treasurySlots/${slot.id}/receiptNumber`]: cleanReceipt,
    [`treasurySlots/${slot.id}/certCode`]: certCode,
    [`treasurySlots/${slot.id}/paidAt`]: now,
    [`treasurySlots/${slot.id}/handledBy`]: adminName,
    [`certificates/${certCode}`]: cert,
  };

  if (slot.requestId) {
    const logKey = `${Date.now()}_paid`;
    patch[`requests/${slot.requestId}/status`] = "issued";
    patch[`requests/${slot.requestId}/receiptNumber`] = cleanReceipt;
    patch[`requests/${slot.requestId}/certCode`] = certCode;
    patch[`requests/${slot.requestId}/issuedAt`] = now;
    patch[`requests/${slot.requestId}/updatedAt`] = now;
    patch[`requests/${slot.requestId}/reviewedBy`] = adminName;
    patch[`requests/${slot.requestId}/auditLog/${logKey}`] = {
      action: "تأكيد السداد بالخزينة وإصدار الوثيقة الرقمية",
      status: "issued",
      by: adminName,
      role: "admin",
      note: `إيصال رقم ${cleanReceipt} — كود الشهادة: ${certCode}`,
      at: now,
    };
  }

  if (activateSubscription && slot.engineerId) {
    patch[`engineers/${slot.engineerId}/subscriptionStatus`] = "active";
    patch[`engineers/${slot.engineerId}/subscriptionExpiry`] = validUntil;
    patch[`engineers/${slot.engineerId}/cardCertCode`] = certCode;
    patch[`engineers/${slot.engineerId}/verifiedBySyndicate`] = true;
  }

  try {
    await update(ref(db), patch);
  } catch (err) {
    await set(statusRef, "booked").catch(() => {});
    throw err;
  }

  return { certCode, receiptNumber: cleanReceipt, validUntil };
}