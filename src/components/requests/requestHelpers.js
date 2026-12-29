export const WIZARD_STEPS = [
  { num: 1, title: "اختيار الخدمة" },
  { num: 2, title: "البيانات والمرفقات" },
  { num: 3, title: "المراجعة والإرسال" },
];

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT_RE = /\.(pdf|png|jpe?g|webp|gif)$/i;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

export function isValidUploadFile(file) {
  if (!file || !file.name) return { ok: false, reason: "لم يتم اختيار ملف صالح." };
  const validType = ALLOWED_MIME_TYPES.has(file.type) || ALLOWED_EXT_RE.test(file.name);
  if (!validType || file.type === "image/svg+xml") {
    return {
      ok: false,
      reason: `نوع الملف «${file.name}» غير مدعوم — يُسمح بصور (PNG/JPG/WEBP/GIF) وملفات PDF فقط.`,
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      reason: `حجم الملف «${file.name}» يتجاوز الحد المسموح (10 MB).`,
    };
  }
  return { ok: true };
}

export function buildAggregatePrecheck(prechecksByDoc) {
  const entries = Object.entries(prechecksByDoc || {}).filter(
    ([, val]) => val && typeof val === "object"
  );
  if (entries.length === 0) return null;

  const hasReject = entries.some(
    ([, val]) => val.recommendation === "reject" || val.nameMatch === "mismatch"
  );
  const hasReupload = entries.some(([, val]) => val.recommendation === "reupload");
  const hasManual = entries.some(([, val]) => val.recommendation === "manual_review");
  const recommendation = hasReject
    ? "reject"
    : hasReupload
    ? "reupload"
    : hasManual
    ? "manual_review"
    : "pass";

  const issues = [];
  const summaryParts = [];
  const docPrechecks = {};
  entries.forEach(([docName, val]) => {
    docPrechecks[docName] = {
      isClear: val.isClear !== false,
      looksLikeRequestedDoc: val.looksLikeRequestedDoc !== false,
      extractedName: String(val.extractedName || "").trim(),
      nameMatch: val.nameMatch || "not_applicable",
      confidence: val.confidence || "medium",
      recommendation: val.recommendation || "manual_review",
      issues: Array.isArray(val.issues) ? val.issues.slice(0, 6) : [],
      summary: String(val.summary || "").trim(),
    };
    if (val.summary) summaryParts.push(`${docName}: ${val.summary}`);
    if (Array.isArray(val.issues)) {
      val.issues.forEach((issue) => {
        if (issue) issues.push(`${docName}: ${issue}`);
      });
    }
  });

  return {
    isClear: entries.every(([, val]) => val.isClear !== false),
    looksLikeRequestedDoc: entries.every(([, val]) => val.looksLikeRequestedDoc !== false),
    nameMismatch: hasReject,
    confidence: hasReject || hasReupload ? "low" : hasManual ? "medium" : "high",
    recommendation,
    issues: issues.slice(0, 8),
    summary: summaryParts.join(" | ").slice(0, 600),
    docPrechecks,
    checkedDocsCount: entries.length,
    checkedAt: new Date().toISOString(),
  };
}
