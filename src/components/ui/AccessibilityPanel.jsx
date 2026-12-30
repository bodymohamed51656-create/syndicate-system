import { useAccessibility } from "../../context/AccessibilityContext";

const FONT_SCALE_OPTIONS = [
  { value: "normal", label: "عادي" },
  { value: "large", label: "كبير" },
  { value: "xlarge", label: "كبير جداً" },
];

export default function AccessibilityPanel() {
  const { prefs, isCustomized, setFontScale, setHighContrast, setReducedMotion, resetPrefs } =
    useAccessibility();

  return (
    <section
      aria-label="إعدادات إمكانية الوصول والعرض"
      className="no-print rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
            accessibility_new
          </span>
          <h3 className="font-headline text-title-lg text-on-surface">
            إمكانية الوصول والعرض
          </h3>
        </div>
        {isCustomized && (
          <button
            type="button"
            onClick={resetPrefs}
            className="rounded-md px-2 py-1 font-label text-label-sm font-semibold text-primary hover:bg-primary-tint"
          >
            إعادة الافتراضي
          </button>
        )}
      </div>

      <p className="mt-1 font-label text-label-md text-on-surface-variant">
        تخصيص حجم الخط والتباين والحركة لتسهيل القراءة والاستخدام
      </p>

      <div className="mt-gutter-md flex flex-col gap-3.5">
        {/* Font Size Segmented Control */}
        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-md font-semibold text-on-surface">
            حجم الخط
          </span>
          <div
            className="grid grid-cols-3 gap-1.5 rounded-lg border border-outline-variant bg-surface p-1"
            role="group"
            aria-label="اختيار حجم الخط"
          >
            {FONT_SCALE_OPTIONS.map((opt) => {
              const active = prefs.fontScale === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFontScale(opt.value)}
                  className={`min-h-[36px] rounded-md px-2 py-1.5 font-label text-label-md transition-colors ${
                    active
                      ? "bg-primary font-bold text-on-primary shadow-sm"
                      : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* High Contrast Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={prefs.highContrast}
          onClick={() => setHighContrast(!prefs.highContrast)}
          className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-outline-variant bg-surface px-3.5 py-2.5 text-right transition-colors hover:border-primary"
        >
          <span className="flex items-center gap-2">
            <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
              contrast
            </span>
            <span className="font-label text-label-lg text-on-surface">وضع التباين العالي</span>
          </span>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              prefs.highContrast ? "bg-primary" : "bg-outline-variant"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                prefs.highContrast ? "-translate-x-6" : "-translate-x-1"
              }`}
            />
          </span>
        </button>

        {/* Reduced Motion Switch */}
        <button
          type="button"
          role="switch"
          aria-checked={prefs.reducedMotion}
          onClick={() => setReducedMotion(!prefs.reducedMotion)}
          className="flex min-h-[44px] w-full items-center justify-between gap-3 rounded-lg border border-outline-variant bg-surface px-3.5 py-2.5 text-right transition-colors hover:border-primary"
        >
          <span className="flex items-center gap-2">
            <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
              motion_photos_off
            </span>
            <span className="font-label text-label-lg text-on-surface">تقليل الحركة والانتقالات</span>
          </span>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
              prefs.reducedMotion ? "bg-primary" : "bg-outline-variant"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 rounded-full bg-white shadow transition-transform ${
                prefs.reducedMotion ? "-translate-x-6" : "-translate-x-1"
              }`}
            />
          </span>
        </button>
      </div>
    </section>
  );
}
