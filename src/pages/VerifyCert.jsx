import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import { THEME_COLORS } from "../config/theme";
import { subscribeCertificateByCode } from "../services/certificatesService";
import { todayCairoIso } from "../utils/date";
import { sanitizeCertCode } from "../utils/validation";
import BrandLogo from "../components/ui/BrandLogo";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import { useToast } from "../context/ToastContext";

function getCertificateStatus(cert) {
  if (!cert) return null;
  const isRevoked = cert.status === "revoked";
  const isExpired =
    !isRevoked && Boolean(cert.expiresAt) && String(cert.expiresAt) < todayCairoIso();
  const isValid = cert.status === "valid" && !isExpired;

  if (isRevoked) {
    return {
      key: "revoked",
      title: "وثيقة ملغاة وغير معتمدة",
      subtitle: cert.revokeReason
        ? `سبب الإلغاء: ${cert.revokeReason}`
        : "تم إلغاء هذه الوثيقة من إدارة نقابة المهندسين بالبحيرة.",
      icon: "block",
      wrapCls: "border-danger-border bg-danger-surface text-danger-ink",
      iconWrapCls: "bg-error-container text-error",
      sealBorder: "border-error/50",
      sealBg: "bg-danger-surface",
      sealText: "text-danger-ink",
      sealLabel: "وثيقة ملغاة",
    };
  }

  if (isExpired) {
    return {
      key: "expired",
      title: "وثيقة منتهية الصلاحية",
      subtitle: `انتهت صلاحية هذه الوثيقة في ${cert.expiresAt}. يُرجى التجديد لإصدار وثيقة سارية.`,
      icon: "schedule",
      wrapCls: "border-warning-border bg-warning-surface text-warning-ink",
      iconWrapCls: "bg-tertiary-container text-tertiary",
      sealBorder: "border-tertiary/45",
      sealBg: "bg-warning-surface",
      sealText: "text-warning-ink",
      sealLabel: "منتهية الصلاحية",
    };
  }

  if (isValid) {
    return {
      key: "valid",
      title: "وثيقة رسمية سارية وموثّقة إلكترونياً",
      subtitle: cert.type || cert.serviceTitle || "وثيقة صادرة عن نقابة المهندسين الفرعية بالبحيرة",
      icon: "verified",
      wrapCls: "border-success-border bg-success-surface text-on-secondary-container",
      iconWrapCls: "bg-success-tint text-secondary",
      sealBorder: "border-secondary/45",
      sealBg: "bg-success-surface",
      sealText: "text-success-ink",
      sealLabel: "موثّقة إلكترونياً",
    };
  }

  return {
    key: "invalid",
    title: "وثيقة غير صالحة",
    subtitle: cert.type || "حالة الوثيقة غير معتمدة حالياً.",
    icon: "error",
    wrapCls: "border-danger-border bg-danger-surface text-danger-ink",
    iconWrapCls: "bg-error-container text-error",
    sealBorder: "border-error/50",
    sealBg: "bg-danger-surface",
    sealText: "text-danger-ink",
    sealLabel: "غير معتمدة",
  };
}

