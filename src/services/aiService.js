import { get, push, ref, set } from "firebase/database";
import { auth, db } from "../config/firebase";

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
 * قراءة الخدمات النشطة من Firebase وتنسيقها كنص سياق لـ /api/chat
 */
export async function fetchServicesContext() {
  try {
    const snap = await get(ref(db, "services"));
    if (!snap.exists()) return "";

    const raw = snap.val();
    const lines = Object.entries(raw || {})
      .filter(([, s]) => s && typeof s === "object" && s.active !== false)
      .slice(0, 40)
      .map(([id, s]) => {
        const parts = [`- ${s.title || id}`];
        if (s.category) parts.push(`(القسم: ${s.category})`);
        if (s.fee !== undefined && s.fee !== null && s.fee !== "") {
          parts.push(`| الرسوم: ${s.fee} ج.م`);
        }
        if (s.description) parts.push(`| الوصف: ${String(s.description).trim()}`);
        const docs = formatRequiredDocs(s.requiredDocs);
        if (docs) parts.push(`| المستندات المطلوبة: ${docs}`);
        return parts.join(" ");
      });

    return lines.join("\n").slice(0, 6000);
  } catch (err) {
    console.warn("fetchServicesContext failed:", err);
    return "";
  }
}

/**
 * إرسال سؤال للمساعد النقابي الذكي عبر الوسيط السيرفرلس المحمي بـ Firebase ID Token
 */
export async function askSyndicateAssistant({ message, history = [], servicesContext = "" }) {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/chat", {
    method: "POST",
    headers,
    body: JSON.stringify({
      message,
      history,
      servicesContext,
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

/**
 * حفظ تفاعل الذكاء الاصطناعي في المسار الموحّد aiLogs (للرادار التحليلي لاحقاً)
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
}) {
  const headers = await getAuthHeaders();
  const res = await fetch("/api/verify-doc", {
    method: "POST",
    headers,
    body: JSON.stringify({ imageBase64, mimeType, expectedDocType }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || "تعذر فحص المستند حالياً.");
  }
  return data;
}