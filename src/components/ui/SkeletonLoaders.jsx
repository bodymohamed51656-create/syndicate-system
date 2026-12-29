export function CardsSkeletonGrid({ count = 6, columns = 3 }) {
  const gridCls =
    columns === 2
      ? "grid gap-4 md:grid-cols-2"
      : "grid gap-4 md:grid-cols-2 xl:grid-cols-3";

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="جارٍ تحميل المحتوى..."
      className={gridCls}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-surface-container-lowest p-5 sm:p-6"
        >
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="skeleton-shimmer h-6 w-24 rounded-full" />
              <div className="skeleton-shimmer h-5 w-20 rounded-md" />
            </div>
            <div className="skeleton-shimmer h-6 w-4/5 rounded-lg" />
            <div className="flex flex-col gap-2">
              <div className="skeleton-shimmer h-4 w-full rounded-md" />
              <div className="skeleton-shimmer h-4 w-5/6 rounded-md" />
            </div>
          </div>
          <div className="flex items-center justify-between border-t border-primary-tint pt-3.5">
            <div className="skeleton-shimmer h-4 w-24 rounded-md" />
            <div className="skeleton-shimmer h-8 w-24 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function RequestCardsSkeleton({ count = 3 }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="جارٍ تحميل طلباتك..."
      className="flex flex-col gap-5"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-border-subtle bg-surface-container-lowest p-5 sm:p-6"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3.5">
              <div className="skeleton-shimmer h-11 w-11 shrink-0 rounded-xl" />
              <div className="flex flex-col gap-2">
                <div className="skeleton-shimmer h-5 w-48 rounded-lg" />
                <div className="skeleton-shimmer h-4 w-64 max-w-full rounded-md" />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="skeleton-shimmer h-6 w-28 rounded-lg" />
              <div className="skeleton-shimmer h-6 w-24 rounded-full" />
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between gap-3 px-4 py-3">
            {[0, 1, 2, 3].map((step) => (
              <div key={step} className="flex flex-1 flex-col items-center gap-2">
                <div className="skeleton-shimmer h-9 w-9 rounded-full" />
                <div className="skeleton-shimmer h-3 w-16 rounded" />
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-primary-tint pt-3.5">
            <div className="skeleton-shimmer h-8 w-36 rounded-lg" />
            <div className="skeleton-shimmer h-6 w-28 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function TableRowsSkeleton({ rows = 4, cols = 6 }) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rIdx) => (
        <tr key={rIdx} aria-hidden="true">
          {Array.from({ length: cols }).map((__, cIdx) => (
            <td key={cIdx} className="px-gutter-md py-gutter-md">
              <div
                className={`skeleton-shimmer h-4 rounded-md ${
                  cIdx === 0 ? "w-40" : cIdx === cols - 1 ? "w-16" : "w-24"
                }`}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
