import { checkBotId } from "botid/server";

const MIN_REGISTER_FILL_MS = 2500;
const MAX_FORM_AGE_MS = 24 * 60 * 60 * 1000;

export function getClientIp(req) {
  const fwd = req?.headers?.["x-forwarded-for"] || req?.headers?.["X-Forwarded-For"] || "";
  if (typeof fwd === "string" && fwd.trim()) {
    return fwd.split(",")[0].trim().slice(0, 64);
  }
  const realIp = req?.headers?.["x-real-ip"] || req?.headers?.["X-Real-Ip"] || "";
  if (typeof realIp === "string" && realIp.trim()) {
    return realIp.trim().slice(0, 64);
  }
  return String(req?.socket?.remoteAddress || "unknown").slice(0, 64);
}

/**
 * Checks hidden honeypot field and unrealistic submission speed for registration.
 * Login allows instant autofill from password managers; registration enforces >= 2.5s fill time.
 */
export function validateAuthSubmissionSignals({
  action = "login",
  honeypot = "",
  formLoadedAt = 0,
  now = Date.now(),
} = {}) {
  if (typeof honeypot === "string" && honeypot.trim().length > 0) {
    return {
      ok: false,
      reason: "honeypot",
      error: "تعذر إتمام التحقق الأمني للطلب. يُرجى المحاولة مجدداً من المتصفح الرسمي.",
    };
  }

  if (action === "register") {
    const loadedNum = Number(formLoadedAt);
    if (Number.isFinite(loadedNum) && loadedNum > 0) {
      const elapsedMs = now - loadedNum;
      if (elapsedMs >= 0 && elapsedMs < MIN_REGISTER_FILL_MS) {
        return {
          ok: false,
          reason: "too_fast",
          error: "تم إرسال نموذج التسجيل بسرعة غير طبيعية. يرجى مراجعة البيانات والمحاولة مرة أخرى.",
        };
      }
      if (elapsedMs > MAX_FORM_AGE_MS) {
        return {
          ok: false,
          reason: "stale_form",
          error: "انتهت صلاحية جلسة النموذج. يرجى تحديث الصفحة والمحاولة مرة أخرى.",
        };
      }
    }
  }

  return { ok: true, reason: "" };
}

/**
 * Verifies the incoming request using Vercel BotID.
 * In development/test (NODE_ENV !== "production"), BotID returns human unless
 * `developmentOptions.bypass` is explicitly passed for automated testing.
 */
export async function verifyNotBot(req, { developmentOptions } = {}) {
  try {
    const isProd = process.env.NODE_ENV === "production";
    const resolvedDevOptions =
      developmentOptions ?? (!isProd ? { isDevelopment: true, bypass: "HUMAN" } : undefined);

    const result = await checkBotId({
      advancedOptions: {
        headers: req?.headers || {},
      },
      ...(resolvedDevOptions ? { developmentOptions: resolvedDevOptions } : {}),
    });

    if (result?.isBot) {
      return {
        ok: false,
        status: 403,
        error: "تم رفض الطلب بواسطة نظام الحماية ضد البوتات. يُرجى استخدام المتصفح الرسمي للبوابة.",
        classificationCategory: result.classificationCategory || "bot",
      };
    }

    return {
      ok: true,
      isHuman: Boolean(result?.isHuman),
      bypassed: Boolean(result?.bypassed),
    };
  } catch (err) {
    console.error("Vercel BotID verification error:", err);
    return {
      ok: false,
      status: 403,
      error: "تعذر التحقق الأمني من المتصفح حالياً. أعد تحميل الصفحة وحاول مرة أخرى.",
    };
  }
}
