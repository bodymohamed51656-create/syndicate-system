import crypto from "node:crypto";

const GOOGLE_CERTS_URL =
  "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com";

let cachedCerts = null;
let certsExpiresAt = 0;

function decodeBase64UrlJson(segment) {
  const normalized = segment.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (normalized.length % 4)) % 4;
  const jsonStr = Buffer.from(normalized + "=".repeat(padLen), "base64").toString("utf8");
  return JSON.parse(jsonStr);
}

function parseMaxAgeSeconds(cacheControl = "") {
  const match = /max-age=(\d+)/i.exec(cacheControl);
  return match ? Number(match[1]) : 3600;
}

async function getGooglePublicCerts() {
  const now = Date.now();
  if (cachedCerts && now < certsExpiresAt) {
    return cachedCerts;
  }

  const res = await fetch(GOOGLE_CERTS_URL);
  if (!res.ok) {
    throw new Error("Failed to fetch Google SecureToken public certificates.");
  }

  const certs = await res.json();
  const maxAge = parseMaxAgeSeconds(res.headers.get("cache-control") || "");
  cachedCerts = certs;
  certsExpiresAt = now + Math.max(60, maxAge - 30) * 1000;
  return certs;
}

/**
 * Verifies a Firebase ID Token passed via Authorization: Bearer <token> header
 * using Google's public x509 certificates (no Firebase Admin SDK needed on Spark).
 */
export async function verifyFirebaseRequest(req) {
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    ""
  ).trim();

  if (!projectId) {
    return {
      ok: false,
      status: 500,
      error: "FIREBASE_PROJECT_ID غير مضبوط على السيرفر.",
    };
  }

  const authHeader = req.headers?.authorization || req.headers?.Authorization || "";
  if (typeof authHeader !== "string" || !authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      status: 401,
      error: "يجب تسجيل الدخول أولاً لاستخدام خدمات الذكاء الاصطناعي.",
    };
  }

  const token = authHeader.slice(7).trim();
  const parts = token.split(".");
  if (parts.length !== 3) {
    return { ok: false, status: 401, error: "رمز الجلسة غير صالح." };
  }

  try {
    const header = decodeBase64UrlJson(parts[0]);
    const payload = decodeBase64UrlJson(parts[1]);

    if (header?.alg !== "RS256" || typeof header?.kid !== "string" || !header.kid) {
      return { ok: false, status: 401, error: "توقيع رمز الجلسة غير مدعوم." };
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIssuer = `https://securetoken.google.com/${projectId}`;

    if (payload?.aud !== projectId || payload?.iss !== expectedIssuer) {
      return { ok: false, status: 401, error: "رمز الجلسة لا يخص هذا المشروع." };
    }
    if (typeof payload?.exp !== "number" || payload.exp <= nowSec) {
      return { ok: false, status: 401, error: "انتهت صلاحية الجلسة. يُرجى إعادة تسجيل الدخول." };
    }
    if (typeof payload?.iat !== "number" || payload.iat > nowSec + 300) {
      return { ok: false, status: 401, error: "وقت إصدار رمز الجلسة غير صالح." };
    }
    if (typeof payload?.sub !== "string" || !payload.sub.trim()) {
      return { ok: false, status: 401, error: "معرّف المستخدم مفقود في رمز الجلسة." };
    }

    const certs = await getGooglePublicCerts();
    const certPem = certs?.[header.kid];
    if (!certPem) {
      return { ok: false, status: 401, error: "مفتاح التحقق غير موجود. أعد تسجيل الدخول." };
    }

    const verifier = crypto.createVerify("RSA-SHA256");
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();

    const sigBase64 = parts[2].replace(/-/g, "+").replace(/_/g, "/");
    const padLen = (4 - (sigBase64.length % 4)) % 4;
    const signature = Buffer.from(sigBase64 + "=".repeat(padLen), "base64");

    const valid = verifier.verify(certPem, signature);
    if (!valid) {
      return { ok: false, status: 401, error: "تعذر التحقق من صحة توقيع الجلسة." };
    }

    return {
      ok: true,
      uid: payload.sub,
      email: payload.email || "",
    };
  } catch (err) {
    console.error("verifyFirebaseRequest error:", err);
    return {
      ok: false,
      status: 401,
      error: "تعذر التحقق من جلسة المستخدم. يُرجى إعادة تسجيل الدخول.",
    };
  }
}
