import { GoogleGenAI } from "@google/genai";
import { verifyFirebaseRequest } from "./_auth.js";
import { checkRateLimit } from "./_security.js";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const SYSTEM_INSTRUCTION = `
أنت مراجع محتوى مساعد للجنة التحول الرقمي بنقابة المهندسين بالبحيرة.
مهمتك مساعدة الموظف قبل النشر في:
1. اكتشاف احتمالية التكرار مع العناوين المنشورة مسبقاً.
2. تقييم وضوح الصياغة العربية ومناسبتها للخطاب النقابي الرسمي.
3. اقتراح تحسينات عملية ومختصرة دون اختراع أي أرقام أو تواريخ أو حقائق غير موجودة.
مهم جداً: قرار النشر والاعتماد النهائي بشري دائماً.
أرجع JSON فقط بهذا الشكل:
{
  "duplicateRisk": "low" | "medium" | "high",
  "similarTitles": string[],
  "clarityScore": number,
  "issues": string[],
  "suggestions": string[],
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

  const rate = checkRateLimit(`review:${authResult.uid}`, { limit: 15, windowMs: 60_000 });
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfterSec));
    return res.status(429).json({
      error: `تم تجاوز الحد المسموح لمراجعة المحتوى. يُرجى المحاولة بعد ${rate.retryAfterSec} ثانية.`,
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY غير مضبوط على السيرفر." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const contentType = String(body.contentType || "محتوى نقابي").trim().slice(0, 60);
    const draft = body.draft && typeof body.draft === "object" ? body.draft : {};
    const title = String(draft.title || "").trim().slice(0, 200);
    const summary = String(draft.summary || "").trim().slice(0, 600);
    const content = String(draft.content || "").trim().slice(0, 3000);
    const existingTitles = Array.isArray(body.existingTitles)
      ? body.existingTitles
          .map((t) => String(t || "").trim().slice(0, 160))
          .filter(Boolean)
          .slice(0, 40)
      : [];

    if (!title && !summary && !content) {
      return res.status(400).json({ error: "أدخل عنواناً أو نصاً أولاً قبل تشغيل المراجعة الذكية." });
    }

    const prompt = `
نوع المحتوى: ${contentType}
المسودة الحالية:
- العنوان: ${title || "—"}
- الملخص/النبذة: ${summary || "—"}
- النص الكامل/الشروط: ${content || "—"}

العناوين المنشورة/المسجلة حالياً للمقارنة وكشف التكرار:
${existingTitles.length ? existingTitles.map((t) => `- ${t}`).join("\n") : "لا توجد عناوين أخرى مسجلة حالياً."}

قيّم الوضوح (من 1 إلى 10) واحتمالية التكرار وأعد JSON فقط باللغة العربية.
`.trim();

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        maxOutputTokens: 900,
      },
    });

    const rawText = response.text?.trim() || "";
    let review;
    try {
      review = JSON.parse(rawText);
    } catch {
      return res.status(502).json({ error: "تعذر قراءة تقرير المراجعة الذكية. حاول مرة أخرى." });
    }

    const normalized = {
      duplicateRisk: ["low", "medium", "high"].includes(review?.duplicateRisk)
        ? review.duplicateRisk
        : "low",
      similarTitles: Array.isArray(review?.similarTitles) ? review.similarTitles.slice(0, 5) : [],
      clarityScore: Math.max(1, Math.min(10, Math.round(Number(review?.clarityScore || 7)))),
      issues: Array.isArray(review?.issues) ? review.issues.slice(0, 6) : [],
      suggestions: Array.isArray(review?.suggestions) ? review.suggestions.slice(0, 6) : [],
      summary: String(review?.summary || "").trim(),
    };

    return res.status(200).json({ review: normalized, model: MODEL });
  } catch (err) {
    console.error("api/review-content error:", err);
    return res.status(500).json({ error: "تعذر مراجعة المحتوى حالياً." });
  }
}
