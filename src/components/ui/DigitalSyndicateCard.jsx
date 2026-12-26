import { useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import {
  BadgeCheck,
  Check,
  Clock,
  Copy,
  ExternalLink,
  QrCode,
  RotateCw,
  ShieldCheck,
} from "lucide-react";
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
          className="flip-card-face relative flex min-h-[300px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#002682]/30 bg-gradient-to-bl from-[#002682] via-[#0037B0] to-[#1D4ED8] p-5 text-white shadow-[0_14px_30px_-14px_rgba(0,38,130,0.45)]"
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
                <p className="truncate font-['Cairo',sans-serif] text-[13.5px] font-bold leading-tight text-white">
                  نقابة المهندسين بالبحيرة
                </p>
                <p className="truncate font-['IBM_Plex_Sans_Arabic',sans-serif] text-[11px] text-[#DCE3FF]">
                  بطاقة العضوية الرقمية
                </p>
              </div>
            </div>

            <span
              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                isActive ? "bg-[#82F5C1] text-[#003825]" : "bg-[#FDE68A] text-[#6B3A00]"
              }`}
            >
              {isActive ? (
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{isActive ? "اشتراك ساري" : "بحاجة للتجديد"}</span>
            </span>
          </div>

          {/* Center: Engineer Name + Division */}
          <div className="relative my-4 flex flex-col gap-1">
            <h4 className="truncate font-['Cairo',sans-serif] text-xl font-bold leading-snug text-white">
              {fullName}
            </h4>
            <p className="truncate font-['IBM_Plex_Sans_Arabic',sans-serif] text-[13px] text-[#DCE3FF]">
              {profile?.division || "شعبة هندسية"} — فرع {profile?.branch || "دمنهور"}
            </p>
            <div className="mt-1 flex items-center gap-1.5 text-[11.5px] font-medium text-[#82F5C1]">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isVerified ? "عضوية موثّقة إلكترونياً" : "قيد التوثيق النقابي"}</span>
            </div>
          </div>

          {/* Bottom Strip: Syndicate ID + Grad Year + Expiry + Flip Trigger */}
          <div className="relative flex flex-col gap-3 border-t border-white/15 pt-3">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <span className="block text-[10.5px] text-[#CAD3FF]">رقم القيد</span>
                <span
                  dir="ltr"
                  className="tabular-nums block text-right font-['JetBrains_Mono',monospace] text-[13px] font-semibold text-white"
                >
                  {profile?.syndicateId || "—"}
                </span>
              </div>
              <div>
                <span className="block text-[10.5px] text-[#CAD3FF]">التخرج</span>
                <span
                  dir="ltr"
                  className="tabular-nums block text-right font-['JetBrains_Mono',monospace] text-[13px] font-semibold text-white"
                >
                  {profile?.gradYear ? String(profile.gradYear) : "—"}
                </span>
              </div>
              <div>
                <span className="block text-[10.5px] text-[#CAD3FF]">صالح حتى</span>
                <span
                  dir="ltr"
                  className="tabular-nums block text-right font-['JetBrains_Mono',monospace] text-[12.5px] font-semibold text-white"
                >
                  {expiryText}
                </span>
              </div>
            </div>

            <button
              type="button"
              tabIndex={flipped ? -1 : 0}
              onClick={() => setFlipped(true)}
              className="no-print inline-flex min-h-[38px] w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-3 py-2 font-['IBM_Plex_Sans_Arabic',sans-serif] text-xs font-semibold text-white transition-colors hover:bg-white/25"
            >
              <QrCode className="h-4 w-4 text-[#82F5C1]" aria-hidden="true" />
              <span>اقلب البطاقة لعرض رمز التحقق QR</span>
              <RotateCw className="h-3.5 w-3.5 opacity-80" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* BACK FACE — Live QR Verification & Copy Controls */}
        <div
          aria-hidden={!flipped}
          className="flip-card-face flip-card-back absolute inset-0 flex min-h-[300px] w-full flex-col justify-between overflow-hidden rounded-2xl border border-[#DCDDF0] bg-white p-5 text-[#1A1B23] shadow-[0_12px_28px_-14px_rgba(0,38,130,0.18)]"
        >
          {/* Back Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#EFEFFF] pb-2.5">
            <div className="flex items-center gap-2">
              <QrCode className="h-4 w-4 text-[#0037B0]" aria-hidden="true" />
              <span className="font-['Cairo',sans-serif] text-sm font-bold text-[#002682]">
                التحقق الفوري بالرمز الرقمي
              </span>
            </div>
            <button
              type="button"
              tabIndex={flipped ? 0 : -1}
              onClick={() => setFlipped(false)}
              className="no-print inline-flex items-center gap-1 rounded-lg bg-[#F3F2FE] px-2.5 py-1 text-[11.5px] font-semibold text-[#002682] transition-colors hover:bg-[#E4E7FF]"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>الوجه الأمامي</span>
            </button>
          </div>

          {/* Center QR or Pending State */}
          {cardCertCode ? (
            <div className="my-2 flex flex-col items-center gap-2.5 text-center">
              <div className="rounded-xl border border-[#DCDDF0] bg-white p-2.5">
                <QRCodeSVG
                  value={verifyQrUrl}
                  size={132}
                  level="M"
                  fgColor="#002682"
                  bgColor="#FFFFFF"
                />
              </div>
              <span
                dir="ltr"
                className="tabular-nums rounded-lg border border-[#E4E5F4] bg-[#FAF8FF] px-3 py-1 font-['JetBrains_Mono',monospace] text-xs font-semibold text-[#002682]"
              >
                {cardCertCode}
              </span>
            </div>
          ) : (
            <div className="my-2 flex flex-col items-center justify-center gap-2 rounded-xl bg-[#FAF8FF] px-4 py-5 text-center">
              <QrCode className="h-8 w-8 text-[#0037B0]/60" aria-hidden="true" />
              <p className="font-['Cairo',sans-serif] text-sm font-bold text-[#1A1B23]">
                الرمز الرقمي قيد التفعيل
              </p>
              <p className="text-xs leading-relaxed text-[#3B3E4D]">
                يصدر رمز QR الدائم فور تجديد الاشتراك السنوي أو اعتماد أول وثيقة نقابية.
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
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#DCDDF0] bg-[#FAF8FF] px-3 py-1.5 text-xs font-semibold text-[#1A1B23] transition-colors hover:border-[#0037B0] hover:text-[#0037B0]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-[#006C4A]" aria-hidden="true" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>نسخ الكود</span>
                  </>
                )}
              </button>
              <Link
                to={verifyPath}
                tabIndex={flipped ? 0 : -1}
                onClick={onNavigateVerify}
                className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0037B0] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <span>صفحة التحقق</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          ) : (
            <Link
              to="/engineer/new?service=srv_renew"
              tabIndex={flipped ? 0 : -1}
              onClick={onNavigateVerify}
              className="no-print inline-flex min-h-[38px] w-full items-center justify-center rounded-xl bg-[#0037B0] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
            >
              تجديد الاشتراك السنوي
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
