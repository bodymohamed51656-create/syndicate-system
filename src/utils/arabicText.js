/**
 * Normalizes Arabic text for accent-insensitive, hamza/taa-marbuta-tolerant search.
 */
export function normalizeArabic(text = "") {
  return String(text || "")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

/**
 * Checks whether a normalized Arabic query matches any of the supplied field values.
 */
export function matchesArabicQuery(query, ...fields) {
  const q = normalizeArabic(query);
  if (!q) return true;
  const haystack = normalizeArabic(fields.filter(Boolean).join(" "));
  return haystack.includes(q);
}
