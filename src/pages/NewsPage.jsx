import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import ModalDialog from "../components/ui/ModalDialog";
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
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        {/* Search & Filter */}
        <div className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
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
              placeholder="ابحث في الأخبار والفعاليات..."
              className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md border px-gutter-sm py-1.5 font-label text-label-md transition-colors duration-state-change ${
                  selectedCategory === cat
                    ? "border-primary bg-primary-tint text-on-primary-tint"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                }`}
              >
                {cat === "all" ? "الكل" : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest py-20 text-on-surface-variant shadow-sm">
            <span
              className="material-symbols-outlined animate-spin text-headline-md text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <p className="font-label text-label-md">جارٍ تحميل الأخبار...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
            <span className="material-symbols-outlined text-headline-lg text-outline" aria-hidden="true">
              newspaper
            </span>
            <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
              لا توجد أخبار مطابقة حالياً
            </p>
            <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">
              تُعرض هنا الأخبار والفعاليات المعتمدة والسارية فقط.
            </p>
          </div>
        ) : (
          <div className="grid gap-gutter-md md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex h-full flex-col justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm transition-colors duration-state-change hover:border-primary"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-primary-tint px-2.5 py-0.5 font-label text-label-sm text-on-primary-tint">
                      {item.category || "خبر"}
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1 font-label text-label-sm text-on-surface-variant">
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        calendar_today
                      </span>
                      {(item.publishedAt || item.createdAt || "").slice(0, 10)}
                    </span>
                  </div>
                  <h2 className="font-headline text-title-lg text-on-surface">{item.title}</h2>
                  <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                    {item.summary}
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-outline-variant/60 pt-gutter-sm">
                  <span className="font-label text-label-sm text-on-surface-variant">
                    {item.expiresAt ? (
                      <span className="tabular-nums">سارٍ حتى {item.expiresAt}</span>
                    ) : (
                      "إعلان عام"
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveItem(item)}
                    className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
                  >
                    <span>قراءة التفاصيل</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      arrow_back
                    </span>
                  </button>
                </div>
              </article>
            ))}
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
          <div className="flex flex-col gap-gutter-md font-body text-on-surface">
            <p className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md font-title text-body-md leading-relaxed text-on-surface">
              {activeItem.summary}
            </p>
            <div className="whitespace-pre-line font-body text-body-lg leading-loose text-on-surface-variant">
              {activeItem.content || activeItem.summary}
            </div>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
