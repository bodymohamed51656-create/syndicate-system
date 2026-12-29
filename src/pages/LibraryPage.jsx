import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { CardsSkeletonGrid } from "../components/ui/SkeletonLoaders";
import {
  LIBRARY_TYPES,
  LICENSE_META,
  subscribePublishedLibrary,
} from "../services/libraryService";

function getTypeLabel(type) {
  return LIBRARY_TYPES.find((t) => t.value === type)?.label || "مرجع";
}

export default function LibraryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [divisionFilter, setDivisionFilter] = useState("all");

  useEffect(() => {
    const unsub = subscribePublishedLibrary(
      (list) => {
        setItems(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const divisions = useMemo(() => {
    const set = new Set(items.map((item) => item.division).filter(Boolean));
    return ["all", ...Array.from(set)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      const typeOk = typeFilter === "all" || item.type === typeFilter;
      const divOk = divisionFilter === "all" || item.division === divisionFilter;
      const textOk =
        !q ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.codeNumber || "").toLowerCase().includes(q) ||
        (item.summary || "").toLowerCase().includes(q) ||
        (item.division || "").toLowerCase().includes(q);
      return typeOk && divOk && textOk;
    });
  }, [items, queryText, typeFilter, divisionFilter]);

  return (
    <AppShell
      title="المكتبة الهندسية الرقمية"
      subtitle="الأكواد المصرية، المراجع، المواصفات الفنية، والأدلة المصنّفة وفق حقوق النشر والتراخيص"
    >
      <div className="flex flex-col gap-5 font-body text-on-surface">
        <FeedbackBanner
          type="info"
          message="سياسة حقوق النشر والملكية الفكرية: تُتاح خاصية التنزيل فقط للمواد المفتوحة أو المرخّصة رسمياً لأعضاء النقابة. الأكواد المحمية تُعرض كبطاقات تعريفية مرجعية فقط دون استضافة غير مصرح بها."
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
              placeholder="ابحث باسم المرجع أو رقم الكود (مثل ECP 203 أو BIM)..."
              className="w-full rounded-xl border border-border-subtle bg-surface py-2.5 pl-3.5 pr-10 text-sm text-on-surface outline-none transition-colors focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary-tint"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="تصفية حسب النوع"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-xs font-semibold text-on-surface outline-none focus:border-primary focus:bg-white"
            >
              <option value="all">جميع الأنواع</option>
              {LIBRARY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="تصفية حسب الشعبة الهندسية"
              value={divisionFilter}
              onChange={(e) => setDivisionFilter(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-xs font-semibold text-on-surface outline-none focus:border-primary focus:bg-white"
            >
              {divisions.map((div) => (
                <option key={div} value={div}>
                  {div === "all" ? "جميع الشعب" : div}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <CardsSkeletonGrid count={6} columns={3} />
        ) : filtered.length === 0 ? (
          <EmptyStateVisual
            icon="menu_book"
            title="لا توجد مراجع مطابقة للبحث"
            description="جرّب تغيير كلمات البحث أو إزالة تصفية الشعبة لاستعراض كافة الأكواد والمراجع."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => {
              const lic = LICENSE_META[item.licenseType] || LICENSE_META.reference_only;
              const canDownload = Boolean(item.downloadAllowed && item.fileUrl);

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
                      {item.codeNumber && (
                        <span
                          dir="ltr"
                          className="shrink-0 rounded-lg border border-border-subtle bg-surface px-2.5 py-0.5 font-mono text-[11px] font-bold text-primary"
                        >
                          {item.codeNumber}
                        </span>
                      )}
                    </div>

                    <span className="w-fit rounded-lg bg-surface-container-low px-2.5 py-0.5 text-[11.5px] font-semibold text-on-primary-tint">
                      {getTypeLabel(item.type)} • {item.division || "عام"}
                    </span>

                    <p className="text-sm leading-relaxed text-ink-secondary">{item.summary}</p>

                    <div className={`rounded-xl px-3.5 py-2.5 text-xs ${lic.cls}`}>
                      <p className="inline-flex items-center gap-1.5 font-bold">
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          {lic.icon}
                        </span>
                        <span>{lic.label}</span>
                      </p>
                      {item.copyrightNotice && (
                        <p className="mt-1 leading-relaxed opacity-90">{item.copyrightNotice}</p>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-primary-tint pt-3.5">
                    {canDownload ? (
                      <a
                        href={item.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          open_in_new
                        </span>
                        <span>فتح / تنزيل المرجع</span>
                      </a>
                    ) : (
                      <div className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-xl bg-surface px-4 text-xs font-semibold text-on-surface-variant">
                        <span
                          className="material-symbols-outlined shrink-0 text-[16px]"
                          aria-hidden="true"
                        >
                          copyright
                        </span>
                        <span>مرجع تعريفي فقط (مراعاة حقوق النشر)</span>
                      </div>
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
