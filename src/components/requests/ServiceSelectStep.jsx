import { getServiceIcon } from "../../utils/serviceVisuals";

export default function ServiceSelectStep({
  services,
  selectedServiceId,
  onSelectService,
}) {
  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-xs">
        <h2 className="font-headline text-headline-sm text-on-surface">
          اختر الخدمة النقابية المطلوبة
        </h2>
        <p className="font-body text-body-md text-on-surface-variant">
          يتم جلب الرسوم والمستندات المطلوبة مباشرة من دليل خدمات النقابة.
        </p>
      </div>

      {services.length === 0 ? (
        <p className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-lg text-center font-label text-label-lg text-on-surface-variant">
          لا توجد خدمات مضافة حالياً. اطلب من مسؤول النقابة تشغيل «تهيئة البيانات التجريبية».
        </p>
      ) : (
        <div className="grid gap-gutter-md sm:grid-cols-2">
          {services.map((srv) => {
            const active = selectedServiceId === srv.id;
            return (
              <button
                key={srv.id}
                type="button"
                onClick={() => onSelectService(srv.id)}
                className={`flex flex-col justify-between gap-gutter-md rounded-md border p-gutter-lg text-right transition-colors duration-state-change ${
                  active
                    ? "border-primary bg-primary-tint/40"
                    : "border-outline-variant bg-surface-container-lowest hover:border-primary"
                }`}
              >
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded ${
                        active
                          ? "bg-primary text-on-primary"
                          : "bg-primary-tint text-on-primary-tint"
                      }`}
                    >
                      <span
                        className="material-symbols-outlined text-title-lg"
                        aria-hidden="true"
                      >
                        {getServiceIcon(srv)}
                      </span>
                    </div>
                    <span className="rounded-full bg-surface-container px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface-variant">
                      {srv.category || "خدمة"}
                    </span>
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <h3 className="font-title text-title-md text-on-surface">{srv.title}</h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {srv.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-outline-variant pt-gutter-sm font-label text-label-md">
                  <span
                    className={`tabular-nums ${
                      Number(srv.fee || 0) > 0 ? "text-on-surface" : "text-secondary"
                    }`}
                  >
                    {Number(srv.fee || 0) > 0 ? `${srv.fee} جنيه` : "مجانية"}
                  </span>
                  {srv.requiredDocs?.length > 0 && (
                    <span className="tabular-nums text-on-surface-variant">
                      {srv.requiredDocs.length} مستند مطلوب
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
