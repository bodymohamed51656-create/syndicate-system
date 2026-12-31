import { get, onValue, ref, update } from "firebase/database";
import { isInvalidUnverifiedEngineer } from "../components/admin/memberHelpers";
import { db } from "../config/firebase";
import { todayCairoIso } from "../utils/date";
import { normalizeEgyptPhone, normalizeSyndicateIdKey } from "../utils/validation";
import { recordSystemAuditSafe } from "./auditService";

const ALLOWED_ADMIN_FIELDS = new Set([
  "verifiedBySyndicate",
  "subscriptionStatus",
  "subscriptionExpiry",
  "accountStatus",
  "adminNotes",
]);

export function subscribeEngineersList(callback, onError) {
  return onValue(
    ref(db, "engineers"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (a.fullName || "").localeCompare(b.fullName || "", "ar"));
      callback(list);
    },
    onError
  );
}

/**
 * Updates only admin-approved membership fields for a registered engineer.
 */
export async function updateEngineerAdminFields(uid, rawPatch = {}) {
  if (!uid) throw new Error("معرّف المهندس غير صالح.");
  const patch = { updatedAt: new Date().toISOString() };

  Object.entries(rawPatch).forEach(([key, value]) => {
    if (ALLOWED_ADMIN_FIELDS.has(key)) {
      patch[key] = value;
    }
  });

  await update(ref(db, `engineers/${uid}`), patch);
}

/**
 * Backfills missing uniqueSyndicateIds and uniquePhones entries for pre-existing engineers.
 * Intended to be invoked safely by super_admin accounts.
 */
export async function backfillUniqueEngineerIndexes(engineers = []) {
  if (!Array.isArray(engineers) || engineers.length === 0) return;
  try {
    const [synSnap, phoneSnap] = await Promise.all([
      get(ref(db, "uniqueSyndicateIds")),
      get(ref(db, "uniquePhones")),
    ]);
    const existingSyn = synSnap.exists() ? synSnap.val() || {} : {};
    const existingPhones = phoneSnap.exists() ? phoneSnap.val() || {} : {};

    const patch = {};
    engineers.forEach((eng) => {
      if (!eng?.id) return;
      const synKey = normalizeSyndicateIdKey(eng.syndicateId);
      const phoneKey = normalizeEgyptPhone(eng.phone);
      if (synKey && !existingSyn[synKey] && !patch[`uniqueSyndicateIds/${synKey}`]) {
        patch[`uniqueSyndicateIds/${synKey}`] = eng.id;
      }
      if (phoneKey && !existingPhones[phoneKey] && !patch[`uniquePhones/${phoneKey}`]) {
        patch[`uniquePhones/${phoneKey}`] = eng.id;
      }
    });

    if (Object.keys(patch).length > 0) {
      await update(ref(db), patch);
    }
  } catch {
    // Non-fatal if rules are not yet deployed or user is not super_admin
  }
}

let activeInvalidPurgePromise = null;

/**
 * Immediately deletes all existing UNVERIFIED engineer accounts whose syndicateId
 * does not match the mandatory 7-digit format (< 7, > 7, or non-numeric).
 * Verified accounts (verifiedBySyndicate === true or active subscription) are preserved.
 * Intended to be invoked by super_admin accounts.
 */
export async function purgeInvalidUnverifiedEngineers({
  engineers = null,
  actorName = "مدير النظام",
  actorUid = "",
} = {}) {
  if (activeInvalidPurgePromise) return activeInvalidPurgePromise;

  activeInvalidPurgePromise = (async () => {
    const today = todayCairoIso();
    let list = Array.isArray(engineers) ? engineers : null;

    if (!list) {
      const engSnap = await get(ref(db, "engineers"));
      if (!engSnap.exists()) return { purgedCount: 0, purged: [] };
      list = Object.entries(engSnap.val() || {}).map(([id, item]) => ({ id, ...item }));
    }

    const targets = list.filter((eng) => eng?.id && isInvalidUnverifiedEngineer(eng, today));
    if (targets.length === 0) {
      return { purgedCount: 0, purged: [] };
    }

    const targetIdSet = new Set(targets.map((t) => t.id));
    const [synSnap, phoneSnap] = await Promise.all([
      get(ref(db, "uniqueSyndicateIds")).catch(() => null),
      get(ref(db, "uniquePhones")).catch(() => null),
    ]);
    const existingSyn = synSnap?.exists() ? synSnap.val() || {} : {};
    const existingPhones = phoneSnap?.exists() ? phoneSnap.val() || {} : {};

    const patch = {};
    targets.forEach((eng) => {
      patch[`engineers/${eng.id}`] = null;
      const synKey = normalizeSyndicateIdKey(eng.syndicateId);
      const phoneKey = normalizeEgyptPhone(eng.phone);
      if (synKey && existingSyn[synKey] === eng.id) {
        patch[`uniqueSyndicateIds/${synKey}`] = null;
      }
      if (phoneKey && existingPhones[phoneKey] === eng.id) {
        patch[`uniquePhones/${phoneKey}`] = null;
      }
    });

    Object.entries(existingSyn).forEach(([key, ownerUid]) => {
      if (targetIdSet.has(ownerUid)) {
        patch[`uniqueSyndicateIds/${key}`] = null;
      }
    });

    Object.entries(existingPhones).forEach(([key, ownerUid]) => {
      if (targetIdSet.has(ownerUid)) {
        patch[`uniquePhones/${key}`] = null;
      }
    });

    await update(ref(db), patch);

    const previewNames = targets
      .slice(0, 5)
      .map((t) => `${t.fullName || t.email || t.id} (قيد: ${t.syndicateId || "فارغ"})`)
      .join("، ");
    const suffix = targets.length > 5 ? ` وغيرهم (+${targets.length - 5})` : "";

    await recordSystemAuditSafe({
      action: "حذف تلقائي لحسابات غير مطابقة لرقم القيد",
      entity: "member",
      entityId: "bulk_invalid_syndicate_id",
      summary: `تم حذف ${targets.length} حساباً غير موثّق لعدم مطابقة رقم القيد (7 أرقام): ${previewNames}${suffix}`,
      actorName,
      actorUid,
    });

    return { purgedCount: targets.length, purged: targets };
  })();

  try {
    return await activeInvalidPurgePromise;
  } finally {
    activeInvalidPurgePromise = null;
  }
}