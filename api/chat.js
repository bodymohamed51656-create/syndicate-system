import { GoogleGenAI } from "@google/genai";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

const SYSTEM_INSTRUCTION = `
أنت "نقيبي الذكي"، المساعد الرقمي الرسمي لبوابة نقابة المهندسين بالبحيرة.
قواعد إلزامية:
1. أجب باللغة العربية الواضحة وبأسلوب عملي ومختصر.
2. اعتمد فقط على سياق الخدمات والبيانات المرفق في الرسالة. إذا لم تتوفر المعلومة، قل بوضوح إنك لا تملك المعلومة المؤكدة ووجّه المهندس للتواصل مع النقابة أو تقديم طلب/شكوى من البوابة.
3. ممنوع اختراع رسوم، مواعيد، أرقام تليفونات، عناوين، أو روابط غير موجودة في السياق.
4. ممنوع تنفيذ أو وعد المهندس باعتماد طلب، تغيير حالة اشتراك، تأكيد سداد، أو إصدار شهادة — هذه القرارات تتم عبر الموظف المختص بالنظام فقط.
5. إذا كان السؤال خارج نطاق خدمات نقابة المهندسين، اعتذر بلطف وأعد توجيه المستخدم لاستفسارات النقابة.
`.trim();

function sanitizeHistory(history = []) {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-8)
    .filter(
      (m) =>
        m &&
        (m.role === "user" || m.role === "model") &&
        typeof m.text === "string" &&
        m.text.trim().length > 0
    )
    .map((m) => ({
      role: m.role,
      parts: [{ text: m.text.trim().slice(0, 1500) }],
    }));
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: "GEMINI_API_KEY غير مضبوط على السيرفر." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const servicesContext =
      typeof body.servicesContext === "string" ? body.servicesContext.trim().slice(0, 6000) : "";

    if (!message) {
      return res.status(400).json({ error: "الرسالة فارغة." });
    }
    if (message.length > 2000) {
      return res.status(400).json({ error: "الرسالة أطول من الحد المسموح (2000 حرف)." });
    }

    const ai = new GoogleGenAI({ apiKey });

    const history = sanitizeHistory(body.history);
    const userPrompt = servicesContext
      ? `سياق الخدمات المتاحة حالياً في البوابة:\n${servicesContext}\n\nسؤال المهندس:\n${message}`
      : message;

    const contents = [
      ...history,
      { role: "user", parts: [{ text: userPrompt }] },
    ];

    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        maxOutputTokens: 800,
      },
    });

    const reply = response.text?.trim();
    if (!reply) {
      return res.status(502).json({ error: "لم يصل رد من نموذج الذكاء الاصطناعي." });
    }

    return res.status(200).json({ reply, model: MODEL });
  } catch (err) {
    console.error("api/chat error:", err);
    return res.status(500).json({ error: "تعذر معالجة الاستفسار حالياً. حاول مرة أخرى." });
  }
}