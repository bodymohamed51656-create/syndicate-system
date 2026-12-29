import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { CardsSkeletonGrid } from "../components/ui/SkeletonLoaders";
import { subscribePublishedOpportunities } from "../services/opportunitiesService";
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
    const unsub = subscribePublishedOpportunities(
      (list) => {
        setItems(list);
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
      <div className="flex flex-col gap-5 font-body text-on-surface">
        <FeedbackBanner
          type="info"
          message="سياسة التحقق والاعتماد: تتم مراجعة الإعلانات واعتمادها قبل النشر وفق سياسة نقابة المهندسين بالبحيرة، ويُرجى مراجعة تفاصيل التعاقد أو التدريب مباشرةً مع جهة العمل قبل التقديم."
        />

        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-border-subtle bg-white p-3.5 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)] md:grid-cols-12">
          <div className="relative md:col-span-6">
            <span
              className="material-symbols-outlined pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[18px] text-ink-muted"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث بالمسمى الوظيفي، جهة العمل، أو المهارات..."
              className="w-full rounded-xl border border-border-subtle bg-surface py-2.5 pl-3.5 pr-10 text-sm text-on-surface outline-none transition-colors focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary-tint"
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
                className={`flex-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                  typeFilter === t.value
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-low text-ink-secondary hover:bg-primary-tint hover:text-on-primary-tint"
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
              className="w-full rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-xs font-semibold text-on-surface outline-none focus:border-primary focus:bg-white"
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
          <CardsSkeletonGrid count={4} columns={2} />
        ) : filtered.length === 0 ? (
          <EmptyStateVisual
            icon="work"
            title="لا توجد فرص مطابقة حالياً"
            description="يتم تحديث الوظائف وفرص التدريب الهندسي فور اعتمادها من إدارة النقابة."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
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
                  className={`flex h-full flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-white p-5 shadow-[0_2px_12px_-6px_rgba(0,38,130,0.06)] transition-colors hover:border-primary/50 sm:p-6 ${
                    isExpired ? "opacity-75" : ""
                  }`}
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="font-headline text-[18px] font-bold leading-snug text-on-surface">
                        {item.title}
                      </h2>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${
                          isTraining
                            ? "border-success-border bg-success-tint text-success-ink"
                            : "border-primary-soft bg-primary-tint text-on-primary-tint"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                          {isTraining ? "school" : "work"}
                        </span>
                        <span>{isTraining ? "فرصة تدريب" : "وظيفة"}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-on-surface-variant">
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="material-symbols-outlined text-[15px] text-primary"
                          aria-hidden="true"
                        >
                          apartment
                        </span>
                        <span>{org}</span>
                      </span>
                      <span className="font-semibold text-primary">{spec}</span>
                      {item.location && (
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="material-symbols-outlined text-[15px] text-ink-muted"
                            aria-hidden="true"
                          >
                            location_on
                          </span>
                          <span>{item.location}</span>
                        </span>
                      )}
                      {isExpired ? (
                        <span className="rounded-full border border-danger-border bg-danger-surface px-2.5 py-0.5 text-[11px] font-semibold text-danger-ink">
                          انتهى موعد التقديم
                        </span>
                      ) : (
                        deadline && (
                          <span className="inline-flex items-center gap-1 text-on-surface-variant">
                            <span
                              className="material-symbols-outlined text-[15px] text-ink-muted"
                              aria-hidden="true"
                            >
                              calendar_today
                            </span>
                            <span>حتى</span>
                            <span
                              dir="ltr"
                              className="tabular-nums font-mono text-[11.5px] font-semibold text-on-surface"
                            >
                              {deadline}
                            </span>
                          </span>
                        )
                      )}
                    </div>

                    {item.requirements && (
                      <div className="rounded-xl bg-surface p-3.5 text-sm leading-relaxed text-ink-secondary">
                        <p className="mb-1 font-headline text-xs font-bold text-on-surface">
                          الشروط والمتطلبات:
                        </p>
                        <p className="whitespace-pre-line">{item.requirements}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-primary-tint pt-3.5">
                    <div className="min-w-0 text-xs text-on-surface-variant">
                      <span className="font-semibold text-on-surface">طريقة التقديم: </span>
                      {safeHref ? (
                        <span
                          dir="ltr"
                          className="break-all font-mono text-[11.5px] text-on-primary-tint"
                        >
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
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container"
                      >
                        <span>تقديم الآن</span>
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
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
