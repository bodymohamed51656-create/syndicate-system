import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import ModalDialog from "../components/ui/ModalDialog";
import { CardsSkeletonGrid } from "../components/ui/SkeletonLoaders";
import { subscribePublishedNews } from "../services/newsService";

export default function NewsPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [activeItem, setActiveItem] = useState(null);

  useEffect(() => {
    const unsub = subscribePublishedNews(
      (list) => {
        setItems(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const categories = useMemo(() => {
    const set = new Set(items.map((item) => item.category).filter(Boolean));
    return ["all", ...Array.from(set)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      const catOk = selectedCategory === "all" || item.category === selectedCategory;
      const textOk =
        !q ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.summary || "").toLowerCase().includes(q) ||
        (item.content || "").toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [items, queryText, selectedCategory]);

  return (
    <AppShell
      title="الأخبار والفعاليات"
      subtitle="إعلانات وفعاليات نقابة المهندسين بالبحيرة المعتمدة"
    >
      <div className="flex flex-col gap-5 font-body text-on-surface">
        {/* Search & Filter */}
        <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-white p-3.5 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)] sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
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
              placeholder="ابحث في الأخبار والفعاليات..."
              className="w-full rounded-xl border border-border-subtle bg-surface py-2.5 pl-3.5 pr-10 text-sm text-on-surface outline-none transition-colors focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary-tint"
            />
          </div>

          <div className="scrollbar-none flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] shrink-0 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
                  selectedCategory === cat
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-low text-ink-secondary hover:bg-primary-tint hover:text-on-primary-tint"
                }`}
              >
                {cat === "all" ? "الكل" : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <CardsSkeletonGrid count={6} columns={3} />
        ) : filtered.length === 0 ? (
          <EmptyStateVisual
            icon="newspaper"
            title="لا توجد أخبار مطابقة حالياً"
            description="تُعرض هنا الأخبار والفعاليات المعتمدة والسارية فقط. جرّب مسح نص البحث أو اختيار تصنيف آخر."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const pubDate = (item.publishedAt || item.createdAt || "").slice(0, 10) || "—";
              return (
                <article
                  key={item.id}
                  className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-white p-5 shadow-[0_2px_12px_-6px_rgba(0,38,130,0.06)] transition-colors hover:border-primary/50 sm:p-6"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <h2 className="font-headline text-[17px] font-bold leading-snug text-on-surface">
                        {item.title}
                      </h2>
                      <span className="shrink-0 rounded-full bg-primary-tint px-2.5 py-0.5 text-[11.5px] font-semibold text-on-primary-tint">
                        {item.category || "خبر"}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-on-surface-variant">
                      <span
                        className="material-symbols-outlined text-[15px] text-primary"
                        aria-hidden="true"
                      >
                        calendar_today
                      </span>
                      <span>نُشر في</span>
                      <span
                        dir="ltr"
                        className="tabular-nums font-mono text-[11.5px] text-on-surface"
                      >
                        {pubDate}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-ink-secondary">{item.summary}</p>
                  </div>

                  <div className="flex items-center justify-between border-t border-primary-tint pt-3.5">
                    <span className="text-xs font-medium text-on-surface-variant">
                      {item.expiresAt ? (
                        <span className="inline-flex items-center gap-1">
                          <span>سارٍ حتى</span>
                          <span
                            dir="ltr"
                            className="tabular-nums font-mono text-[11.5px] text-on-surface"
                          >
                            {item.expiresAt}
                          </span>
                        </span>
                      ) : (
                        "إعلان عام"
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveItem(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-primary-tint transition-colors hover:bg-primary hover:text-on-primary"
                    >
                      <span>قراءة التفاصيل</span>
                      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                        arrow_back
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Article Detail Modal */}
      <ModalDialog
        open={Boolean(activeItem)}
        onClose={() => setActiveItem(null)}
        title={activeItem?.title || ""}
        subtitle={
          activeItem
            ? `${activeItem.category || "خبر"} • تاريخ النشر: ${(
                activeItem.publishedAt ||
                activeItem.createdAt ||
                ""
              ).slice(0, 10)}${activeItem.approvedBy ? ` • اعتماد: ${activeItem.approvedBy}` : ""}`
            : ""
        }
        size="lg"
      >
        {activeItem && (
          <div className="flex flex-col gap-4 font-body text-on-surface">
            <p className="rounded-xl bg-surface-container-low p-4 text-sm font-semibold leading-relaxed text-on-primary-tint">
              {activeItem.summary}
            </p>
            <div className="whitespace-pre-line text-[15px] leading-loose text-ink-secondary">
              {activeItem.content || activeItem.summary}
            </div>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
