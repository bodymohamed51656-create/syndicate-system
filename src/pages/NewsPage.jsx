import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Calendar, Newspaper, Search } from "lucide-react";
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
      <div className="flex flex-col gap-5 font-['IBM_Plex_Sans_Arabic',sans-serif] text-[#1A1B23]">
        {/* Search & Filter */}
        <div className="flex flex-col gap-3 rounded-2xl border border-[#DCDDF0] bg-white p-3.5 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)] sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5D70]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث في الأخبار والفعاليات..."
              className="w-full rounded-xl border border-[#DCDDF0] bg-[#FAF8FF] py-2.5 pl-3.5 pr-10 text-sm text-[#1A1B23] outline-none transition-colors focus:border-[#0037B0] focus:bg-white focus:ring-2 focus:ring-[#EFEFFF]"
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
                    ? "bg-[#0037B0] text-white shadow-sm"
                    : "bg-[#F3F2FE] text-[#3B3E4D] hover:bg-[#E4E7FF] hover:text-[#002682]"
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
            icon={Newspaper}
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
                  className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-[#DCDDF0] bg-white p-5 shadow-[0_2px_12px_-6px_rgba(0,38,130,0.06)] transition-colors hover:border-[#0037B0]/50 sm:p-6"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-start justify-between gap-2.5">
                      <h2 className="font-['Cairo',sans-serif] text-[17px] font-bold leading-snug text-[#1A1B23]">
                        {item.title}
                      </h2>
                      <span className="shrink-0 rounded-full bg-[#EFEFFF] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#002682]">
                        {item.category || "خبر"}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[#434655]">
                      <Calendar className="h-3.5 w-3.5 text-[#0037B0]" aria-hidden="true" />
                      <span>نُشر في</span>
                      <span
                        dir="ltr"
                        className="tabular-nums font-['JetBrains_Mono',monospace] text-[11.5px] text-[#1A1B23]"
                      >
                        {pubDate}
                      </span>
                    </div>

                    <p className="text-sm leading-relaxed text-[#3B3E4D]">{item.summary}</p>
                  </div>

                  <div className="flex items-center justify-between border-t border-[#EFEFFF] pt-3.5">
                    <span className="text-xs font-medium text-[#434655]">
                      {item.expiresAt ? (
                        <span className="inline-flex items-center gap-1">
                          <span>سارٍ حتى</span>
                          <span
                            dir="ltr"
                            className="tabular-nums font-['JetBrains_Mono',monospace] text-[11.5px] text-[#1A1B23]"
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
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F3F2FE] px-3 py-1.5 text-xs font-semibold text-[#002682] transition-colors hover:bg-[#0037B0] hover:text-white"
                    >
                      <span>قراءة التفاصيل</span>
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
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
          <div className="flex flex-col gap-4 font-['IBM_Plex_Sans_Arabic',sans-serif] text-[#1A1B23]">
            <p className="rounded-xl bg-[#F3F2FE] p-4 text-sm font-semibold leading-relaxed text-[#002682]">
              {activeItem.summary}
            </p>
            <div className="whitespace-pre-line text-[15px] leading-loose text-[#3B3E4D]">
              {activeItem.content || activeItem.summary}
            </div>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
