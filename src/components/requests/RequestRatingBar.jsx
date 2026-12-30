import { useState } from "react";

const STAR_LABELS = ["", "ضعيف", "مقبول", "جيد", "جيد جداً", "ممتاز"];

export default function RequestRatingBar({ request, existingRating, onSubmit }) {
  const [selectedStars, setSelectedStars] = useState(0);
  const [hoveredStars, setHoveredStars] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (existingRating) {
    const score = Number(existingRating.rating || 0);
    return (
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-surface px-4 py-2.5 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-on-surface-variant">تقييمك للخدمة:</span>
          <span className="inline-flex items-center gap-0.5 text-amber-500" aria-label={`${score} من 5 نجوم`}>
            {[1, 2, 3, 4, 5].map((star) => (
              <span
                key={star}
                className="material-symbols-outlined text-[18px]"
                style={{ fontVariationSettings: star <= score ? "'FILL' 1" : "'FILL' 0" }}
                aria-hidden="true"
              >
                star
              </span>
            ))}
          </span>
          <span className="tabular-nums font-bold text-on-surface">
            {score}/5 {STAR_LABELS[score] ? `• ${STAR_LABELS[score]}` : ""}
          </span>
        </div>
        {existingRating.comment && (
          <p className="w-full truncate text-ink-secondary sm:w-auto sm:max-w-xs">
            «{existingRating.comment}»
          </p>
        )}
      </div>
    );
  }

  const displayStars = hoveredStars || selectedStars;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedStars || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({ request, rating: selectedStars, comment });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-3 flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-surface px-4 py-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-label text-xs font-semibold text-on-surface">
          قيّم سرعة وجودة الخدمة
        </span>
        <div
          className="flex items-center gap-1"
          role="radiogroup"
          aria-label="تقييم جودة الخدمة من 1 إلى 5 نجوم"
          onMouseLeave={() => setHoveredStars(0)}
        >
          {[1, 2, 3, 4, 5].map((star) => {
            const active = star <= displayStars;
            return (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={selectedStars === star}
                aria-label={`${star} ${star === 1 ? "نجمة" : "نجوم"} — ${STAR_LABELS[star]}`}
                onMouseEnter={() => setHoveredStars(star)}
                onClick={() => setSelectedStars(star)}
                className={`rounded-md p-1 transition-transform hover:scale-110 ${
                  active ? "text-amber-500" : "text-outline"
                }`}
              >
                <span
                  className="material-symbols-outlined text-[22px]"
                  style={{ fontVariationSettings: active ? "'FILL' 1" : "'FILL' 0" }}
                  aria-hidden="true"
                >
                  star
                </span>
              </button>
            );
          })}
          {displayStars > 0 && (
            <span className="mr-1.5 text-xs font-semibold text-primary">
              {STAR_LABELS[displayStars]}
            </span>
          )}
        </div>
      </div>

      {selectedStars > 0 && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            maxLength={300}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="ملاحظة مختصرة لتحسين الخدمة (اختياري)..."
            aria-label="ملاحظة اختيارية حول الخدمة"
            className="flex-1 rounded-lg border border-border-subtle bg-white px-3 py-2 text-xs text-on-surface outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex min-h-[36px] shrink-0 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container disabled:opacity-60"
          >
            <span>{submitting ? "جارٍ الحفظ..." : "إرسال التقييم"}</span>
          </button>
        </div>
      )}
    </form>
  );
}
