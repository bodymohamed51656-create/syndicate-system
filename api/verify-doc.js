import { GoogleGenAI } from "@google/genai";
import { verifyFirebaseRequest } from "./_auth.js";
import { checkRateLimit, validateImageMagicBytes } from "./_security.js";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BASE64_LENGTH = 4_000_000; // ~3 MB للصورة قبل الترميز (تحت حد 4.5 MB في Vercel)

const SYSTEM_INSTRUCTION = `
أنت مدقق مستندات أولي لبوابة نقابة المهندسين بالبحيرة.
مهمتك فحص وضوح الصورة واكتمالها ظاهرياً فقط (Pre-check)، ولا تُعد بديلاً عن المراجعة البشرية.
لا تكرر بيانات شخصية حساسة مثل الرقم القومي بالكامل في الملخص.
أرجع النتيجة بصيغة JSON فقط بهذا الشكل:
{
  "isClear": boolean,
  "looksLikeRequestedDoc": boolean,
  "confidence": "high" | "medium" | "low",
  "issues": string[],
  "recommendation": "pass" | "reupload" | "manual_review",
  "summary": string
}
`.trim();

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const authResult = await verifyFirebaseRequest(req);
  if (!authResult.ok) {
    return res.status(authResult.status).json({ error: authResult.error });
  }

  const rate = checkRateLimit(`verify:${authResult.uid}`, { limit: 10, windowMs: 60_000 });
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfterSec));
    return res.status(429).json({
      error: `تم تجاوز الحد المسموح لفحص المستندات. يُرجى المحاولة بعد ${rate.retryAfterSec} ثانية.`,
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY غير مضبوط على السيرفر." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const { imageBase64, mimeType, expectedDocType = "مستند نقابي" } = body;

    if (!imageBase64 || typeof imageBase64 !== "string") {
      return res.status(400).json({ error: "لم يتم إرسال صورة المستند." });
    }
    if (!ALLOWED_MIME.has(mimeType)) {
      return res.status(400).json({ error: "نوع الملف غير مدعوم. المسموح: JPG, PNG, WEBP." });
    }

    const cleanBase64 = imageBase64.includes(",")
      ? imageBase64.split(",")[1]
      : imageBase64;

    if (cleanBase64.length > MAX_BASE64_LENGTH) {
      return res.status(413).json({
        error: "حجم الصورة كبير جداً. يرجى رفع صورة أقل من 3 ميجابايت.",
      });
    }

    const magicCheck = validateImageMagicBytes(cleanBase64, mimeType);
    if (!magicCheck.valid) {
      return res.status(400).json({ error: magicCheck.error });
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        { inlineData: { mimeType, data: cleanBase64 } },
        {
          text: `افحص هذه الصورة باعتبارها: "${String(expectedDocType).slice(0, 120)}". قيّم الوضوح، الإضاءة، القص، وهل تطابق نوع المستند المطلوب، ثم أعد JSON فقط باللغة العربية للقيم النصية.`,
        },
      ],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        maxOutputTokens: 800,
      },
    });

    const rawText = response.text?.trim() || "";
    let result;
    try {
      result = JSON.parse(rawText);
    } catch {
      return res.status(502).json({
        error: "تعذر قراءة نتيجة الفحص. يرجى المحاولة بصورة أوضح.",
      });
    }

    return res.status(200).json({ result, model: MODEL });
  } catch (err) {
    console.error("api/verify-doc error:", err);
    return res.status(500).json({ error: "تعذر فحص المستند حالياً. حاول مرة أخرى." });
  }
}