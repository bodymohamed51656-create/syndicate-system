import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { onValue, ref } from "firebase/database";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertCircle,
  BadgeCheck,
  Ban,
  Check,
  Clock,
  Copy,
  Home,
  Printer,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { db } from "../config/firebase";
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
      Icon: Ban,
      wrapCls: "border-[#F5C2C7] bg-[#FFF2F3] text-[#881337]",
      iconWrapCls: "bg-[#FFE1E4] text-[#BA1A1A]",
      sealBorder: "border-[#BA1A1A]/50",
      sealBg: "bg-[#FFF2F3]",
      sealText: "text-[#9F1239]",
      sealLabel: "وثيقة ملغاة",
    };
  }

  if (isExpired) {
    return {
      key: "expired",
      title: "وثيقة منتهية الصلاحية",
      subtitle: `انتهت صلاحية هذه الوثيقة في ${cert.expiresAt}. يُرجى التجديد لإصدار وثيقة سارية.`,
      Icon: Clock,
      wrapCls: "border-[#F2CFA0] bg-[#FFF9F0] text-[#78350F]",
      iconWrapCls: "bg-[#FCE8C8] text-[#9A5309]",
      sealBorder: "border-[#9A5309]/45",
      sealBg: "bg-[#FFF9F0]",
      sealText: "text-[#8A4B08]",
      sealLabel: "منتهية الصلاحية",
    };
  }

  if (isValid) {
    return {
      key: "valid",
      title: "وثيقة رسمية سارية وموثّقة إلكترونياً",
      subtitle: cert.type || cert.serviceTitle || "وثيقة صادرة عن نقابة المهندسين الفرعية بالبحيرة",
      Icon: BadgeCheck,
      wrapCls: "border-[#B4E8D0] bg-[#F3FCF8] text-[#003825]",
      iconWrapCls: "bg-[#DFF7EC] text-[#006C4A]",
      sealBorder: "border-[#006C4A]/45",
      sealBg: "bg-[#F3FCF8]",
      sealText: "text-[#005238]",
      sealLabel: "موثّقة إلكترونياً",
    };
  }

  return {
    key: "invalid",
    title: "وثيقة غير صالحة",
    subtitle: cert.type || "حالة الوثيقة غير معتمدة حالياً.",
    Icon: AlertCircle,
    wrapCls: "border-[#F5C2C7] bg-[#FFF2F3] text-[#881337]",
    iconWrapCls: "bg-[#FFE1E4] text-[#BA1A1A]",
    sealBorder: "border-[#BA1A1A]/50",
    sealBg: "bg-[#FFF2F3]",
    sealText: "text-[#9F1239]",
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

    const unsub = onValue(
      ref(db, `certificates/${cleanCode}`),
      (snap) => {
        setCertState({
          code: cleanCode,
          cert: snap.exists() ? snap.val() : null,
          error: "",
        });
      },
      (err) => {
        setCertState({ code: cleanCode, cert: null, error: err.message });
      }
    );
    return () => unsub();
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
        { label: "رقم الإيصال المالي", value: cert.receiptNumber || "معاملة مجانية / بدون إيصال", dir: cert.receiptNumber ? "ltr" : "rtl", mono: Boolean(cert.receiptNumber) },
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
    <div className="print-certificate-shell bg-blueprint-subtle flex min-h-screen flex-col items-center justify-center bg-[#FAF8FF] px-4 py-8 font-['IBM_Plex_Sans_Arabic',sans-serif] text-[#1A1B23] sm:px-6 sm:py-10">
      <article className="print-certificate relative w-full max-w-[780px] overflow-hidden rounded-2xl border-2 border-[#002682]/25 bg-white shadow-[0_20px_50px_-24px_rgba(0,38,130,0.2)]">
        {/* Top Institutional Band */}
        <div className="h-2 bg-gradient-to-l from-[#002682] via-[#0037B0] to-[#006C4A]" />

        {/* Classic Double Certificate Border Frame */}
        <div className="m-2.5 rounded-xl border border-[#DCDDF0] p-5 sm:m-4 sm:p-8">
          {/* Institutional Masthead */}
          <header className="flex flex-col justify-between gap-4 border-b border-[#DCDDF0] pb-5 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3.5">
              <BrandLogo className="h-12 w-12 shrink-0" />
              <div className="flex flex-col">
                <p className="font-['Cairo',sans-serif] text-[18px] font-bold leading-snug text-[#002682] sm:text-[20px]">
                  نقابة المهندسين الفرعية بالبحيرة
                </p>
                <p className="text-xs font-medium text-[#3B3E4D] sm:text-sm">
                  البوابة الرقمية — منظومة التحقق الإلكتروني المعتمد من الوثائق
                </p>
              </div>
            </div>

            {displayCode && (
              <div className="flex flex-col items-start gap-1 rounded-xl bg-[#FAF8FF] px-3.5 py-2 sm:items-end">
                <span className="text-[11px] font-semibold text-[#3B3E4D]">كود التحقق المرجعي</span>
                <span
                  dir="ltr"
                  className="tabular-nums font-['JetBrains_Mono',monospace] text-sm font-bold text-[#002682]"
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
              className="my-6 flex items-center justify-center gap-2.5 rounded-xl border border-[#F5C2C7] bg-[#FFF2F3] p-5 text-center text-sm font-semibold text-[#881337]"
            >
              <AlertCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>حدث خطأ أثناء الاتصال بقاعدة البيانات: {error}</span>
            </div>
          ) : !cleanCode || !cert ? (
            <div className="py-6">
              <EmptyStateVisual
                icon={ShieldAlert}
                title="وثيقة غير مسجّلة في سجل النقابة"
                description={`لا يوجد سجل مطابق للكود المدخل (${rawCertCode || "—"}). تأكد من كتابة الكود بصيغة صحيحة مثل BEH-2026-1001.`}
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
                  <statusMeta.Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <h1 className="font-['Cairo',sans-serif] text-[18px] font-bold leading-snug sm:text-[20px]">
                    {statusMeta.title}
                  </h1>
                  <p className="mt-0.5 text-sm leading-relaxed opacity-95">
                    {statusMeta.subtitle}
                  </p>
                </div>
              </div>

              {/* Formal 2-Column Certificate Data Sheet */}
              <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
                {fields.map((field) => (
                  <div
                    key={field.label}
                    className="flex flex-col gap-1 border-b border-[#EFEFFF] pb-3"
                  >
                    <dt className="text-xs font-semibold text-[#434655]">{field.label}</dt>
                    <dd
                      dir={field.dir}
                      className={`text-[15px] font-bold text-[#1A1B23] ${
                        field.mono
                          ? "tabular-nums text-right font-['JetBrains_Mono',monospace] text-[14px]"
                          : "font-['Cairo',sans-serif]"
                      }`}
                    >
                      {field.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {/* Official QR & Electronic Verification Seal Footer */}
              <footer className="mt-6 flex flex-col items-center justify-between gap-6 border-t border-[#DCDDF0] pt-6 sm:flex-row">
                {/* Embedded Live QR Code */}
                <div className="flex items-center gap-4">
                  <div className="shrink-0 rounded-xl border border-[#DCDDF0] bg-white p-2">
                    <QRCodeSVG
                      value={qrValue}
                      size={92}
                      level="M"
                      fgColor="#002682"
                      bgColor="#FFFFFF"
                    />
                  </div>
                  <div className="flex flex-col gap-1 text-right">
                    <p className="font-['Cairo',sans-serif] text-sm font-bold text-[#002682]">
                      رمز التحقق الرقمي المباشر
                    </p>
                    <p className="max-w-[260px] text-xs leading-relaxed text-[#3B3E4D]">
                      امسح الرمز بكاميرا الهاتف لمطابقة هذه الوثيقة لحظياً مع السجل الرسمي لبوابة نقابة المهندسين بالبحيرة.
                    </p>
                    <p className="text-[11px] font-medium text-[#434655]">
                      تاريخ الفحص (القاهرة):{" "}
                      <span dir="ltr" className="tabular-nums font-['JetBrains_Mono',monospace]">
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
                    <ShieldCheck className="h-5 w-5" strokeWidth={2.1} aria-hidden="true" />
                    <span className="mt-1 font-['Cairo',sans-serif] text-[11px] font-bold leading-tight">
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
          <div className="no-print mt-7 flex flex-wrap items-center gap-2.5 border-t border-[#EFEFFF] pt-5">
            {cert && (
              <>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 rounded-xl bg-[#0037B0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  <span>طباعة الوثيقة الرسمية</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DCDDF0] bg-[#FAF8FF] px-4 py-2 text-sm font-semibold text-[#1A1B23] transition-colors hover:border-[#0037B0] hover:text-[#0037B0]"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[#006C4A]" aria-hidden="true" />
                      <span>تم النسخ</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" aria-hidden="true" />
                      <span>نسخ الكود</span>
                    </>
                  )}
                </button>
              </>
            )}
            <Link
              to="/verify"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DCDDF0] bg-white px-4 py-2 text-sm font-semibold text-[#002682] transition-colors hover:bg-[#F3F2FE]"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
              <span>فحص كود آخر</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#DCDDF0] bg-white px-4 py-2 text-sm font-semibold text-[#3B3E4D] transition-colors hover:bg-[#F3F2FE] hover:text-[#002682]"
            >
              <Home className="h-4 w-4" aria-hidden="true" />
              <span>الرئيسية</span>
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}
