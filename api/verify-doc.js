import { GoogleGenAI } from "@google/genai";
import { verifyFirebaseRequest } from "./_auth.js";
import { compareArabicNames, stripNameHonorifics } from "./_nameMatch.js";
import { checkRateLimit, validateImageMagicBytes } from "./_security.js";

const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const ALLOWED_MIME = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_BASE64_LENGTH = 4_000_000; // ~3 MB للصورة قبل الترميز (تحت حد 4.5 MB في Vercel)

const SYSTEM_INSTRUCTION = `
أنت مدقق مستندات أولي لبوابة نقابة المهندسين بالبحيرة.
مهمتك:
1) فحص وضوح الصورة والإضاءة والقص وهل تطابق نوع المستند المطلوب.
2) استخراج اسم صاحب المستند الظاهر في الصورة (سواء بطاقة رقم قومي أو كارنيه نقابة أو شهادة أو روشتة أو خطاب) في الحقل extractedName، ومقارنته بالاسم المسجل للمهندس على المنصة (registeredName):
   - تجاهل الألقاب مثل "م/" أو "مهندس" والاختلافات الإملائية الشائعة في العربية (أ/إ/آ = ا، ة = ه، ى = ي، "عبد الله" = "عبدالله"، "أبو سيف" = "ابوسيف").
   - إذا كان الاسم المسجل ثلاثياً والاسم في البطاقة رباعياً أو خماسياً ويتطابق الاسم الأول واسم الأب واللقب لنفس الشخص، فهذا تطابق ("match").
   - إذا كان الاسم الظاهر في المستند لشخص آخر مختلف بوضوح عن الاسم المسجل، اجعل nameMatch = "mismatch" واجعل recommendation = "reject" واذكر في issues وsummary أن المستند مرفوض لعدم تطابق الاسم.
   - إذا كان المستند بطبيعته لا يحتوي على اسم مكتوب (مثل صورة شخصية للكارنيه فقط)، اجعل extractedName = "" و nameMatch = "not_applicable".
   - إذا كان المستند يحتوي على اسم لكنه غير واضح أو مقصوص ولا يمكن قراءته، اجعل nameMatch = "unreadable" و recommendation = "reupload".
3) لا تكرر الرقم القومي المكوّن من 14 رقماً في الملخص أو الملاحظات حفاظاً على الخصوصية.

أرجع النتيجة بصيغة JSON فقط بهذا الشكل الدقيق:
{
  "isClear": boolean,
  "looksLikeRequestedDoc": boolean,
  "extractedName": string,
  "nameMatch": "match" | "mismatch" | "unreadable" | "not_applicable",
  "confidence": "high" | "medium" | "low",
  "issues": string[],
  "recommendation": "pass" | "reupload" | "manual_review" | "reject",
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
    const {
      imageBase64,
      mimeType,
      expectedDocType = "مستند نقابي",
      registeredName = "",
    } = body;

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

    const cleanRegisteredName = stripNameHonorifics(String(registeredName || "").slice(0, 140));
    const safeDocType = String(expectedDocType || "مستند نقابي").slice(0, 120);

    const promptText = cleanRegisteredName
      ? `افحص هذه الصورة باعتبارها: "${safeDocType}". الاسم المسجل للمهندس على المنصة هو: "${cleanRegisteredName}".
قيّم الوضوح والإضاءة والقص ومطابقة نوع المستند، واستخرج الاسم المطبوع على المستند (إن وجد) في extractedName، وقارنه بدقة مع الاسم المسجل على المنصة. إذا كان الاسم في المستند يخص شخصاً مختلفاً فارفض المستند (nameMatch: "mismatch", recommendation: "reject"). أعد JSON فقط باللغة العربية للقيم النصية.`
      : `افحص هذه الصورة باعتبارها: "${safeDocType}". قيّم الوضوح، الإضاءة، القص، وهل تطابق نوع المستند المطلوب، ثم أعد JSON فقط باللغة العربية للقيم النصية.`;

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [
        { inlineData: { mimeType, data: cleanBase64 } },
        { text: promptText },
      ],
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        maxOutputTokens: 900,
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

    // Normalize fields and enforce deterministic Arabic name mismatch rejection
    const extractedName = String(result.extractedName || "").trim();
    const rawIssues = Array.isArray(result.issues)
      ? result.issues.map((item) => String(item || "").trim()).filter(Boolean)
      : [];

    let nameMatch = ["match", "mismatch", "unreadable", "not_applicable"].includes(result.nameMatch)
      ? result.nameMatch
      : extractedName
      ? "match"
      : "not_applicable";

    let recommendation = ["pass", "reupload", "manual_review", "reject"].includes(
      result.recommendation
    )
      ? result.recommendation
      : "manual_review";

    if (cleanRegisteredName && extractedName && nameMatch !== "not_applicable") {
      const deterministicCheck = compareArabicNames(cleanRegisteredName, extractedName);
      if (deterministicCheck === "mismatch") {
        nameMatch = "mismatch";
      } else if (deterministicCheck === "match" && nameMatch === "mismatch") {
        // Guard against false mismatch caused by compound Egyptian spelling (e.g. عبد الله vs عبدالله)
        nameMatch = "match";
      }
    }

    if (nameMatch === "mismatch") {
      recommendation = "reject";
      const mismatchMsg = extractedName
        ? `مرفوض: الاسم الظاهر في المستند («${extractedName}») لا يطابق الاسم المسجل على المنصة («${cleanRegisteredName || registeredName}»).`
        : "مرفوض: الاسم الظاهر في المستند لا يطابق الاسم المسجل على المنصة.";

      const alreadyHasMismatch = rawIssues.some((msg) => /لا يطابق|عدم تطابق|مرفوض/.test(msg));
      if (!alreadyHasMismatch) {
        rawIssues.unshift(mismatchMsg);
      }
      result.summary = mismatchMsg;
    } else if (nameMatch === "match" && recommendation === "reject") {
      recommendation = result.isClear === false ? "reupload" : "pass";
    }

    result = {
      ...result,
      extractedName,
      nameMatch,
      registeredNameChecked: cleanRegisteredName,
      recommendation,
      issues: rawIssues,
    };

    return res.status(200).json({ result, model: MODEL });
  } catch (err) {
    console.error("api/verify-doc error:", err);
    return res.status(500).json({ error: "تعذر فحص المستند حالياً. حاول مرة أخرى." });
  }
}
