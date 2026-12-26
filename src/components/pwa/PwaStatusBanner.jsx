import { usePwa } from "../../context/PwaContext";

export default function PwaStatusBanner() {
  const { isOnline, justReconnected, updateAvailable, applyUpdate } = usePwa();

  if (isOnline && !justReconnected && !updateAvailable) {
    return null;
  }

  return (
    <div
      className="no-print fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-3 right-3 z-40 mx-auto flex max-w-xl flex-col gap-2 lg:bottom-5"
      role="status"
      aria-live="polite"
    >
      {!isOnline && (
        <div className="flex items-center gap-3 rounded-xl border border-tertiary/40 bg-tertiary-container px-4 py-3 text-on-tertiary-container shadow-lg">
          <span className="material-symbols-outlined shrink-0 text-title-lg" aria-hidden="true">
            wifi_off
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-title text-label-lg">أنت غير متصل بالإنترنت حالياً</p>
            <p className="font-body text-label-sm opacity-90">
              يمكنك تصفح الصفحات والبيانات المحفوظة؛ إرسال الطلبات والمساعد الذكي يتطلبان اتصالاً.
            </p>
          </div>
        </div>
      )}

      {isOnline && justReconnected && (
        <div className="flex items-center gap-3 rounded-xl border border-secondary/40 bg-secondary-container px-4 py-3 text-on-secondary-container shadow-lg">
          <span className="material-symbols-outlined shrink-0 text-title-lg" aria-hidden="true">
            wifi
          </span>
          <p className="font-title text-label-lg">
            تمت استعادة الاتصال بالإنترنت — جارٍ تحديث البيانات تلقائياً.
          </p>
        </div>
      )}

      {isOnline && updateAvailable && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary px-4 py-3 text-on-primary shadow-lg">
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined shrink-0 text-title-lg" aria-hidden="true">
              system_update
            </span>
            <p className="font-title text-label-lg">
              يتوفر تحديث جديد للبوابة الرقمية لنقابة المهندسين بالبحيرة
            </p>
          </div>
          <button
            type="button"
            onClick={applyUpdate}
            className="rounded-lg bg-surface-container-lowest px-3.5 py-1.5 font-label text-label-md font-bold text-primary transition-colors hover:bg-primary-tint"
          >
            تحديث الآن
          </button>
        </div>
      )}
    </div>
  );
}
