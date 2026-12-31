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

const VALID_ADMIN_ROLES = new Set(["super_admin", "reviewer", "committee_editor"]);

function getDatabaseUrl() {
  return (
    process.env.FIREBASE_DATABASE_URL ||
    process.env.VITE_FIREBASE_DATABASE_URL ||
    ""
  )
    .trim()
    .replace(/\/+$/, "");
}

function isAdminRecord(adminVal) {
  const isLegacyBool = adminVal === true;
  const isRoleObj =
    Boolean(adminVal) &&
    typeof adminVal === "object" &&
    typeof adminVal.role === "string" &&
    VALID_ADMIN_ROLES.has(adminVal.role);
  return {
    isAdmin: isLegacyBool || isRoleObj,
    adminRole: isLegacyBool ? "super_admin" : isRoleObj ? adminVal.role : null,
  };
}

/**
 * Pure policy check: whether an authenticated account satisfies the email verification requirement.
 * Admins and previously syndicate-verified engineers are exempt.
 */
export function isEmailVerificationSatisfied({
  emailVerified = false,
  isAdmin = false,
  verifiedBySyndicate = false,
} = {}) {
  return Boolean(emailVerified || isAdmin || verifiedBySyndicate);
}

async function fetchUnverifiedAccountExemptions(uid, idToken) {
  const dbUrl = getDatabaseUrl();
  if (!dbUrl) {
    return {
      ok: false,
      status: 500,
      error: "FIREBASE_DATABASE_URL غير مضبوط على السيرفر.",
    };
  }

  try {
    const authParam = encodeURIComponent(idToken);
    const uidParam = encodeURIComponent(uid);
    const [adminRes, verifiedRes] = await Promise.all([
      fetch(`${dbUrl}/admins/${uidParam}.json?auth=${authParam}`),
      fetch(`${dbUrl}/engineers/${uidParam}/verifiedBySyndicate.json?auth=${authParam}`),
    ]);

    const adminVal = adminRes.ok ? await adminRes.json() : null;
    const verifiedVal = verifiedRes.ok ? await verifiedRes.json() : false;
    const { isAdmin, adminRole } = isAdminRecord(adminVal);

    return {
      ok: true,
      isAdmin,
      adminRole,
      verifiedBySyndicate: verifiedVal === true,
    };
  } catch (err) {
    console.error("fetchUnverifiedAccountExemptions error:", err);
    return {
      ok: false,
      status: 500,
      error: "تعذر التحقق من حالة تفعيل الحساب حالياً.",
    };
  }
}

/**
 * Verifies a Firebase ID Token passed via Authorization: Bearer <token> header
 * using Google's public x509 certificates (no Firebase Admin SDK needed on Spark).
 * Enforces email_verified for non-admin, non-syndicate-verified engineer accounts.
 */
export async function verifyFirebaseRequest(req, { requireVerifiedEmail = true } = {}) {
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

    const emailVerified = payload.email_verified === true;
    let isAdmin = false;
    let adminRole = null;
    let verifiedBySyndicate = false;

    if (requireVerifiedEmail && !emailVerified) {
      const exemption = await fetchUnverifiedAccountExemptions(payload.sub, token);
      if (!exemption.ok) {
        return exemption;
      }
      isAdmin = exemption.isAdmin;
      adminRole = exemption.adminRole;
      verifiedBySyndicate = exemption.verifiedBySyndicate;

      if (
        !isEmailVerificationSatisfied({
          emailVerified,
          isAdmin,
          verifiedBySyndicate,
        })
      ) {
        return {
          ok: false,
          status: 403,
          code: "EMAIL_NOT_VERIFIED",
          error: "يرجى تأكيد بريدك الإلكتروني أولاً قبل استخدام خدمات الذكاء الاصطناعي.",
        };
      }
    }

    return {
      ok: true,
      uid: payload.sub,
      email: payload.email || "",
      emailVerified,
      isAdmin,
      adminRole,
      idToken: token,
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

/**
 * Verifies both Firebase ID Token authenticity and admin membership in RTDB (/admins/$uid)
 * without requiring Firebase Admin SDK (Spark compatible).
 */
export async function verifyAdminRequest(req) {
  const authResult = await verifyFirebaseRequest(req, { requireVerifiedEmail: false });
  if (!authResult.ok) return authResult;

  const dbUrl = getDatabaseUrl();

  if (!dbUrl) {
    return {
      ok: false,
      status: 500,
      error: "FIREBASE_DATABASE_URL غير مضبوط على السيرفر.",
    };
  }

  try {
    const res = await fetch(
      `${dbUrl}/admins/${encodeURIComponent(authResult.uid)}.json?auth=${encodeURIComponent(
        authResult.idToken
      )}`
    );
    if (!res.ok) {
      return {
        ok: false,
        status: 403,
        error: "هذه الخدمة مخصصة لمسؤولي النقابة فقط.",
      };
    }

    const adminVal = await res.json();
    const { isAdmin, adminRole } = isAdminRecord(adminVal);

    if (!isAdmin) {
      return {
        ok: false,
        status: 403,
        error: "هذه الخدمة مخصصة لمسؤولي النقابة فقط.",
      };
    }

    return {
      ...authResult,
      isAdmin: true,
      adminRole,
    };
  } catch (err) {
    console.error("verifyAdminRequest error:", err);
    return {
      ok: false,
      status: 500,
      error: "تعذر التحقق من صلاحيات الإدارة حالياً.",
    };
  }
}
