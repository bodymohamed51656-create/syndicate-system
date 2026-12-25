const PAID_STEPS = [
  { key: "submitted", label: "تم الإرسال", icon: "send" },
  { key: "review", label: "قيد المراجعة", icon: "schedule" },
  { key: "payment", label: "السداد / الخزينة", icon: "payments" },
  { key: "issued", label: "إصدار الوثيقة", icon: "verified" },
];

const FREE_STEPS = [
  { key: "submitted", label: "تم الإرسال", icon: "send" },
  { key: "review", label: "مراجعة الإدارة", icon: "schedule" },
  { key: "issued", label: "موافقة واعتماد", icon: "verified" },
];

export default function RequestStepper({ status, isFree = false }) {
  if (status === "draft") {
    return (
      <div className="rounded-lg border border-dashed border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant">
        مسودة محفوظة — لم يتم إرسال الطلب للمراجعة بعد.
      </div>
    );
  }

  if (status === "rejected") {
    return (
      <div className="flex items-center gap-gutter-xs rounded-lg border border-error/35 bg-error-container px-gutter-md py-gutter-sm font-label text-label-md text-on-error-container">
        <span className="material-symbols-outlined shrink-0 text-title-md" aria-hidden="true">
          cancel
        </span>
        <span>تم رفض الطلب — راجع ملاحظات الإدارة بالأسفل.</span>
      </div>
    );
  }

  if (status === "needs_info") {
    return (
      <div className="flex items-center gap-gutter-xs rounded-lg border border-tertiary/35 bg-tertiary-container px-gutter-md py-gutter-sm font-label text-label-md text-on-tertiary-container">
        <span className="material-symbols-outlined shrink-0 text-title-md" aria-hidden="true">
          warning
        </span>
        <span>مطلوب استكمال بيانات أو مستندات قبل المتابعة — يمكنك تعديل الطلب وإعادة إرساله.</span>
      </div>
    );
  }

  const steps = isFree ? FREE_STEPS : PAID_STEPS;
  const activeIndex = isFree
    ? status === "pending_review"
      ? 1
      : status === "issued"
      ? 2
      : 0
    : status === "pending_review"
    ? 1
    : status === "awaiting_payment"
    ? 2
    : status === "issued"
    ? 3
    : 0;

  return (
    <div
      className={`grid gap-1.5 ${isFree ? "grid-cols-3" : "grid-cols-4"}`}
      role="list"
      aria-label="مراحل تنفيذ الطلب"
    >
      {steps.map((step, idx) => {
        const done = idx < activeIndex || status === "issued";
        const current = idx === activeIndex && status !== "issued";
        return (
          <div
            key={step.key}
            role="listitem"
            className="flex flex-col items-center gap-1.5 text-center"
          >
            <div className="flex w-full items-center">
              <div
                className={`h-0.5 flex-1 ${
                  idx === 0
                    ? "bg-transparent"
                    : idx <= activeIndex
                    ? "bg-primary"
                    : "bg-outline-variant"
                }`}
              />
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                  done
                    ? "border-secondary bg-secondary text-on-secondary"
                    : current
                    ? "border-primary bg-primary-tint text-primary"
                    : "border-outline-variant bg-surface-container-lowest text-outline"
                }`}
              >
                <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                  {step.icon}
                </span>
              </div>
              <div
                className={`h-0.5 flex-1 ${
                  idx === steps.length - 1
                    ? "bg-transparent"
                    : idx < activeIndex
                    ? "bg-primary"
                    : "bg-outline-variant"
                }`}
              />
            </div>
            <span
              className={`font-label text-[10px] leading-tight sm:text-label-sm ${
                done
                  ? "text-secondary"
                  : current
                  ? "text-primary"
                  : "text-on-surface-variant"
              }`}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
