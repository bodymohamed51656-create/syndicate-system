const rateBuckets = new Map();
const MAX_BUCKETS = 2000;

function cleanupExpiredBuckets(now) {
  if (rateBuckets.size < MAX_BUCKETS) return;
  for (const [key, entry] of rateBuckets.entries()) {
    if (entry.resetAt <= now) {
      rateBuckets.delete(key);
    }
  }
}

/**
 * Simple in-memory sliding-window rate limiter per serverless instance.
 */
export function checkRateLimit(key, { limit = 20, windowMs = 60_000 } = {}) {
  const now = Date.now();
  cleanupExpiredBuckets(now);

  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (entry.count >= limit) {
    const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }

  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

/**
 * Detects sensitive PII (Egyptian National ID, 16-digit payment cards, password disclosures)
 * before forwarding text to external AI models.
 */
export function detectSensitivePii(text) {
  const raw = String(text || "");
  if (!raw.trim()) return { hasPii: false, reason: "" };

  // Collapse spaces/dashes between digits to catch formatted IDs or card numbers.
  const collapsedDigits = raw.replace(/(\d)[\s-]+(?=\d)/g, "$1");

  if (/(?<!\d)[23]\d{13}(?!\d)/.test(collapsedDigits)) {
    return {
      hasPii: true,
      reason: "حفاظاً على خصوصيتك، يُرجى عدم إرسال الرقم القومي داخل المحادثة.",
    };
  }

  if (/(?<!\d)(?:4\d{15}|5[1-5]\d{14}|5078\d{12}|6\d{15})(?!\d)/.test(collapsedDigits)) {
    return {
      hasPii: true,
      reason: "حفاظاً على أمن بياناتك، يُرجى عدم إرسال أرقام بطاقات الدفع داخل المحادثة.",
    };
  }

  if (/(?:كلمة\s*المرور|كلمة\s*السر|باسورد|password)\s*[:=]\s*\S+/i.test(raw)) {
    return {
      hasPii: true,
      reason: "يُرجى عدم إرسال كلمات المرور أو البيانات السرية داخل المحادثة.",
    };
  }

  return { hasPii: false, reason: "" };
}

/**
 * Validates base64 image payload against magic bytes for JPEG, PNG, and WEBP.
 */
export function validateImageMagicBytes(base64Str, claimedMimeType) {
  if (typeof base64Str !== "string" || base64Str.length < 16) {
    return { valid: false, error: "بيانات الصورة غير صالحة أو ناقصة." };
  }

  if (!/^[A-Za-z0-9+/=\s]+$/.test(base64Str.slice(0, 256))) {
    return { valid: false, error: "ترميز الصورة (Base64) غير صالح." };
  }

  const head = Buffer.from(base64Str.replace(/\s+/g, "").slice(0, 32), "base64");
  if (head.length < 12) {
    return { valid: false, error: "تعذر التحقق من ترويسة ملف الصورة." };
  }

  const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
  const isPng =
    head[0] === 0x89 &&
    head[1] === 0x50 &&
    head[2] === 0x4e &&
    head[3] === 0x47 &&
    head[4] === 0x0d &&
    head[5] === 0x0a &&
    head[6] === 0x1a &&
    head[7] === 0x0a;
  const isWebp =
    head.subarray(0, 4).toString("ascii") === "RIFF" &&
    head.subarray(8, 12).toString("ascii") === "WEBP";

  if (claimedMimeType === "image/jpeg" && isJpeg) return { valid: true };
  if (claimedMimeType === "image/png" && isPng) return { valid: true };
  if (claimedMimeType === "image/webp" && isWebp) return { valid: true };

  return {
    valid: false,
    error: "محتوى الملف لا يطابق نوع الصورة المُعلن (JPG/PNG/WEBP).",
  };
}
