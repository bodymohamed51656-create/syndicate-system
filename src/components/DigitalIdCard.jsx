import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Maximize2,
  ExternalLink,
  X,
} from "lucide-react";

function getArabicInitials(fullName = "") {
  const cleaned = fullName.replace(/^م\/\s*/, "").trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "م";
  if (parts.length === 1) return parts[0][0];
  return `${parts[0][0]} ${parts[1][0]}`;
}

export default function DigitalIdCard({ engineer }) {
  const [qrOpen, setQrOpen] = useState(false);
  if (!engineer) return null;

  const isActive = engineer.subscriptionStatus === "active";
  const hasCardCode = Boolean(engineer.cardCertCode);
  const verifyUrl = hasCardCode
    ? `${window.location.origin}/verify/${engineer.cardCertCode}`
    : "";

  return (
    <>
      <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {/* Top Accent Strip */}
        <div className="h-1.5 bg-blue-700" />

        {/* Header */}
        <div className="bg-blueprint-subtle flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-extrabold text-slate-900">
                نقابة المهندسين الفرعية بالبحيرة
              </p>
              <p className="text-[11px] font-semibold text-slate-500">بطاقة عضوية رقمية موثّقة</p>
            </div>
          </div>

          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold ${
              isActive
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
          >
            {isActive ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" /> اشتراك سارٍ
              </>
            ) : (
              <>
                <AlertCircle className="h-3.5 w-3.5" /> مستحق التجديد
              </>
            )}
          </span>
        </div>

        {/* Body */}
        <div className="p-5">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-lg font-extrabold text-blue-700">
              {getArabicInitials(engineer.fullName)}
            </div>
            <div className="min-w-0">
              <h2 className="truncate text-lg font-extrabold text-slate-900 sm:text-xl">
                {engineer.fullName}
              </h2>
              <p className="mt-0.5 truncate text-xs font-semibold text-slate-600">
                {engineer.division} — فرع {engineer.branch}
              </p>
            </div>
          </div>

          {/* Crisp Specification Grid */}
          <div className="mt-5 grid grid-cols-2 overflow-hidden rounded-xl border border-slate-200 sm:grid-cols-4">
            <div className="border-b border-l border-slate-200 bg-slate-50/70 p-3 sm:border-b-0">
              <p className="text-[11px] font-semibold text-slate-500">رقم القيد</p>
              <p className="tabular-nums mt-0.5 text-base font-extrabold tracking-wide text-blue-700">
                {engineer.syndicateId}
              </p>
            </div>
            <div className="border-b border-slate-200 p-3 sm:border-b-0 sm:border-l">
              <p className="text-[11px] font-semibold text-slate-500">سنة التخرج</p>
              <p className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900">
                {engineer.gradYear}
              </p>
            </div>
            <div className="border-l border-slate-200 p-3">
              <p className="text-[11px] font-semibold text-slate-500">المركز</p>
              <p className="mt-0.5 text-sm font-extrabold text-slate-900">{engineer.branch}</p>
            </div>
            <div className="p-3">
              <p className="text-[11px] font-semibold text-slate-500">صالح حتى</p>
              <p className="tabular-nums mt-0.5 text-sm font-extrabold text-slate-900">
                {engineer.subscriptionExpiry}
              </p>
            </div>
          </div>
        </div>

        {/* QR Footer */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 bg-slate-50 px-5 py-3.5">
          {hasCardCode ? (
            <>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  className="rounded-lg border border-slate-200 bg-white p-1.5 transition hover:border-blue-600"
                  title="تكبير رمز QR"
                >
                  <QRCodeSVG value={verifyUrl} size={52} level="M" />
                </button>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500">كود التحقق الرقمي</p>
                  <p dir="ltr" className="font-mono text-xs font-bold text-slate-900">
                    {engineer.cardCertCode}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  تكبير للمسح
                </button>
                <a
                  href={verifyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 transition hover:bg-blue-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  التحقق العام
                </a>
              </div>
            </>
          ) : (
            <p className="text-xs font-semibold text-slate-600">
              رمز التحقق الرقمي (QR) يصدر بعد مراجعة وتفعيل الاشتراك من إدارة النقابة.
            </p>
          )}
        </div>
      </article>

      {/* QR Zoom Modal */}
      {qrOpen && hasCardCode && (
        <div
          className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setQrOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-slate-200 bg-white p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <p className="text-sm font-extrabold text-slate-900">مسح رمز التحقق</p>
              <button
                onClick={() => setQrOpen(false)}
                className="rounded-lg border border-slate-200 p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="inline-block rounded-xl border border-slate-200 bg-white p-4">
              <QRCodeSVG value={verifyUrl} size={190} level="M" />
            </div>
            <p className="mt-3 text-sm font-extrabold text-slate-900">{engineer.fullName}</p>
            <p dir="ltr" className="font-mono text-xs font-semibold text-slate-500">
              {engineer.cardCertCode}
            </p>
          </div>
        </div>
      )}
    </>
  );
}