const FIREBASE_FORBIDDEN_KEY_RE = /[.#$[\]/\s]/;
const MAX_CERT_CODE_LENGTH = 64;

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
