import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { mapAuthError, useAuth } from "../../context/AuthContext";
import BrandLogo from "../ui/BrandLogo";

const RESEND_COOLDOWN_SEC = 60;

export default function EmailVerificationGate() {
  const { user, resendVerificationEmail, refreshEmailVerification, logout } = useAuth();
  const [checking, setChecking] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const lastAutoCheckRef = useRef(0);

  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = window.setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleCheckVerified = useCallback(
    async ({ silent = false } = {}) => {
      if (checking) return;
      setChecking(true);
      if (!silent) {
        setErrorMessage("");
        setStatusMessage("");
      }
      try {
        const verified = await refreshEmailVerification();
        if (!verified && !silent) {
          setErrorMessage(
            "لم يتم تأكيد البريد الإلكتروني بعد. افتح رابط التفعيل المرسل لبريدك ثم اضغط «تحققت من البريد»."
          );
        }
      } catch (err) {
        if (!silent) {
          setErrorMessage(mapAuthError(err));
        }
      } finally {
        setChecking(false);
      }
    },
    [checking, refreshEmailVerification]
  );

  // Automatically re-check verification state when user returns from their inbox tab
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== "visible") return;
      const now = Date.now();
      if (now - lastAutoCheckRef.current < 5000) return;
      lastAutoCheckRef.current = now;
      handleCheckVerified({ silent: true });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [handleCheckVerified]);

  const handleResend = async () => {
    if (resending || cooldown > 0) return;
    setResending(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      await resendVerificationEmail();
      setCooldown(RESEND_COOLDOWN_SEC);
      setStatusMessage("تم إرسال رابط تفعيل جديد إلى بريدك الإلكتروني بنجاح.");
    } catch (err) {
      setErrorMessage(mapAuthError(err));
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface font-body text-on-surface antialiased">
      <header className="sticky top-0 z-30 w-full border-b border-outline-variant bg-surface-container-lowest/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <BrandLogo className="h-9 w-9 shrink-0" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-title text-title-md text-on-surface">
                نقابة المهندسين بالبحيرة
              </span>
              <span className="hidden truncate text-label-md text-secondary sm:block">
                تفعيل الحساب والتحقق من البريد الإلكتروني
              </span>
            </div>
          </Link>

          <button
            type="button"
            onClick={logout}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-3.5 text-label-lg text-on-surface transition-colors hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <section className="w-full rounded-2xl border border-outline-variant bg-surface-container-lowest p-6 shadow-sm sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-tint text-primary">
            <span className="material-symbols-outlined text-[30px]" aria-hidden="true">
              mark_email_unread
            </span>
          </div>

          <h1 className="mt-5 text-center font-headline text-headline-sm text-on-surface">
            أكّد بريدك الإلكتروني للمتابعة
          </h1>

          <p className="mt-2.5 text-center text-body-md leading-relaxed text-on-surface-variant">
            أرسلنا رابط تفعيل إلى بريدك الإلكتروني المسجّل. افتح الرسالة واضغط على رابط التفعيل
            لتأكيد ملكية البريد والدخول إلى بوابة المهندس:
          </p>

          <div className="mt-4 rounded-xl border border-outline-variant bg-surface px-4 py-3 text-center">
            <span className="block text-label-md text-on-surface-variant">البريد المسجّل</span>
            <span
              dir="ltr"
              className="mt-0.5 block break-all font-mono text-title-sm font-semibold text-primary"
            >
              {user?.email || "—"}
            </span>
          </div>

          {statusMessage && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2 rounded-xl border border-success-border bg-success-tint px-3.5 py-2.5 text-body-sm text-success-ink"
            >
              <span className="material-symbols-outlined mt-0.5 text-[18px]" aria-hidden="true">
                check_circle
              </span>
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-error/30 bg-error-container px-3.5 py-2.5 text-body-sm text-on-error-container"
            >
              <span className="material-symbols-outlined mt-0.5 text-[18px]" aria-hidden="true">
                error
              </span>
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="mt-6 flex flex-col gap-3">
            <button
              type="button"
              disabled={checking}
              onClick={() => handleCheckVerified({ silent: false })}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-label-lg text-on-primary transition-colors hover:bg-primary-container disabled:opacity-70"
            >
              <span
                className={`material-symbols-outlined text-[20px] ${checking ? "animate-spin" : ""}`}
                aria-hidden="true"
              >
                {checking ? "progress_activity" : "verified"}
              </span>
              <span>{checking ? "جارٍ التحقق..." : "تحققت من البريد — متابعة"}</span>
            </button>

            <button
              type="button"
              disabled={resending || cooldown > 0}
              onClick={handleResend}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-outline-variant bg-surface-container-lowest px-5 py-2.5 text-label-lg text-on-surface transition-colors hover:bg-surface-container-low disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-[20px] ${resending ? "animate-spin" : ""}`}
                aria-hidden="true"
              >
                {resending ? "progress_activity" : "forward_to_inbox"}
              </span>
              <span>
                {resending
                  ? "جارٍ الإرسال..."
                  : cooldown > 0
                  ? `إعادة الإرسال متاحة بعد ${cooldown} ثانية`
                  : "إعادة إرسال رابط التفعيل"}
              </span>
            </button>
          </div>

          <p className="mt-5 text-center text-body-sm text-on-surface-variant">
            إذا لم تجد الرسالة في البريد الوارد، يرجى مراجعة مجلد الرسائل غير المرغوب فيها (Spam).
          </p>
        </section>
      </main>
    </div>
  );
}
