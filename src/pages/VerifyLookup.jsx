import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { sanitizeCertCode } from "../utils/validation";

export default function VerifyLookup() {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");
    const cleaned = sanitizeCertCode(code);
    if (!cleaned) {
      setError("أدخل كود وثيقة صحيح (حروف وأرقام وشرطات فقط بدون مسافات أو رموز خاصة).");
      return;
    }
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="bg-blueprint-subtle flex min-h-screen items-center justify-center bg-surface px-gutter-md py-gutter-xl font-body text-on-surface">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
        <div className="h-1.5 bg-gradient-to-l from-primary via-primary-container to-secondary" />
        <div className="p-gutter-lg sm:p-gutter-xl">
          <div className="flex items-center justify-center gap-gutter-sm">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-tint text-on-primary-tint">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                verified_user
              </span>
            </div>
            <div className="text-right">
              <p className="font-headline text-title-md text-on-surface">
                منظومة التحقق الرقمي
              </p>
              <p className="font-label text-label-md text-on-surface-variant">
                نقابة المهندسين بالبحيرة
              </p>
            </div>
          </div>

          <div className="mx-auto mt-gutter-lg flex h-14 w-14 items-center justify-center rounded-xl border border-primary/20 bg-primary-tint text-primary">
            <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">
              qr_code_scanner
            </span>
          </div>

          <h1 className="mt-gutter-md text-center font-headline text-headline-sm text-on-surface">
            التحقق من صحة وثيقة أو بطاقة
          </h1>
          <p className="mt-gutter-xs text-center font-body text-body-md leading-relaxed text-on-surface-variant">
            أدخل كود التحقق المطبوع على الشهادة أو البطاقة لمطابقة حالتها وصلاحيتها مباشرة مع سجل النقابة.
          </p>

          <FeedbackBanner
            type="error"
            message={error}
            onDismiss={() => setError("")}
            className="mt-gutter-md"
          />

          <form onSubmit={handleSubmit} className="mt-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="lookup-code" className="font-label text-label-lg text-on-surface">
                كود الوثيقة
              </label>
              <div className="relative">
                <span
                  className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-title-md text-outline"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  id="lookup-code"
                  type="text"
                  dir="ltr"
                  required
                  value={code}
                  onChange={(e) => {
                    setCode(e.target.value);
                    if (error) setError("");
                  }}
                  placeholder="BEH-2026-1001"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 pr-10 text-left font-mono text-body-md font-semibold text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
                />
              </div>
            </div>

            <button
              type="submit"
              className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
            >
              <span>التحقق الآن</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_back
              </span>
            </button>
          </form>

          <div className="mt-gutter-md rounded-md border border-outline-variant bg-surface-container-low p-gutter-sm text-center font-label text-label-md text-on-surface-variant">
            مثال تجريبي متاح للفحص:{" "}
            <Link
              to="/verify/BEH-2026-1001"
              dir="ltr"
              className="font-mono font-bold text-primary underline underline-offset-4 hover:text-primary-container"
            >
              BEH-2026-1001
            </Link>
          </div>

          <Link
            to="/"
            className="mt-gutter-md inline-flex min-h-10 w-full items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_forward
            </span>
            <span>العودة للصفحة الرئيسية</span>
          </Link>
        </div>
      </div>
    </div>
  );
}