const PAID_STEPS = [
  { key: "submitted", label: "تم الإرسال", icon: "task" },
  { key: "review", label: "مراجعة الإدارة", icon: "fact_check" },
  { key: "payment", label: "السداد والخزينة", icon: "account_balance" },
  { key: "issued", label: "إصدار الوثيقة", icon: "verified" },
];

const FREE_STEPS = [
  { key: "submitted", label: "تم الإرسال", icon: "task" },
  { key: "review", label: "مراجعة الإدارة", icon: "fact_check" },
  { key: "issued", label: "موافقة واعتماد", icon: "verified" },
];

export default function RequestStepper({ status, isFree = false }) {
  if (status === "draft") {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-outline-variant bg-surface px-4 py-3 text-sm font-medium text-ink-secondary">
        <span className="material-symbols-outlined shrink-0 text-[18px] text-primary" aria-hidden="true">
          edit_document
        </span>
        <span>مسودة محفوظة — يمكنك استكمال البيانات والمرفقات وإرسال الطلب في أي وقت.</span>
      </div>
    );
  }

  if (status === "rejected") {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-error/30 bg-error-container/75 px-4 py-3 text-sm font-medium text-on-error-container">
        <span className="material-symbols-outlined shrink-0 text-[18px] text-error" aria-hidden="true">
          cancel
        </span>
        <span>تم رفض الطلب — يُرجى مراجعة ملاحظة الإدارة بالأسفل.</span>
      </div>
    );
  }

  if (status === "needs_info") {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-tertiary/30 bg-tertiary-container/80 px-4 py-3 text-sm font-medium text-on-tertiary-container">
        <span className="material-symbols-outlined shrink-0 text-[18px] text-tertiary" aria-hidden="true">
          warning
        </span>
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
      className="rounded-xl border border-border-subtle bg-surface px-2 py-3.5 sm:px-6 sm:py-5"
      role="list"
      aria-label="مراحل تنفيذ الطلب"
    >
      <div className="relative">
        {/* Continuous Background & Active Progress Rail (zero gaps) */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute top-[15px] h-[3px] overflow-hidden rounded-full bg-border-subtle sm:top-[17px] ${railInsetClass}`}
        >
          <div
            className={`absolute inset-y-0 right-0 rounded-full transition-all duration-300 ${
              isCompletedAll ? "bg-secondary" : "bg-primary"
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

            const nodeClasses = done
              ? isCompletedAll
                ? "border-secondary bg-secondary text-on-secondary"
                : "border-primary bg-primary text-on-primary"
              : current
              ? "border-2 border-primary bg-primary-tint text-primary shadow-[0_0_0_4px_rgba(var(--theme-primary-rgb),0.1)]"
              : "border-outline-variant bg-surface-container-lowest text-outline";

            const labelClasses = done
              ? isCompletedAll
                ? "font-semibold text-success-ink"
                : "font-semibold text-on-primary-tint"
              : current
              ? "font-bold text-primary"
              : "font-medium text-ink-muted";

            return (
              <div
                key={step.key}
                role="listitem"
                aria-current={current ? "step" : undefined}
                className="flex flex-col items-center gap-1.5 px-0.5 text-center sm:gap-2"
              >
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full border ring-[3px] ring-surface transition-colors sm:h-9 sm:w-9 sm:ring-4 ${nodeClasses}`}
                >
                  <span className="material-symbols-outlined text-[17px] sm:text-[18px]" aria-hidden="true">
                    {done && !(isCompletedAll && isLast) ? "check" : step.icon}
                  </span>
                </div>

                <span
                  className={`max-w-[84px] font-body text-[10.5px] leading-tight sm:max-w-[110px] sm:text-[13px] sm:leading-snug ${labelClasses}`}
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
