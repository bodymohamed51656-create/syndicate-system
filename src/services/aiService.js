import { equalTo, get, orderByChild, push, query, ref, set } from "firebase/database";
import { auth, db } from "../config/firebase";
import { todayCairoIso } from "../utils/date";

async function getAuthHeaders() {
  const user = auth.currentUser;
  if (!user) {
    throw new Error("يجب تسجيل الدخول أولاً لاستخدام خدمات الذكاء الاصطناعي.");
  }
  const idToken = await user.getIdToken();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${idToken}`,
  };
}

function formatRequiredDocs(requiredDocs) {
  if (!requiredDocs) return "";
  if (Array.isArray(requiredDocs)) return requiredDocs.filter(Boolean).join("، ");
  if (typeof requiredDocs === "object") {
    return Object.values(requiredDocs).filter(Boolean).join("، ");
  }
  return String(requiredDocs);
}

/**
 * قراءة السياق الموحّد للبوابة (الخدمات، اللجان، الأخبار، العروض، الوظائف، المكتبة) لـ /api/chat
 */
export async function fetchServicesContext() {
  try {
    const today = todayCairoIso();
    const [servicesSnap, newsSnap, offersSnap, jobsSnap, committeesSnap, librarySnap] =
      await Promise.all([
        get(ref(db, "services")).catch(() => null),
        get(query(ref(db, "news"), orderByChild("status"), equalTo("published"))).catch(() => null),
        get(query(ref(db, "offers"), orderByChild("status"), equalTo("active"))).catch(() => null),
        get(query(ref(db, "opportunities"), orderByChild("status"), equalTo("published"))).catch(() => null),
        get(ref(db, "committees")).catch(() => null),
        get(query(ref(db, "libraryItems"), orderByChild("status"), equalTo("published"))).catch(() => null),
      ]);

    const sections = [];

    if (servicesSnap?.exists()) {
      const lines = Object.entries(servicesSnap.val() || {})
        .filter(([, s]) => s && typeof s === "object" && s.active !== false)
        .slice(0, 20)
        .map(([id, s]) => {
          const parts = [`- ${s.title || id}`];
          if (s.category) parts.push(`(${s.category})`);
          if (s.fee !== undefined && s.fee !== null && s.fee !== "") {
            parts.push(`| الرسوم: ${s.fee} ج.م`);
          }
          const docs = formatRequiredDocs(s.requiredDocs);
          if (docs) parts.push(`| المستندات: ${docs}`);
          return parts.join(" ");
        });
      if (lines.length) sections.push(`الخدمات الإلكترونية:\n${lines.join("\n")}`);
    }

    if (committeesSnap?.exists()) {
      const lines = Object.values(committeesSnap.val() || {})
        .filter((c) => c && c.active !== false)
        .slice(0, 10)
        .map((c) => `- ${c.name}: ${String(c.description || "").slice(0, 90)}`);
      if (lines.length) sections.push(`اللجان النقابية:\n${lines.join("\n")}`);
    }

    if (newsSnap?.exists()) {
      const lines = Object.values(newsSnap.val() || {})
        .filter((n) => n && n.status === "published" && (!n.expiresAt || n.expiresAt >= today))
        .slice(0, 6)
        .map((n) => `- ${n.title} (${n.committeeName || n.category || "خبر"})`);
      if (lines.length) sections.push(`أحدث الأخبار والفعاليات:\n${lines.join("\n")}`);
    }

    if (offersSnap?.exists()) {
      const lines = Object.values(offersSnap.val() || {})
        .filter((o) => o && o.status === "active" && (!o.expiresAt || o.expiresAt >= today))
        .slice(0, 6)
        .map((o) => `- ${o.providerName}: ${o.offerTitle} (${o.discountText || "خصم"})`);
      if (lines.length) sections.push(`أبرز العروض السارية:\n${lines.join("\n")}`);
    }

    if (jobsSnap?.exists()) {
      const lines = Object.values(jobsSnap.val() || {})
        .filter((j) => j && j.status === "published" && (!j.deadline || j.deadline >= today))
        .slice(0, 6)
        .map((j) => `- ${j.title} — ${j.organization || ""} (${j.specialization || ""})`);
      if (lines.length) sections.push(`الوظائف والتدريب المتاح:\n${lines.join("\n")}`);
    }

    if (librarySnap?.exists()) {
      const lines = Object.values(librarySnap.val() || {})
        .filter((l) => l && l.status === "published")
        .slice(0, 6)
        .map(
          (l) =>
            `- ${l.codeNumber ? `[${l.codeNumber}] ` : ""}${l.title} (${l.division || "عام"})`
        );
      if (lines.length) sections.push(`المكتبة الهندسية:\n${lines.join("\n")}`);
    }

    return sections.join("\n\n").slice(0, 6000);
  } catch (err) {
    console.warn("fetchServicesContext failed:", err);
    return "";
  }
}

/**
 * إرسال سؤال للمساعد النقابي الذكي عبر الوسيط السيرفرلس المحمي بـ Firebase ID Token
 */
export async function askSyndicateAssistant({
  message,
  history = [],
  servicesContext = "",
  voiceMode = false,
}) {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/chat", {
    method: "POST",
    headers,
    body: JSON.stringify({
      message,
      history,
      servicesContext,
      voiceMode: Boolean(voiceMode),
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || "تعذر الاتصال بالمساعد الذكي حالياً.");
  }
  if (!data?.reply) {
    throw new Error("وصل رد فارغ من المساعد الذكي.");
  }
  return data;
}

const ttsMemoryCache = new Map();
const MAX_TTS_CACHE = 25;

/**
 * تحويل النص العربي إلى صوت بشري طبيعي عبر Gemini Neural TTS (/api/tts)
 * مع تخزين مؤقت في الذاكرة لإعادة الاستماع الفورية دون تكرار الاستدعاء.
 */
export async function synthesizeArabicSpeech({ text, voiceName = "Orus", signal } = {}) {
  const cleaned = String(text || "").trim().slice(0, 1400);
  if (!cleaned) {
    throw new Error("النص فارغ.");
  }

  const cacheKey = `${voiceName}::${cleaned}`;
  if (ttsMemoryCache.has(cacheKey)) {
    return ttsMemoryCache.get(cacheKey);
  }

  const headers = await getAuthHeaders();
  const res = await fetch("/api/tts", {
    method: "POST",
    headers,
    signal,
    body: JSON.stringify({ text: cleaned, voiceName }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.audioBase64) {
    throw new Error(data?.error || "تعذر توليد الصوت الطبيعي حالياً.");
  }

  const result = {
    audioBase64: data.audioBase64,
    mimeType: data.mimeType || "audio/wav",
    model: data.model || "",
  };

  if (ttsMemoryCache.size >= MAX_TTS_CACHE) {
    const firstKey = ttsMemoryCache.keys().next().value;
    if (firstKey) ttsMemoryCache.delete(firstKey);
  }
  ttsMemoryCache.set(cacheKey, result);
  return result;
}

/**
 * حفظ تفاعل الذكاء الاصطناعي في المسار الموحّد aiLogs (للرادار التحليلي)
 */
export async function logAiInteraction({
  engineerId,
  moduleType = "assistant",
  queryInput,
  aiResponse,
  division = "",
  meta = null,
}) {
  if (!engineerId) return;

  try {
    const newLogRef = push(ref(db, "aiLogs"));
    const payload = {
      engineer_id: engineerId,
      module_type: moduleType,
      query_input: String(queryInput || "").trim().slice(0, 1000),
      ai_response: String(aiResponse || "").trim().slice(0, 2000),
      timestamp: Date.now(),
    };
    if (division) payload.division = division;
    if (meta && typeof meta === "object") payload.meta = meta;

    await set(newLogRef, payload);
  } catch (err) {
    console.warn("logAiInteraction failed:", err);
  }
}

/**
 * الفحص المبدئي للمستندات في الذاكرة فقط عبر /api/verify-doc المحمي بـ Firebase ID Token
 */
export async function verifyDocumentPreCheck({
  imageBase64,
  mimeType,
  expectedDocType = "مستند نقابي",
  registeredName = "",
}) {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/verify-doc", {
    method: "POST",
    headers,
    body: JSON.stringify({ imageBase64, mimeType, expectedDocType, registeredName }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || "تعذر فحص المستند حالياً.");
  }
  return data;
}

/**
 * المساعد التعليمي لأبناء المهندسين (شرح مبسط أو توليد اختبار تدريبي من 5 أسئلة)
 */
export async function askEducationHelper({
  mode = "explain",
  stage = "",
  grade = "",
  subject = "",
  lessonTitle = "",
  lessonContent = "",
  question = "",
}) {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/edu-helper", {
    method: "POST",
    headers,
    body: JSON.stringify({
      mode,
      stage,
      grade,
      subject,
      lessonTitle,
      lessonContent,
      question,
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || "تعذر تشغيل المساعد التعليمي حالياً.");
  }
  return data;
}

/**
 * المراجعة الذكية للمحتوى وكشف التكرار قبل الاعتماد البشري
 */
export async function reviewContentWithAi({ contentType, draft, existingTitles = [] }) {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/review-content", {
    method: "POST",
    headers,
    body: JSON.stringify({ contentType, draft, existingTitles }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || "تعذر فحص المحتوى ذكياً حالياً.");
  }
  if (!data?.review || typeof data.review !== "object") {
    throw new Error("وصل تقرير مراجعة فارغ من النموذج الذكي.");
  }
  return data.review;
}