import { Link } from "react-router-dom";
import { formatDateShort } from "../../utils/date";
import { TableRowsSkeleton } from "../ui/SkeletonLoaders";

export default function AdminReviewQueueSection({
  adminRoleLabel,
  isRequestsLoading,
  reviewQueue,
  statusMeta,
}) {
  return (
    <section
      id="approvals"
      className="flex flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest"
    >
      <div className="flex flex-col justify-between gap-gutter-md border-b border-outline-variant p-gutter-lg sm:flex-row sm:items-center">
        <div className="flex flex-col gap-gutter-xs">
          <h2 className="font-headline text-headline-sm text-on-surface">
            دورة مراجعة الطلبات النشطة
          </h2>
          <p className="font-body text-body-md text-on-surface-variant">
            أحدث الطلبات الواردة من المهندسين بانتظار المراجعة أو استكمال البيانات أو السداد.
          </p>
        </div>
        <div className="no-print flex flex-wrap items-center gap-gutter-sm">
          <span className="rounded-full bg-surface-container px-gutter-md py-gutter-xs font-label text-label-md text-on-surface-variant">
            صلاحية: {adminRoleLabel}
          </span>
          <Link
            to="/admin/requests"
            className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-primary hover:underline"
          >
            <span>عرض الكل</span>
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
          </Link>
        </div>
      </div>

      {/* Mobile Cards for Review Queue */}
      <div className="divide-y divide-outline-variant md:hidden">
        {isRequestsLoading ? (
          <div className="flex flex-col gap-3 p-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton-shimmer h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : reviewQueue.length === 0 ? (
          <p className="p-6 text-center font-body text-body-md text-on-surface-variant">
            لا توجد طلبات نشطة بانتظار المراجعة حالياً.
          </p>
        ) : (
          reviewQueue.map((req) => {
            const meta = statusMeta[req.status] || statusMeta.pending_review;
            const refCode = req.referenceCode || req.id.slice(-6).toUpperCase();
            return (
              <div key={req.id} className="flex flex-col gap-2.5 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-title text-sm font-bold text-on-surface">
                      {req.serviceTitle || "خدمة نقابية"}
                    </p>
                    <p className="mt-0.5 text-xs text-on-surface-variant">
                      {req.engineerName || "—"} • {req.division || "—"}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 font-label text-[11px] ${meta.cls}`}
                  >
                    {meta.label}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-2 text-xs text-on-surface-variant">
                    <span
                      dir="ltr"
                      className="tabular-nums font-mono font-semibold text-on-surface"
                    >
                      {refCode}
                    </span>
                    <span>•</span>
                    <span dir="ltr" className="tabular-nums font-mono">
                      {formatDateShort(req.updatedAt || req.createdAt)}
                    </span>
                  </div>
                  <Link
                    to={
                      req.status === "awaiting_payment" ? "/admin/treasury" : "/admin/requests"
                    }
                    className="no-print inline-flex min-h-[36px] items-center rounded-lg bg-primary px-3.5 py-1 font-label text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container"
                  >
                    {req.status === "awaiting_payment" ? "الخزينة" : "مراجعة"}
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Review Queue Table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-right">
          <thead>
            <tr className="border-b border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant">
              <th className="px-gutter-lg py-gutter-md font-semibold">الطلب / الخدمة</th>
              <th className="px-gutter-md py-gutter-md font-semibold">المهندس</th>
              <th className="px-gutter-md py-gutter-md font-semibold">الشعبة</th>
              <th className="px-gutter-md py-gutter-md font-semibold">التاريخ</th>
              <th className="px-gutter-md py-gutter-md font-semibold">الحالة</th>
              <th className="no-print px-gutter-lg py-gutter-md font-semibold">الإجراء</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-outline-variant font-body text-body-md">
            {isRequestsLoading ? (
              <TableRowsSkeleton rows={4} cols={6} />
            ) : reviewQueue.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-gutter-lg py-gutter-xl text-center">
                  <p className="font-body text-body-md text-on-surface-variant">
                    لا توجد طلبات نشطة بانتظار المراجعة حالياً.
                  </p>
                </td>
              </tr>
            ) : (
              reviewQueue.map((req) => {
                const meta = statusMeta[req.status] || statusMeta.pending_review;
                const refCode = req.referenceCode || req.id.slice(-6).toUpperCase();
                return (
                  <tr key={req.id}>
                    <td className="px-gutter-lg py-gutter-md">
                      <div className="flex flex-col gap-gutter-xs">
                        <span className="font-semibold text-on-surface">
                          {req.serviceTitle || "خدمة نقابية"}
                        </span>
                        <span
                          dir="ltr"
                          className="tabular-nums w-fit font-mono text-mono-md text-on-surface-variant"
                        >
                          {refCode}
                        </span>
                      </div>
                    </td>
                    <td className="px-gutter-md py-gutter-md text-on-surface-variant">
                      {req.engineerName || "—"}
                    </td>
                    <td className="px-gutter-md py-gutter-md text-on-surface-variant">
                      {req.division || "—"}
                    </td>
                    <td
                      dir="ltr"
                      className="tabular-nums px-gutter-md py-gutter-md text-right font-mono text-mono-md text-on-surface-variant"
                    >
                      {formatDateShort(req.updatedAt || req.createdAt)}
                    </td>
                    <td className="px-gutter-md py-gutter-md">
                      <span
                        className={`whitespace-nowrap rounded-full px-gutter-sm py-gutter-xs font-label text-label-md ${meta.cls}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="no-print px-gutter-lg py-gutter-md">
                      <Link
                        to={
                          req.status === "awaiting_payment" ? "/admin/treasury" : "/admin/requests"
                        }
                        className="inline-flex whitespace-nowrap rounded bg-primary px-gutter-md py-gutter-xs font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-primary-container"
                      >
                        {req.status === "awaiting_payment" ? "الخزينة" : "مراجعة"}
                      </Link>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
