import { AlertCircle, CheckCircle2, Clock, CreditCard, FileText, XCircle } from "lucide-react";

const STEPS = [
  { key: "submitted", label: "تم الإرسال", icon: FileText },
  { key: "review", label: "قيد المراجعة", icon: Clock },
  { key: "payment", label: "السداد / الخزينة", icon: CreditCard },
  { key: "issued", label: "إصدار الوثيقة", icon: CheckCircle2 },
];

export default function RequestStepper({ status }) {
  if (status === "draft") {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-[11px] font-bold text-slate-600">
        مسودة محفوظة — لم يتم إرسال الطلب للمراجعة بعد.
      </div>
    );
  }

  if (status === "rejected") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-bold text-rose-800">
        <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>تم رفض الطلب — راجع ملاحظات الإدارة بالأسفل.</span>
      </div>
    );
  }

  if (status === "needs_info") {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-900">
        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>مطلوب استكمال بيانات أو مستندات قبل المتابعة — يمكنك تعديل الطلب وإعادة إرساله.</span>
      </div>
    );
  }

  const activeIndex =
    status === "pending_review"
      ? 1
      : status === "awaiting_payment"
      ? 2
      : status === "issued"
      ? 3
      : 0;

  return (
    <div className="grid grid-cols-4 gap-1.5" role="list" aria-label="مراحل تنفيذ الطلب">
      {STEPS.map((step, idx) => {
        const Icon = step.icon;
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
                  idx === 0 ? "bg-transparent" : idx <= activeIndex ? "bg-blue-600" : "bg-slate-200"
                }`}
              />
              <div
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs transition ${
                  done
                    ? "border-emerald-600 bg-emerald-600 text-white"
                    : current
                    ? "border-blue-700 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-400"
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              </div>
              <div
                className={`h-0.5 flex-1 ${
                  idx === STEPS.length - 1
                    ? "bg-transparent"
                    : idx < activeIndex
                    ? "bg-blue-600"
                    : "bg-slate-200"
                }`}
              />
            </div>
            <span
              className={`text-[10px] font-bold leading-tight sm:text-[11px] ${
                done ? "text-emerald-700" : current ? "text-blue-700" : "text-slate-500"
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