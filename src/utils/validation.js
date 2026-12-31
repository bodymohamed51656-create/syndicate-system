const FIREBASE_FORBIDDEN_KEY_RE = /[.#$[\]/\s]/;
const MAX_CERT_CODE_LENGTH = 64;
const ARABIC_INDIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export function toAsciiDigits(raw = "") {
  return String(raw || "").replace(/[٠-٩]/g, (ch) => {
    const idx = ARABIC_INDIC_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

export const SYNDICATE_ID_LENGTH = 7;

/**
 * Normalizes a syndicate ID into a canonical Firebase RTDB key (ASCII digits, uppercase, no spaces/forbidden chars).
 */
export function normalizeSyndicateIdKey(raw = "") {
  return toAsciiDigits(raw)
    .trim()
    .toUpperCase()
    .replace(/[\s.#$[\]/]+/g, "")
    .slice(0, 48);
}

/**
 * Returns true only when the syndicate ID consists of exactly 7 digits (0-9 or Arabic-Indic).
 */
export function isValidSyndicateId(raw = "") {
  const normalized = normalizeSyndicateIdKey(raw);
  return /^\d{7}$/.test(normalized);
}

/**
 * Normalizes an Egyptian mobile phone number to canonical 11-digit format (01[0125]XXXXXXXX).
 */
export function normalizeEgyptPhone(raw = "") {
  let digits = toAsciiDigits(raw).replace(/\D+/g, "");
  if (digits.startsWith("0020")) {
    digits = digits.slice(4);
  } else if (digits.startsWith("20") && digits.length === 12) {
    digits = digits.slice(2);
  }
  if (digits.length === 10 && /^1[0125]\d{8}$/.test(digits)) {
    digits = `0${digits}`;
  }
  return digits;
}

/**
 * Sanitizes a certificate code for safe lookup in Firebase RTDB.
 * Returns empty string if empty, too long, or contains forbidden key characters.
 */
export function sanitizeCertCode(raw) {
  if (typeof raw !== "string") return "";
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned || cleaned.length > MAX_CERT_CODE_LENGTH) return "";
  if (FIREBASE_FORBIDDEN_KEY_RE.test(cleaned)) return "";
  return cleaned;
}

/**
 * Generates cryptographically strong numeric digits of the requested length.
 */
export function generateSecureDigits(length = 6) {
  const safeLen = Math.max(1, Math.min(32, Number(length) || 6));
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;

  if (cryptoObj?.getRandomValues) {
    const arr = new Uint32Array(safeLen);
    cryptoObj.getRandomValues(arr);
    return Array.from(arr, (n) => String(n % 10)).join("");
  }

  let out = "";
  for (let i = 0; i < safeLen; i += 1) {
    out += String(Math.floor(Math.random() * 10));
  }
  return out;
}

/**
 * Produces a Firebase-safe attachment key from a document label.
 */
export function toSafeAttachmentKey(label, index = 0) {
  const base = String(label || `extra_${index}`)
    .trim()
    .replace(/[.#$[\]/\s]+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "")
    .slice(0, 48);
  return `${base || "doc"}_${index}`;
}
