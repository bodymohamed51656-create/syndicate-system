import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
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
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        <FeedbackBanner
          type="info"
          message="سياسة حقوق النشر والملكية الفكرية: تُتاح خاصية التنزيل فقط للمواد المفتوحة أو المرخّصة رسمياً لأعضاء النقابة. الأكواد المحمية تُعرض كبطاقات تعريفية مرجعية فقط دون استضافة غير مصرح بها."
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
              placeholder="ابحث باسم المرجع أو رقم الكود (مثل ECP 203 أو BIM)..."
              className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="تصفية حسب النوع"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md text-on-surface outline-none focus:border-primary"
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
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md text-on-surface outline-none focus:border-primary"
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
          <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-20 shadow-sm">
            <span
              className="material-symbols-outlined animate-spin text-headline-md text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
            <span className="material-symbols-outlined text-headline-lg text-outline" aria-hidden="true">
              menu_book
            </span>
            <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
              لا توجد مراجع مطابقة للبحث
            </p>
          </div>
        ) : (
          <div className="grid gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => {
              const lic = LICENSE_META[item.licenseType] || LICENSE_META.reference_only;
              const canDownload = Boolean(item.downloadAllowed && item.fileUrl);

              return (
                <article
                  key={item.id}
                  className="flex h-full flex-col justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm transition-colors duration-state-change hover:border-primary"
                >
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                      <span className="rounded-md bg-surface-container px-2.5 py-0.5 font-label text-label-sm text-on-surface-variant">
                        {getTypeLabel(item.type)} • {item.division || "عام"}
                      </span>
                      {item.codeNumber && (
                        <span
                          dir="ltr"
                          className="rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-mono text-[11px] font-bold text-primary"
                        >
                          {item.codeNumber}
                        </span>
                      )}
                    </div>

                    <h2 className="font-headline text-title-lg text-on-surface">{item.title}</h2>
                    <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                      {item.summary}
                    </p>

                    <div className={`rounded-md border p-gutter-sm font-label text-label-sm ${lic.cls}`}>
                      <p className="inline-flex items-center gap-1 font-bold">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          {lic.icon}
                        </span>
                        {lic.label}
                      </p>
                      <p className="mt-1 font-body text-[12px] leading-relaxed opacity-90">
                        {item.copyrightNotice}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-outline-variant/60 pt-gutter-sm">
                    {canDownload ? (
                      <a
                        href={item.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-10 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          open_in_new
                        </span>
                        <span>فتح / تنزيل المرجع</span>
                      </a>
                    ) : (
                      <div className="inline-flex min-h-10 w-full items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-label text-label-md text-on-surface-variant">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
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
