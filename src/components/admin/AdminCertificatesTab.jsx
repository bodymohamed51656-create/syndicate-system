import { Link } from "react-router-dom";
import { getCertDisplayStatus } from "./memberHelpers";

export default function AdminCertificatesTab({
  today,
  certQuery,
  setCertQuery,
  certStatusFilter,
  setCertStatusFilter,
  filteredCertificates,
  onStartRevoke,
}) {
  return (
    <>
      {/* Certificates Filters */}
      <div className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <span
            className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-title-md text-outline"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="text"
            value={certQuery}
            onChange={(e) => setCertQuery(e.target.value)}
            placeholder="ابحث بكود الشهادة، اسم المهندس، رقم القيد، أو رقم الإيصال..."
            className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {[
            { value: "all", label: "الكل" },
            { value: "valid", label: "سارية" },
            { value: "expired", label: "منتهية" },
            { value: "revoked", label: "ملغاة" },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setCertStatusFilter(opt.value)}
              className={`rounded-md border px-gutter-sm py-1.5 font-label text-label-md transition-colors duration-state-change ${
                certStatusFilter === opt.value
                  ? "border-primary bg-primary-tint text-on-primary-tint"
                  : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {filteredCertificates.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
          لا توجد شهادات مطابقة للبحث الحالي.
        </div>
      ) : (
        <>
          {/* Mobile Certificates Cards */}
          <div className="flex flex-col gap-3 md:hidden">
            {filteredCertificates.map((cert) => {
              const st = getCertDisplayStatus(cert, today);
              return (
                <article
                  key={cert.certCode}
                  className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        to={`/verify/${encodeURIComponent(cert.certCode)}`}
                        dir="ltr"
                        className="inline-block font-mono text-sm font-bold text-primary underline underline-offset-4"
                      >
                        {cert.certCode}
                      </Link>
                      <p className="mt-0.5 truncate font-title text-sm font-bold text-on-surface">
                        {cert.engineerName || "—"}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full border px-2.5 py-0.5 font-label text-[11px] ${st.cls}`}
                    >
                      {st.label}
                    </span>
                  </div>

                  <p className="text-xs text-on-surface-variant">
                    {cert.type || cert.serviceTitle || "شهادة نقابية"} • قيد:{" "}
                    {cert.syndicateId || "—"}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-container-low/70 px-3 py-2 text-xs text-on-surface-variant">
                    <span>
                      إصدار:{" "}
                      <span dir="ltr" className="tabular-nums font-mono text-on-surface">
                        {cert.issuedAt || "—"}
                      </span>
                    </span>
                    <span>
                      انتهاء:{" "}
                      <span dir="ltr" className="tabular-nums font-mono text-on-surface">
                        {cert.expiresAt || "—"}
                      </span>
                    </span>
                  </div>

                  {cert.status !== "revoked" && (
                    <button
                      type="button"
                      onClick={() => onStartRevoke(cert)}
                      className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-error/40 bg-error-container px-3 py-2 font-label text-xs font-bold text-on-error-container"
                    >
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        block
                      </span>
                      <span>إلغاء الشهادة</span>
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          {/* Desktop Certificates Table */}
          <div className="hidden overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-right font-body text-body-md">
                <thead className="border-b border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant">
                  <tr>
                    <th className="px-gutter-md py-gutter-sm font-semibold">كود التحقق</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">المهندس / القيد</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">نوع الوثيقة</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الإصدار / الانتهاء</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الحالة</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {filteredCertificates.map((cert) => {
                    const st = getCertDisplayStatus(cert, today);
                    return (
                      <tr key={cert.certCode} className="hover:bg-surface-container-low/40">
                        <td className="px-gutter-md py-gutter-sm">
                          <Link
                            to={`/verify/${encodeURIComponent(cert.certCode)}`}
                            dir="ltr"
                            className="inline-flex items-center gap-1 font-mono text-mono-md font-bold text-primary underline underline-offset-4"
                          >
                            {cert.certCode}
                          </Link>
                          {cert.receiptNumber && (
                            <p
                              dir="ltr"
                              className="text-right font-mono text-[10px] text-on-surface-variant"
                            >
                              {cert.receiptNumber}
                            </p>
                          )}
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <p className="font-title text-body-md text-on-surface">
                            {cert.engineerName || "—"}
                          </p>
                          <p className="tabular-nums font-label text-label-sm text-on-surface-variant">
                            قيد: {cert.syndicateId || "—"}
                          </p>
                        </td>
                        <td className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface">
                          {cert.type || cert.serviceTitle || "شهادة نقابية"}
                        </td>
                        <td className="tabular-nums px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">
                          <p>إصدار: {cert.issuedAt || "—"}</p>
                          <p>انتهاء: {cert.expiresAt || "—"}</p>
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 font-label text-label-sm ${st.cls}`}
                          >
                            {st.label}
                          </span>
                          {cert.revokeReason && (
                            <p className="mt-0.5 max-w-[180px] truncate font-label text-[10px] text-on-error-container">
                              {cert.revokeReason}
                            </p>
                          )}
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          {cert.status !== "revoked" ? (
                            <button
                              type="button"
                              onClick={() => onStartRevoke(cert)}
                              className="inline-flex min-h-8 items-center gap-1 rounded-md border border-error/40 bg-error-container px-gutter-sm font-label text-label-md text-on-error-container transition-opacity hover:opacity-90"
                            >
                              <span
                                className="material-symbols-outlined text-title-md"
                                aria-hidden="true"
                              >
                                block
                              </span>
                              <span>إلغاء الشهادة</span>
                            </button>
                          ) : (
                            <span className="font-label text-label-sm text-on-surface-variant">
                              ملغاة نهائياً
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
