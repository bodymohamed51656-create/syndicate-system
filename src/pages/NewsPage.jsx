import { useEffect, useMemo, useState } from "react";
import { Calendar, Loader2, Newspaper, Search, X } from "lucide-react";
import AppShell from "../components/AppShell";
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
      <div className="space-y-5">
        {/* Search & Filter */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث في الأخبار والفعاليات..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2 pl-3 pr-10 text-sm font-semibold outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  selectedCategory === cat
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {cat === "all" ? "الكل" : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Content */}
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
            <p className="mt-2 text-xs font-semibold">جاري تحميل الأخبار...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <Newspaper className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-slate-800">لا توجد أخبار مطابقة حالياً</p>
            <p className="mt-1 text-xs text-slate-500">
              تُعرض هنا الأخبار والفعاليات المعتمدة والسارية فقط.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-blue-500"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                      {item.category || "خبر"}
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                      <Calendar className="h-3 w-3" aria-hidden="true" />
                      {(item.publishedAt || item.createdAt || "").slice(0, 10)}
                    </span>
                  </div>
                  <h2 className="mt-3 text-sm font-extrabold text-slate-900">{item.title}</h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{item.summary}</p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-[11px] font-semibold text-slate-500">
                    {item.expiresAt ? (
                      <span className="tabular-nums">سارٍ حتى {item.expiresAt}</span>
                    ) : (
                      "إعلان عام"
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveItem(item)}
                    className="text-xs font-bold text-blue-700 hover:underline"
                  >
                    قراءة التفاصيل
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Article Detail Modal */}
      {activeItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setActiveItem(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <span className="inline-block rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                  {activeItem.category || "خبر"}
                </span>
                <h2 className="mt-2 text-base font-extrabold text-slate-900">
                  {activeItem.title}
                </h2>
                <p className="tabular-nums mt-1 text-[11px] font-semibold text-slate-500">
                  تاريخ النشر: {(activeItem.publishedAt || activeItem.createdAt || "").slice(0, 10)}
                  {activeItem.approvedBy ? ` — اعتماد: ${activeItem.approvedBy}` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                aria-label="إغلاق نافذة الخبر"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-bold leading-relaxed text-slate-800">
              {activeItem.summary}
            </p>
            <div className="mt-4 whitespace-pre-line text-sm leading-loose text-slate-700">
              {activeItem.content || activeItem.summary}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}