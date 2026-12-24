import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { subscribeOpportunities } from "../services/opportunitiesService";
import { todayCairoIso } from "../utils/date";

const todayIso = todayCairoIso;

function getSafeHref(method = "") {
  const trimmed = method.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return `mailto:${trimmed}`;
  return null;
}

export default function OpportunitiesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [specFilter, setSpecFilter] = useState("all");

  useEffect(() => {
    const unsub = subscribeOpportunities(
      (list) => {
        const publicList = list.filter(
          (item) => !item.status || ["published", "active", "open"].includes(item.status)
        );
        setItems(publicList);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const specializations = useMemo(() => {
    const set = new Set(
      items
        .map((item) => item.specialization || item.track || item.division)
        .filter(Boolean)
    );
    return ["all", ...Array.from(set)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      const itemType = item.type === "training" ? "training" : "job";
      const spec = item.specialization || item.track || item.division || "";
      const typeOk = typeFilter === "all" || itemType === typeFilter;
      const specOk = specFilter === "all" || spec === specFilter;
      const textOk =
        !q ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.organization || item.company || "").toLowerCase().includes(q) ||
        spec.toLowerCase().includes(q) ||
        (item.requirements || "").toLowerCase().includes(q);
      return typeOk && specOk && textOk;
    });
  }, [items, queryText, typeFilter, specFilter]);

  const today = todayIso();

  return (
    <AppShell
      title="الوظائف والتدريب"
      subtitle="فرص العمل والدورات الهندسية المعتمدة للمهندسين"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        <FeedbackBanner
          type="info"
          message="سياسة التحقق والاعتماد: تتم مراجعة الإعلانات واعتمادها قبل النشر وفق سياسة نقابة المهندسين بالبحيرة، ويُرجى مراجعة تفاصيل التعاقد أو التدريب مباشرةً مع جهة العمل قبل التقديم."
        />

        {/* Filters */}
        <div className="grid gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm md:grid-cols-12">
          <div className="relative md:col-span-6">
            <span
              className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-title-md text-outline"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث بالمسمى الوظيفي، جهة العمل، أو المهارات..."
              className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex gap-1.5 md:col-span-3">
            {[
              { value: "all", label: "الكل" },
              { value: "job", label: "وظائف" },
              { value: "training", label: "تدريب" },
            ].map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTypeFilter(t.value)}
                className={`flex-1 rounded-md border px-2 py-2 font-label text-label-md transition-colors duration-state-change ${
                  typeFilter === t.value
                    ? "border-primary bg-primary-tint text-on-primary-tint"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="تصفية حسب التخصص"
              value={specFilter}
              onChange={(e) => setSpecFilter(e.target.value)}
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md text-on-surface outline-none focus:border-primary"
            >
              {specializations.map((s) => (
                <option key={s} value={s}>
                  {s === "all" ? "جميع التخصصات" : s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Cards */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest py-20 text-on-surface-variant shadow-sm">
            <span
              className="material-symbols-outlined animate-spin text-headline-md text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <p className="font-label text-label-md">جارٍ تحميل الفرص...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
            <span className="material-symbols-outlined text-headline-lg text-outline" aria-hidden="true">
              work
            </span>
            <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
              لا توجد فرص مطابقة حالياً
            </p>
            <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">
              يتم تحديث الوظائف وفرص التدريب بعد اعتمادها من لوحة الإدارة.
            </p>
          </div>
        ) : (
          <div className="grid gap-gutter-md md:grid-cols-2">
            {filtered.map((item) => {
              const isTraining = item.type === "training";
              const org = item.organization || item.company || "جهة متعاونة";
              const spec = item.specialization || item.track || item.division || "تخصص هندسي";
              const deadline = item.deadline || "";
              const isExpired = Boolean(deadline && deadline < today);
              const applyMethod = item.applyMethod || item.applyUrl || "راجع مقر النقابة للاستفسار";
              const safeHref = getSafeHref(applyMethod);

              return (
                <article
                  key={item.id}
                  className={`flex h-full flex-col justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm transition-colors duration-state-change hover:border-primary ${
                    isExpired ? "opacity-75" : ""
                  }`}
                >
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                          isTraining
                            ? "border-secondary/30 bg-secondary-container/70 text-on-secondary-container"
                            : "border-primary/25 bg-primary-tint text-on-primary-tint"
                        }`}
                      >
                        <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                          {isTraining ? "school" : "work"}
                        </span>
                        <span>{isTraining ? "فرصة تدريب" : "وظيفة"}</span>
                      </span>

                      {isExpired ? (
                        <span className="rounded-full border border-error/35 bg-error-container px-2.5 py-0.5 font-label text-label-sm text-on-error-container">
                          انتهى موعد التقديم
                        </span>
                      ) : (
                        deadline && (
                          <span className="tabular-nums inline-flex items-center gap-1 font-label text-label-sm text-on-surface-variant">
                            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                              calendar_today
                            </span>
                            <span>حتى {deadline}</span>
                          </span>
                        )
                      )}
                    </div>

                    <h2 className="font-headline text-title-lg text-on-surface">{item.title}</h2>
                    <div className="flex flex-wrap gap-x-gutter-md gap-y-1 font-label text-label-md text-on-surface-variant">
                      <span className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-body-lg text-outline" aria-hidden="true">
                          apartment
                        </span>
                        <span>{org}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-primary">{spec}</span>
                      {item.location && (
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-body-lg text-outline" aria-hidden="true">
                            location_on
                          </span>
                          <span>{item.location}</span>
                        </span>
                      )}
                    </div>

                    {item.requirements && (
                      <div className="rounded-lg border border-outline-variant/60 bg-surface-container-low p-gutter-md font-body text-body-md leading-relaxed text-on-surface-variant">
                        <p className="mb-1 font-title text-label-lg text-on-surface">
                          الشروط والمتطلبات:
                        </p>
                        <p className="whitespace-pre-line">{item.requirements}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant/60 pt-gutter-sm">
                    <div className="min-w-0 font-label text-label-sm text-on-surface-variant">
                      <span className="font-bold text-on-surface">طريقة التقديم: </span>
                      {safeHref ? (
                        <span dir="ltr" className="break-all font-mono text-on-surface">
                          {applyMethod}
                        </span>
                      ) : (
                        <span>{applyMethod}</span>
                      )}
                    </div>

                    {safeHref && !isExpired && (
                      <a
                        href={safeHref}
                        target={safeHref.startsWith("http") ? "_blank" : undefined}
                        rel={safeHref.startsWith("http") ? "noreferrer" : undefined}
                        className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md bg-primary px-gutter-md font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-primary-container"
                      >
                        <span>تقديم الآن</span>
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          open_in_new
                        </span>
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
