import { verifyFirebaseRequest } from "./_auth.js";
import { verifyNotBot } from "./_botGuard.js";
import { generateGeminiSpeech, getGeminiApiKey } from "./_gemini.js";
import { checkRateLimit, detectSensitivePii } from "./_security.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const botCheck = await verifyNotBot(req);
  if (!botCheck.ok) {
    return res.status(botCheck.status).json({ error: botCheck.error });
  }

  const authResult = await verifyFirebaseRequest(req);
  if (!authResult.ok) {
    return res.status(authResult.status).json({ error: authResult.error });
  }

  const rate = checkRateLimit(`tts:${authResult.uid}`, { limit: 20, windowMs: 60_000 });
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfterSec));
    return res.status(429).json({
      error: `تم تجاوز الحد المسموح للتحويل الصوتي. حاول بعد ${rate.retryAfterSec} ثانية.`,
    });
  }

  if (!getGeminiApiKey()) {
    return res.status(500).json({ error: "GEMINI_API_KEY غير مضبوط على السيرفر." });
  }

  try {
    const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
    const text = typeof body.text === "string" ? body.text.trim() : "";
    const voiceName = typeof body.voiceName === "string" ? body.voiceName.trim() : "Orus";

    if (!text) {
      return res.status(400).json({ error: "النص المطلوب قراءته فارغ." });
    }
    if (text.length > 1500) {
      return res.status(400).json({ error: "النص أطول من الحد المسموح للقراءة الصوتية (1500 حرف)." });
    }

    const piiCheck = detectSensitivePii(text);
    if (piiCheck.hasPii) {
      return res.status(400).json({ error: piiCheck.reason });
    }

    const audio = await generateGeminiSpeech({ text, voiceName });
    return res.status(200).json(audio);
  } catch (err) {
    console.error("api/tts error:", err);
    return res.status(502).json({ error: "تعذر توليد الصوت الطبيعي حالياً." });
  }
}
