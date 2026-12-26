import {
  AlertTriangle,
  BadgeCheck,
  Check,
  ClipboardCheck,
  FileCheck2,
  FileEdit,
  Landmark,
  XCircle,
} from "lucide-react";

const PAID_STEPS = [
  { key: "submitted", label: "تم الإرسال", Icon: FileCheck2 },
  { key: "review", label: "مراجعة الإدارة", Icon: ClipboardCheck },
  { key: "payment", label: "السداد والخزينة", Icon: Landmark },
  { key: "issued", label: "إصدار الوثيقة", Icon: BadgeCheck },
];

const FREE_STEPS = [
  { key: "submitted", label: "تم الإرسال", Icon: FileCheck2 },
  { key: "review", label: "مراجعة الإدارة", Icon: ClipboardCheck },
  { key: "issued", label: "موافقة واعتماد", Icon: BadgeCheck },
];

export default function RequestStepper({ status, isFree = false }) {
  if (status === "draft") {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-[#C4C5D7] bg-[#FAF8FF] px-4 py-3 text-sm font-medium text-[#3B3E4D]">
        <FileEdit className="h-4 w-4 shrink-0 text-[#0037B0]" aria-hidden="true" />
        <span>مسودة محفوظة — يمكنك استكمال البيانات والمرفقات وإرسال الطلب في أي وقت.</span>
      </div>
    );
  }

  if (status === "rejected") {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-error/30 bg-error-container/75 px-4 py-3 text-sm font-medium text-on-error-container">
        <XCircle className="h-4 w-4 shrink-0 text-error" aria-hidden="true" />
        <span>تم رفض الطلب — يُرجى مراجعة ملاحظة الإدارة بالأسفل.</span>
      </div>
    );
  }

  if (status === "needs_info") {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-tertiary/30 bg-tertiary-container/80 px-4 py-3 text-sm font-medium text-on-tertiary-container">
        <AlertTriangle className="h-4 w-4 shrink-0 text-tertiary" aria-hidden="true" />
        <span>مطلوب استكمال بيانات أو مستندات قبل المتابعة — يمكنك تعديل الطلب وإعادة إرساله.</span>
      </div>
    );
  }

  const steps = isFree ? FREE_STEPS : PAID_STEPS;
  const isCompletedAll = status === "issued";
  const activeIndex = isFree
    ? status === "pending_review"
      ? 1
      : isCompletedAll
      ? 2
      : 0
    : status === "pending_review"
    ? 1
    : status === "awaiting_payment"
    ? 2
    : isCompletedAll
    ? 3
    : 0;

  const progressPercent = isCompletedAll
    ? 100
    : Math.round((activeIndex / (steps.length - 1)) * 100);

  const railInsetClass = isFree ? "left-[16.6667%] right-[16.6667%]" : "left-[12.5%] right-[12.5%]";

  return (
    <div
      className="rounded-xl border border-[#E4E5F4] bg-[#FAF8FF] px-2 py-3.5 sm:px-6 sm:py-5"
      role="list"
      aria-label="مراحل تنفيذ الطلب"
    >
      <div className="relative">
        {/* Continuous Background & Active Progress Rail (zero gaps) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-[15px] h-[3px] overflow-hidden rounded-full bg-[#DCDDF0] sm:top-[17px] ${railInsetClass}`}
        >
          <div
            className={`absolute inset-y-0 right-0 rounded-full transition-all duration-300 ${
              isCompletedAll ? "bg-[#006C4A]" : "bg-[#0037B0]"
            }`}
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Step Nodes */}
        <div className={`relative z-10 grid ${isFree ? "grid-cols-3" : "grid-cols-4"}`}>
          {steps.map((step, idx) => {
            const isLast = idx === steps.length - 1;
            const done = idx < activeIndex || isCompletedAll;
            const current = idx === activeIndex && !isCompletedAll;
            const StepIcon = step.Icon;

            const nodeClasses = done
              ? isCompletedAll
                ? "border-[#006C4A] bg-[#006C4A] text-white"
                : "border-[#0037B0] bg-[#0037B0] text-white"
              : current
              ? "border-2 border-[#0037B0] bg-[#EFEFFF] text-[#0037B0] shadow-[0_0_0_4px_rgba(0,55,176,0.1)]"
              : "border-[#C4C5D7] bg-white text-[#76788C]";

            const labelClasses = done
              ? isCompletedAll
                ? "font-semibold text-[#004D35]"
                : "font-semibold text-[#002682]"
              : current
              ? "font-bold text-[#0037B0]"
              : "font-medium text-[#5A5D70]";

            return (
              <div
                key={step.key}
                role="listitem"
                aria-current={current ? "step" : undefined}
                className="flex flex-col items-center gap-1.5 px-0.5 text-center sm:gap-2"
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border ring-[3px] ring-[#FAF8FF] transition-colors sm:h-9 sm:w-9 sm:ring-4 ${nodeClasses}`}
                >
                  {done && !(isCompletedAll && isLast) ? (
                    <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2.5} aria-hidden="true" />
                  ) : (
                    <StepIcon className="h-4 w-4 sm:h-[18px] sm:w-[18px]" strokeWidth={1.9} aria-hidden="true" />
                  )}
                </div>

                <span
                  className={`max-w-[84px] font-['IBM_Plex_Sans_Arabic',sans-serif] text-[10.5px] leading-tight sm:max-w-[110px] sm:text-[13px] sm:leading-snug ${labelClasses}`}
                >
                  {step.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
