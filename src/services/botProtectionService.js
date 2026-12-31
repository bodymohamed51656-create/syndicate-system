/**
 * Pre-authentication anti-bot gate backed by Vercel BotID + Honeypot + IP Rate Limit.
 * Called before Firebase Auth login, registration, and password reset requests.
 */
export async function verifyHumanBeforeAuth({
  action = "login",
  honeypot = "",
  formLoadedAt = 0,
} = {}) {
  let res;
  try {
    res = await fetch("/api/verify-human", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        action,
        honeypot,
        formLoadedAt,
      }),
    });
  } catch {
    throw new Error("تعذر الاتصال بخدمة التحقق الأمني. تحقق من اتصال الإنترنت وحاول مرة أخرى.");
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.verified) {
    throw new Error(
      data?.error || "تعذر التحقق من أن الطلب صادر من مستخدم حقيقي. يرجى إعادة المحاولة."
    );
  }
  return data;
}
