const HONORIFIC_PREFIX_RE =
  /^(?:(?:مهندسة|مهندس|دكتورة|دكتور|أستاذ|استاذ)\s+|(?:م|أ|ا|د)(?:\s*[/\\.\-:]\s*|\s+))+/u;
const COMPOUND_PREFIX_RE = /(^|\s)(عبد|ابو|ام)\s+(?=\S)/gu;
const HAS_ARABIC_RE = /[\u0600-\u06FF]/;
const HAS_LATIN_RE = /[A-Za-z]/;

export function stripNameHonorifics(raw = "") {
  return String(raw || "")
    .trim()
    .replace(HONORIFIC_PREFIX_RE, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeArabicName(raw = "") {
  const cleaned = stripNameHonorifics(raw)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\u0600-\u06FFa-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Merge Egyptian compound name prefixes: "عبد الله" -> "عبدالله", "ابو سيف" -> "ابوسيف"
  return cleaned
    .replace(COMPOUND_PREFIX_RE, "$1$2")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeName(normalized) {
  return normalized
    .split(" ")
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
}

function tokensEquivalent(a, b) {
  if (a === b) return true;
  if (a.startsWith("ال") && a.slice(2) === b) return true;
  if (b.startsWith("ال") && b.slice(2) === a) return true;
  return false;
}

/**
 * Deterministic Arabic name comparator for Egyptian IDs / Syndicate cards.
 * Returns: "match" | "mismatch" | "unknown" (when missing or cross-script Arabic vs Latin).
 */
export function compareArabicNames(registeredName, extractedName) {
  const cleanReg = stripNameHonorifics(registeredName);
  const cleanExt = stripNameHonorifics(extractedName);
  if (!cleanReg || !cleanExt) return "unknown";

  const regArabic = HAS_ARABIC_RE.test(cleanReg);
  const extArabic = HAS_ARABIC_RE.test(cleanExt);
  const regLatin = HAS_LATIN_RE.test(cleanReg);
  const extLatin = HAS_LATIN_RE.test(cleanExt);

  if ((regArabic && !extArabic && extLatin) || (!regArabic && regLatin && extArabic)) {
    return "unknown";
  }

  const regTokens = tokenizeName(normalizeArabicName(cleanReg));
  const extTokens = tokenizeName(normalizeArabicName(cleanExt));

  if (regTokens.length === 0 || extTokens.length === 0) return "unknown";

  // First name must match
  if (!tokensEquivalent(regTokens[0], extTokens[0])) {
    return "mismatch";
  }

  if (regTokens.length === 1 || extTokens.length === 1) {
    return "match";
  }

  const shorter = regTokens.length <= extTokens.length ? regTokens : extTokens;
  const longer = regTokens.length <= extTokens.length ? extTokens : regTokens;

  let cursor = 0;
  let matchedInOrder = 0;
  for (const tok of shorter) {
    let foundAt = -1;
    for (let i = cursor; i < longer.length; i += 1) {
      if (tokensEquivalent(tok, longer[i])) {
        foundAt = i;
        break;
      }
    }
    if (foundAt !== -1) {
      matchedInOrder += 1;
      cursor = foundAt + 1;
    }
  }

  if (shorter.length === 2) {
    return matchedInOrder === 2 ? "match" : "mismatch";
  }

  const ratio = matchedInOrder / shorter.length;
  return matchedInOrder >= 2 && ratio >= 0.65 ? "match" : "mismatch";
}
