import { useMemo, useState } from "react";
import { OFFICIAL_SERVICE_CATEGORIES } from "../../data/seedData";
import { normalizeArabic } from "../../utils/arabicText";
import { getServiceIcon } from "../../utils/serviceVisuals";

export default function ServiceSelectStep({
  services,
  selectedServiceId,
  onSelectService,
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [userCategory, setUserCategory] = useState("");

  const categories = useMemo(() => {
    const present = new Set(services.map((srv) => srv.category).filter(Boolean));
    const ordered = OFFICIAL_SERVICE_CATEGORIES.filter((cat) => present.has(cat));
    present.forEach((cat) => {
      if (!ordered.includes(cat)) ordered.push(cat);
    });
    return ordered;
  }, [services]);

  const selectedServiceCategory = useMemo(() => {
    if (!selectedServiceId) return "";
    return services.find((srv) => srv.id === selectedServiceId)?.category || "";
  }, [services, selectedServiceId]);

  const effectiveCategory = useMemo(() => {
    if (userCategory && categories.includes(userCategory)) return userCategory;
    if (selectedServiceCategory && categories.includes(selectedServiceCategory)) {
      return selectedServiceCategory;
    }
    return categories[0] || "";
  }, [userCategory, selectedServiceCategory, categories]);

  const visibleServices = useMemo(() => {
    const q = normalizeArabic(searchQuery);
    if (q) {
      return services.filter((srv) =>
        normalizeArabic(`${srv.title || ""} ${srv.category || ""}`).includes(q)
      );
    }
    if (!effectiveCategory) return services;
    return services.filter((srv) => srv.category === effectiveCategory);
  }, [services, searchQuery, effectiveCategory]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-headline text-headline-sm text-on-surface">
            اختر الخدمة النقابية المطلوبة
          </h2>

          {services.length > 0 && (
            <div className="relative w-full sm:w-72">
              <span
                className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[18px] text-on-surface-variant"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث باسم الخدمة..."
                aria-label="ابحث باسم الخدمة"
                className="w-full rounded-lg border border-outline-variant bg-surface-container-low py-2 pl-8 pr-9 font-body text-body-md text-on-surface outline-none transition-colors focus:border-primary focus:bg-surface-container-lowest"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="مسح البحث"
                  className="absolute left-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-on-surface-variant hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    close
                  </span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Category Tabs (No counts, No 'All' tab) */}
        {categories.length > 1 && (
          <div
            className="scrollbar-none flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap"
            role="tablist"
            aria-label="أقسام الخدمات النقابية"
          >
            {categories.map((cat) => {
              const active = !searchQuery.trim() && effectiveCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSearchQuery("");
                    setUserCategory(cat);
                  }}
                  className={`shrink-0 rounded-full px-4 py-2 font-label text-label-md transition-colors duration-state-change ${
                    active
                      ? "bg-primary text-on-primary shadow-sm"
                      : "border border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:border-primary hover:text-on-surface"
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {services.length === 0 ? (
        <p className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-lg text-center font-label text-label-lg text-on-surface-variant">
          لا توجد خدمات متاحة حالياً.
        </p>
      ) : visibleServices.length === 0 ? (
        <div className="flex flex-col items-center gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-low p-gutter-lg text-center">
          <p className="font-title text-title-md text-on-surface">
            لا توجد خدمة مطابقة لكلمة «{searchQuery}»
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-md text-primary hover:border-primary"
          >
            مسح البحث
          </button>
        </div>
      ) : (
        <div className="grid gap-gutter-md sm:grid-cols-2">
          {visibleServices.map((srv) => {
            const active = selectedServiceId === srv.id;
            const feeNum = Number(srv.fee || 0);
            const docsCount = srv.requiredDocs?.length || 0;

            return (
              <button
                key={srv.id}
                type="button"
                onClick={() => {
                  onSelectService(srv.id);
                  if (srv.category) setUserCategory(srv.category);
                }}
                className={`flex flex-col justify-between gap-gutter-md rounded-xl border p-gutter-lg text-right transition-colors duration-state-change ${
                  active
                    ? "border-primary bg-primary-tint/45 ring-1 ring-primary/30"
                    : "border-outline-variant bg-surface-container-lowest hover:border-primary"
                }`}
              >
                <div className="flex items-center gap-gutter-md">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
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
                  <div className="min-w-0 flex-1">
                    <h3 className="font-title text-title-md leading-snug text-on-surface">
                      {srv.title}
                    </h3>
                  </div>
                  {active && (
                    <span
                      className="material-symbols-outlined shrink-0 text-title-lg text-primary"
                      aria-hidden="true"
                    >
                      check_circle
                    </span>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-outline-variant/70 pt-gutter-sm font-label text-label-md">
                  <span
                    className={`tabular-nums font-bold ${
                      feeNum > 0 ? "text-on-surface" : "text-secondary"
                    }`}
                  >
                    {feeNum > 0 ? `${feeNum} جنيه` : "مجانية"}
                  </span>
                  {docsCount > 0 && (
                    <span className="tabular-nums text-on-surface-variant">
                      {docsCount} مستند مطلوب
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
