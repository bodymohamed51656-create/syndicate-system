/**
 * Client-side mirror of api/_security.js PII guard for instant user feedback
 * before calling serverless AI endpoints.
 */
export function detectSensitivePii(text) {
  const raw = String(text || "");
  if (!raw.trim()) return { hasPii: false, reason: "" };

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