export default function VerifyCert() {
  const { certCode: rawCertCode } = useParams();
  const cleanCode = useMemo(() => sanitizeCertCode(rawCertCode || ""), [rawCertCode]);
  const toast = useToast();

  const [certState, setCertState] = useState({ code: "", cert: null, error: "" });
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!cleanCode) return undefined;

    return subscribeCertificateByCode(
      cleanCode,
      (val) => setCertState({ code: cleanCode, cert: val, error: "" }),
      (err) => setCertState({ code: cleanCode, cert: null, error: err.message })
    );
  }, [cleanCode]);

  const loading = Boolean(cleanCode) && certState.code !== cleanCode;
  const cert = cleanCode && certState.code === cleanCode ? certState.cert : null;
  const error = cleanCode && certState.code === cleanCode ? certState.error : "";

  const statusMeta = useMemo(() => getCertificateStatus(cert), [cert]);
  const displayCode = cert?.certCode || cleanCode;
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const qrValue = displayCode ? `${origin}/verify/${encodeURIComponent(displayCode)}` : "";
  const checkDate = todayCairoIso();

  const fields = cert
    ? [
        { label: "الاسم الكامل للمهندس", value: cert.engineerName || "—", dir: "rtl", mono: false },
        { label: "رقم القيد النقابي", value: cert.syndicateId || "—", dir: "ltr", mono: true },
        { label: "الشعبة الهندسية", value: cert.division || "—", dir: "rtl", mono: false },
        { label: "الفرع النقابي", value: cert.branch || "دمنهور — البحيرة", dir: "rtl", mono: false },
        { label: "نوع الوثيقة", value: cert.type || cert.serviceTitle || "شهادة نقابية", dir: "rtl", mono: false },
        {
          label: "رقم الإيصال المالي",
          value: cert.receiptNumber || "معاملة مجانية / بدون إيصال",
          dir: cert.receiptNumber ? "ltr" : "rtl",
          mono: Boolean(cert.receiptNumber),
        },
        { label: "تاريخ الإصدار", value: cert.issuedAt || "—", dir: "ltr", mono: true },
        { label: "صالحة حتى", value: cert.expiresAt || "—", dir: "ltr", mono: true },
      ]
    : [];

  const handleCopyCode = async () => {
    if (!displayCode) return;
    try {
      await navigator.clipboard.writeText(displayCode);
      setCopied(true);
      toast.success(`تم نسخ كود التحقق ${displayCode}`);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.warning(`كود التحقق هو: ${displayCode}`);
    }
  };

  return (
    <div className="print-certificate-shell bg-blueprint-subtle flex min-h-screen flex-col items-center justify-center bg-surface px-4 py-8 font-body text-on-surface sm:px-6 sm:py-10">
      <article className="print-certificate relative w-full max-w-[780px] overflow-hidden rounded-2xl border-2 border-on-primary-tint/25 bg-surface-container-lowest shadow-[0_20px_50px_-24px_rgba(var(--theme-primary-dark-rgb),0.2)]">
        {/* Top Institutional Band */}
        <div className="h-2 bg-gradient-to-l from-on-primary-tint via-primary to-secondary" />

        {/* Classic Double Certificate Border Frame */}
        <div className="m-2.5 rounded-xl border border-border-subtle p-5 sm:m-4 sm:p-8">
          {/* Institutional Masthead */}
          <header className="flex flex-col justify-between gap-4 border-b border-border-subtle pb-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <BrandLogo className="h-12 w-12 shrink-0" />
              <div className="flex flex-col">
                <p className="font-headline text-[18px] font-bold leading-snug text-on-primary-tint sm:text-[20px]">
                  نقابة المهندسين الفرعية بالبحيرة
                </p>
                <p className="text-xs font-medium text-ink-secondary sm:text-sm">
                  البوابة الرقمية — منظومة التحقق الإلكتروني المعتمد من الوثائق
                </p>
              </div>
            </div>

            {displayCode && (
              <div className="flex flex-col items-start gap-1 rounded-xl bg-surface px-3.5 py-2 sm:items-end">
                <span className="text-[11px] font-semibold text-ink-secondary">كود التحقق المرجعي</span>
                <span
                  dir="ltr"
                  className="tabular-nums font-mono text-sm font-bold text-on-primary-tint"
                >
                  {displayCode}
                </span>
              </div>
            )}
          </header>

          {/* Body Content */}
          {loading ? (
            <div
              role="status"
              aria-busy="true"
              aria-label="جارٍ التحقق من صحة الوثيقة..."
              className="flex flex-col gap-5 py-8"
            >
              <div className="skeleton-shimmer h-20 w-full rounded-xl" />
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: 6 }).map((_, i) => (
                  <div key={i} className="flex flex-col gap-2 py-2">
                    <div className="skeleton-shimmer h-3.5 w-28 rounded" />
                    <div className="skeleton-shimmer h-5 w-44 rounded-md" />
                  </div>
                ))}
              </div>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="my-6 flex items-center justify-center gap-2.5 rounded-xl border border-danger-border bg-danger-surface p-5 text-center text-sm font-semibold text-danger-ink"
            >
              <span className="material-symbols-outlined shrink-0 text-[20px]" aria-hidden="true">
                error
              </span>
              <span>حدث خطأ أثناء الاتصال بقاعدة البيانات: {error}</span>
            </div>
          ) : !cleanCode || !cert ? (
            <div className="py-6">
              <EmptyStateVisual
                icon="gpp_bad"
                title="وثيقة غير مسجّلة في سجل النقابة"
                description={
                  <>
                    لا يوجد سجل مطابق للكود المدخل (
                    <bdi dir="ltr" className="inline-block font-mono">
                      {rawCertCode || "—"}
                    </bdi>
                    ). تأكد من كتابة الكود بصيغة صحيحة مثل{" "}
                    <bdi dir="ltr" className="inline-block font-mono">
                      BEH-2026-1001
                    </bdi>
                    .
                  </>
                }
              />
            </div>
          ) : (
            <>
              {/* Status Ribbon */}
              <div
                className={`mt-5 flex flex-col items-start gap-3.5 rounded-xl border p-4 sm:flex-row sm:items-center ${statusMeta.wrapCls}`}
              >
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${statusMeta.iconWrapCls}`}
                >
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    {statusMeta.icon}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="font-headline text-[18px] font-bold leading-snug sm:text-[20px]">
                    {statusMeta.title}
                  </h1>
                  <p className="mt-0.5 text-sm leading-relaxed opacity-95">{statusMeta.subtitle}</p>
                </div>
              </div>

              {/* Formal 2-Column Certificate Data Sheet */}
              <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                {fields.map((field) => (
                  <div
                    key={field.label}
                    className="flex flex-col gap-1 border-b border-primary-tint pb-3"
                  >
                    <dt className="text-xs font-semibold text-on-surface-variant">{field.label}</dt>
                    <dd
                      dir={field.dir}
                      className={`text-[15px] font-bold text-on-surface ${
                        field.mono
                          ? "tabular-nums text-right font-mono text-[14px]"
                          : "font-headline"
                      }`}
                    >
                      {field.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {/* Official QR & Electronic Verification Seal Footer */}
              <footer className="mt-6 flex flex-col items-center justify-between gap-6 border-t border-border-subtle pt-6 sm:flex-row">
                {/* Embedded Live QR Code */}
                <div className="flex items-center gap-4">
                  <div className="shrink-0 rounded-xl border border-border-subtle bg-surface-container-lowest p-2">
                    <QRCodeSVG
                      value={qrValue}
                      size={92}
                      level="M"
                      fgColor={THEME_COLORS["on-primary-tint"]}
                      bgColor="#FFFFFF"
                    />
                  </div>
                  <div className="flex flex-col gap-1 text-right">
                    <p className="font-headline text-sm font-bold text-on-primary-tint">
                      رمز التحقق الرقمي المباشر
                    </p>
                    <p className="max-w-[260px] text-xs leading-relaxed text-ink-secondary">
                      امسح الرمز بكاميرا الهاتف لمطابقة هذه الوثيقة لحظياً مع السجل الرسمي لبوابة نقابة المهندسين بالبحيرة.
                    </p>
                    <p className="text-[11px] font-medium text-on-surface-variant">
                      تاريخ الفحص (القاهرة):{" "}
                      <span dir="ltr" className="tabular-nums font-mono">
                        {checkDate}
                      </span>
                    </p>
                  </div>
                </div>

                {/* Official Syndicate Electronic Verification Seal */}
                <div
                  className={`flex h-[118px] w-[118px] shrink-0 flex-col items-center justify-center rounded-full border-2 border-dashed p-2 text-center ${statusMeta.sealBorder} ${statusMeta.sealBg} ${statusMeta.sealText}`}
                >
                  <div
                    className={`flex h-full w-full flex-col items-center justify-center rounded-full border px-2 ${statusMeta.sealBorder}`}
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      verified_user
                    </span>
                    <span className="mt-1 font-headline text-[11px] font-bold leading-tight">
                      {statusMeta.sealLabel}
                    </span>
                    <span className="mt-0.5 text-[9.5px] font-semibold leading-tight opacity-85">
                      نقابة المهندسين بالبحيرة
                    </span>
                  </div>
                </div>
              </footer>
            </>
          )}

          {/* Action Bar (Hidden in Print) */}
          <div className="no-print mt-7 flex flex-wrap items-center gap-2.5 border-t border-primary-tint pt-5">
            {cert && (
              <>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    print
                  </span>
                  <span>طباعة الوثيقة الرسمية</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface px-4 py-2 text-sm font-semibold text-on-surface transition-colors hover:border-primary hover:text-primary"
                >
                  <span
                    className={`material-symbols-outlined text-[18px] ${copied ? "text-secondary" : ""}`}
                    aria-hidden="true"
                  >
                    {copied ? "check" : "content_copy"}
                  </span>
                  <span>{copied ? "تم النسخ" : "نسخ الكود"}</span>
                </button>
              </>
            )}
            <Link
              to="/verify"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-container-lowest px-4 py-2 text-sm font-semibold text-on-primary-tint transition-colors hover:bg-surface-container-low"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                search
              </span>
              <span>فحص كود آخر</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-border-subtle bg-surface-container-lowest px-4 py-2 text-sm font-semibold text-ink-secondary transition-colors hover:bg-surface-container-low hover:text-on-primary-tint"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                home
              </span>
              <span>الرئيسية</span>
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
