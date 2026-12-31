import {
  getClientIp,
  validateAuthSubmissionSignals,
  verifyNotBot,
} from "./_botGuard.js";
import { checkRateLimit } from "./_security.js";

const ALLOWED_ACTIONS = new Set(["login", "register", "reset"]);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const clientIp = getClientIp(req);
  const rate = checkRateLimit(`auth-gate:${clientIp}`, {
    limit: 15,
    windowMs: 60_000,
  });
  if (!rate.allowed) {
    res.setHeader("Retry-After", String(rate.retryAfterSec));
    return res.status(429).json({
      error: `تم تجاوز عدد محاولات التحقق المسموحة. يُرجى الانتظار ${rate.retryAfterSec} ثانية ثم المحاولة مجدداً.`,
    });
  }

  const botCheck = await verifyNotBot(req);
  if (!botCheck.ok) {
    return res.status(botCheck.status).json({ error: botCheck.error });
  }

  let body;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body || {};
  } catch {
    return res.status(400).json({ error: "بيانات التحقق غير صالحة." });
  }

  const action = ALLOWED_ACTIONS.has(body?.action) ? body.action : "login";
  const signalCheck = validateAuthSubmissionSignals({
    action,
    honeypot: body?.honeypot,
    formLoadedAt: body?.formLoadedAt,
  });

  if (!signalCheck.ok) {
    return res.status(403).json({ error: signalCheck.error });
  }

  return res.status(200).json({
    ok: true,
    verified: true,
    action,
  });
}
