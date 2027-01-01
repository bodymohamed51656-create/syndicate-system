import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { THEME_COLORS } from "../../config/theme";
import BrandLogo from "./BrandLogo";
import { useToast } from "../../context/ToastContext";

export default function DigitalSyndicateCard({
  profile,
  fullName = "عضو النقابة",
  cardCertCode = "",
  isActive = false,
  isVerified = false,
  expiryText = "—",
  defaultFlipped = false,
  onNavigateVerify,
}) {
  const toast = useToast();
  const [flipped, setFlipped] = useState(Boolean(defaultFlipped));
  const [copied, setCopied] = useState(false);

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const verifyPath = cardCertCode ? `/verify/${encodeURIComponent(cardCertCode)}` : "/verify";
  const verifyQrUrl = cardCertCode ? `${origin}${verifyPath}` : "";

  const handleCopy = async () => {
    if (!cardCertCode) return;
    try {
      await navigator.clipboard.writeText(cardCertCode);
      setCopied(true);
      toast.success(`تم نسخ كود التحقق ${cardCertCode}`);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.warning(`كود التحقق هو: ${cardCertCode}`);
    }
  };

  return (
    <div className="flip-card-perspective w-full">
      <div className={`flip-card-inner min-h-[300px] w-full ${flipped ? "is-flipped" : ""}`}>
        {/* FRONT FACE — Official Royal-Blue Digital Card */}
        <div
          aria-hidden={flipped}
          className="flip-card-face relative flex min-h-[300px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-on-primary-tint/30 bg-gradient-to-bl from-on-primary-tint via-primary to-primary-container p-5 text-on-primary shadow-[0_14px_30px_-14px_rgba(var(--theme-primary-dark-rgb),0.45)]"
        >
          {/* Subtle Architectural Grid Overlay */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 opacity-[0.12]"
            style={{
              backgroundImage:
                "linear-gradient(to right, rgba(255,255,255,0.45) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.45) 1px, transparent 1px)",
              backgroundSize: "22px 22px",
            }}
          />

          {/* Top Row: Brand Logo + Syndicate Name + Active Pill */}
          <div className="relative flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="rounded-xl bg-white/15 p-1 backdrop-blur-sm">
                <BrandLogo className="h-8 w-8" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-headline text-[13.5px] font-bold leading-tight text-on-primary">
                  نقابة المهندسين بالبحيرة
                </p>
                <p className="truncate font-body text-[11px] text-primary-soft">
                  بطاقة العضوية الرقمية
                </p>
              </div>
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                isActive
                  ? "bg-secondary-container text-on-secondary-container"
                  : "bg-tertiary-container text-on-tertiary-container"
              }`}
            >
              <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                {isActive ? "verified" : "schedule"}
              </span>
              <span>{isActive ? "اشتراك ساري" : "بحاجة للتجديد"}</span>
            </span>
          </div>

          {/* Center: Engineer Name + Division */}
          <div className="relative my-4 flex flex-col gap-1">
            <h4 className="truncate font-headline text-xl font-bold leading-snug text-on-primary">
              {fullName}
            </h4>
            <p className="truncate font-body text-[13px] text-primary-soft">
              {profile?.division || "شعبة هندسية"} — فرع {profile?.branch || "دمنهور"}
            </p>
            <div className="mt-1 flex items-center gap-1.5 text-[11.5px] font-medium text-secondary-container">
              <span className="material-symbols-outlined shrink-0 text-[15px]" aria-hidden="true">
                verified_user
              </span>
              <span>{isVerified ? "عضوية موثّقة إلكترونياً" : "قيد التوثيق النقابي"}</span>
            </div>
          </div>

          {/* Bottom Strip: Syndicate ID + Grad Year + Expiry + Flip Trigger */}
          <div className="relative flex flex-col gap-3 border-t border-white/15 pt-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <span className="block text-[10.5px] text-on-primary-container">رقم القيد</span>
                <span
                  dir="ltr"
                  className="tabular-nums block text-right font-mono text-[13px] font-semibold text-on-primary"
                >
                  {profile?.syndicateId || "—"}
                </span>
              </div>
              <div>
                <span className="block text-[10.5px] text-on-primary-container">التخرج</span>
                <span
                  dir="ltr"
                  className="tabular-nums block text-right font-mono text-[13px] font-semibold text-on-primary"
                >
                  {profile?.gradYear ? String(profile.gradYear) : "—"}
                </span>
              </div>
              <div>
                <span className="block text-[10.5px] text-on-primary-container">صالح حتى</span>
                <span
                  dir="ltr"
                  className="tabular-nums block text-right font-mono text-[12.5px] font-semibold text-on-primary"
                >
                  {expiryText}
                </span>
              </div>
            </div>

            <button
              type="button"
              tabIndex={flipped ? -1 : 0}
              onClick={() => setFlipped(true)}
              className="no-print inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-3 py-2 font-body text-xs font-semibold text-on-primary transition-colors hover:bg-white/25"
            >
              <span className="material-symbols-outlined text-[18px] text-secondary-container" aria-hidden="true">
                qr_code_2
              </span>
              <span>اقلب البطاقة لعرض رمز التحقق QR</span>
              <span className="material-symbols-outlined text-[15px] opacity-80" aria-hidden="true">
                sync
              </span>
            </button>
          </div>
        </div>

        {/* BACK FACE — Live QR Verification & Copy Controls */}
        <div
          aria-hidden={!flipped}
          className="flip-card-face flip-card-back absolute inset-0 flex min-h-[300px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-border-subtle bg-surface-container-lowest p-5 text-on-surface shadow-[0_12px_28px_-14px_rgba(var(--theme-primary-dark-rgb),0.18)]"
        >
          {/* Back Header */}
          <div className="flex items-center justify-between gap-2 border-b border-primary-tint pb-2.5">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                qr_code_2
              </span>
              <span className="font-headline text-sm font-bold text-on-primary-tint">
                التحقق الفوري بالرمز الرقمي
              </span>
            </div>
            <button
              type="button"
              tabIndex={flipped ? 0 : -1}
              onClick={() => setFlipped(false)}
              className="no-print inline-flex items-center gap-1 rounded-lg bg-surface-container-low px-2.5 py-1 text-[11.5px] font-semibold text-on-primary-tint transition-colors hover:bg-primary-tint"
            >
              <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                sync
              </span>
              <span>الوجه الأمامي</span>
            </button>
          </div>

          {/* Center QR or Pending State */}
          {cardCertCode ? (
            <div className="my-2 flex flex-col items-center gap-2.5 text-center">
              <div className="rounded-xl border border-border-subtle bg-surface-container-lowest p-2.5">
                <QRCodeSVG
                  value={verifyQrUrl}
                  size={132}
                  level="M"
                  fgColor={THEME_COLORS["on-primary-tint"]}
                  bgColor="#FFFFFF"
                />
              </div>
              <span
                dir="ltr"
                className="tabular-nums rounded-lg border border-border-subtle bg-surface px-3 py-1 font-mono text-xs font-semibold text-on-primary-tint"
              >
                {cardCertCode}
              </span>
            </div>
          ) : (
            <div className="my-2 flex flex-col items-center justify-center gap-2 rounded-xl bg-surface px-4 py-5 text-center">
              <span className="material-symbols-outlined text-[32px] text-primary/60" aria-hidden="true">
                qr_code_2
              </span>
              <p className="font-headline text-sm font-bold text-on-surface">
                الرمز الرقمي قيد التفعيل
              </p>
              <p className="text-xs leading-relaxed text-ink-secondary">
                يصدر رمز QR الدائم فور اعتماد أول وثيقة نقابية.
              </p>
            </div>
          )}

          {/* Back Actions */}
          {cardCertCode ? (
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                tabIndex={flipped ? 0 : -1}
                onClick={handleCopy}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-on-surface transition-colors hover:border-primary hover:text-primary"
              >
                <span
                  className={`material-symbols-outlined text-[16px] ${copied ? "text-secondary" : ""}`}
                  aria-hidden="true"
                >
                  {copied ? "check" : "content_copy"}
                </span>
                <span>{copied ? "تم النسخ" : "نسخ الكود"}</span>
              </button>
              <Link
                to={verifyPath}
                tabIndex={flipped ? 0 : -1}
                onClick={onNavigateVerify}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container"
              >
                <span>صفحة التحقق</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  open_in_new
                </span>
              </Link>
            </div>
          ) : (
            <Link
              to="/engineer/new"
              tabIndex={flipped ? 0 : -1}
              onClick={onNavigateVerify}
              className="no-print inline-flex min-h-[38px] w-full items-center justify-center rounded-xl bg-primary px-3 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container"
            >
              تقديم طلب خدمة
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
