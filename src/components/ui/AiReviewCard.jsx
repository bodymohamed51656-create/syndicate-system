const RISK_META = {
  low: {
    label: "خطر تكرار منخفض",
    cls: "border-secondary/30 bg-secondary-container/60 text-on-secondary-container",
    icon: "verified",
  },
  medium: {
    label: "احتمال تشابه متوسط",
    cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
    icon: "warning",
  },
  high: {
    label: "احتمال تكرار مرتفع",
    cls: "border-error/40 bg-error-container text-on-error-container",
    icon: "error",
  },
};

export default function AiReviewCard({ review, onDismiss }) {
  if (!review) return null;
  const risk = RISK_META[review.duplicateRisk] || RISK_META.low;

  return (
    <div className={`rounded-lg border p-gutter-md font-body text-body-md ${risk.cls}`}>
      <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
        <span className="inline-flex items-center gap-1.5 font-title text-label-lg">
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            {risk.icon}
          </span>
          <span>
            {risk.label} • وضوح الصياغة:{" "}
            <strong className="tabular-nums">{review.clarityScore}/10</strong>
          </span>
        </span>
        <div className="flex items-center gap-1.5">
          <span className="rounded-full bg-surface-container-lowest/80 px-2 py-0.5 font-label text-[10px] text-on-surface">
            مراجعة مساعدة — الاعتماد بشري
          </span>
          {onDismiss && (
            <button
              type="button"
              onClick={onDismiss}
              aria-label="إخفاء تقرير المراجعة"
              className="rounded p-0.5 hover:bg-on-surface/10"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          )}
        </div>
      </div>

      {review.summary && <p className="mt-1.5 leading-relaxed">{review.summary}</p>}

      {Array.isArray(review.similarTitles) && review.similarTitles.length > 0 && (
        <div className="mt-2">
          <p className="font-label text-label-sm font-bold">عناوين مشابهة رُصدت:</p>
          <ul className="mt-0.5 list-inside list-disc text-label-md">
            {review.similarTitles.map((t, idx) => (
              <li key={idx}>{t}</li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(review.issues) && review.issues.length > 0 && (
        <div className="mt-2">
          <p className="font-label text-label-sm font-bold">ملاحظات رُصدت:</p>
          <ul className="mt-0.5 list-inside list-disc text-label-md">
            {review.issues.map((issue, idx) => (
              <li key={idx}>{issue}</li>
            ))}
          </ul>
        </div>
      )}

      {Array.isArray(review.suggestions) && review.suggestions.length > 0 && (
        <div className="mt-2">
          <p className="font-label text-label-sm font-bold">اقتراحات تحسين:</p>
          <ul className="mt-0.5 list-inside list-disc text-label-md">
            {review.suggestions.map((s, idx) => (
              <li key={idx}>{s}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
