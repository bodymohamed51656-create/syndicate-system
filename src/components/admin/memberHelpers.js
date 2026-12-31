import { isValidSyndicateId } from "../../utils/validation";

export function isSubscriptionCurrentlyActive(eng, today) {
  if (!eng) return false;
  if (eng.subscriptionStatus !== "active") return false;
  if (eng.subscriptionExpiry && eng.subscriptionExpiry !== "—" && eng.subscriptionExpiry < today) {
    return false;
  }
  return true;
}

export function isEngineerVerified(eng, today) {
  return Boolean(eng?.verifiedBySyndicate) || isSubscriptionCurrentlyActive(eng, today);
}

/**
 * Identifies existing unverified engineer accounts whose syndicateId does not
 * comply with the mandatory 7-digit format. Verified or active-subscription
 * accounts are preserved (matching database.rules.json server rules exactly).
 */
export function isInvalidUnverifiedEngineer(eng, today) {
  if (!eng || typeof eng !== "object") return false;
  if (eng.subscriptionStatus === "active" || isEngineerVerified(eng, today)) return false;
  return !isValidSyndicateId(eng.syndicateId);
}

export function getCertDisplayStatus(cert, today) {
  if (cert.status === "revoked") {
    return {
      key: "revoked",
      label: "ملغاة",
      cls: "border-error/35 bg-error-container text-on-error-container",
    };
  }
  if (cert.expiresAt && cert.expiresAt < today) {
    return {
      key: "expired",
      label: "منتهية الصلاحية",
      cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
    };
  }
  if (cert.status === "valid") {
    return {
      key: "valid",
      label: "سارية وموثّقة",
      cls: "border-secondary/30 bg-secondary-container text-on-secondary-container",
    };
  }
  return {
    key: "invalid",
    label: "غير صالحة",
    cls: "border-error/35 bg-error-container text-on-error-container",
  };
}
