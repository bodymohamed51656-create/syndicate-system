import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import ModalDialog from "../components/ui/ModalDialog";
import { subscribeCommittees } from "../services/committeesService";
import { subscribePublishedNews } from "../services/newsService";

export default function CommitteesPage() {
  const [committees, setCommittees] = useState([]);
  const [news, setNews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    let doneC = false;
    let doneN = false;
    const finish = () => {
      if (doneC && doneN) setLoading(false);
    };

    const u1 = subscribeCommittees(
      (list) => {
        setCommittees(list.filter((c) => c.active !== false));
        doneC = true;
        finish();
      },
      () => {
        doneC = true;
        finish();
      }
    );

    const u2 = subscribePublishedNews(
      (list) => {
        setNews(list);
        doneN = true;
        finish();
      },
      () => {
        doneN = true;
        finish();
      }
    );

    return () => {
      u1();
      u2();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return committees;
    return committees.filter(
      (c) =>
        (c.name || "").toLowerCase().includes(q) ||
        (c.description || "").toLowerCase().includes(q) ||
        (c.responsibilities || []).some((r) => String(r).toLowerCase().includes(q))
    );
  }, [committees, queryText]);

  const relatedNews = useMemo(() => {
    if (!selected) return [];
    return news.filter(
      (item) =>
        item.committeeId === selected.id ||
        (item.committeeName && selected.name && item.committeeName === selected.name)
    );
  }, [selected, news]);

  return (
    <AppShell
      title="اللجان النقابية المتخصصة"
      subtitle="اختصاصات اللجان، مواعيد الاجتماعات، وآخر الأخبار والفعاليات المعتمدة لكل لجنة"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        {/* Search */}
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm">
          <div className="relative">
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
              placeholder="ابحث باسم اللجنة أو أحد اختصاصاتها..."
              className="w-full rounded-md border border-outline-variant bg-surface py-2.5 pl-3 pr-10 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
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
              groups
            </span>
            <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
              لا توجد لجان مطابقة حالياً
            </p>
            <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">
              تتم إضافة وتحديث بيانات اللجان من لوحة الإدارة المركزية.
            </p>
          </div>
        ) : (
          <div className="grid gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((committee) => {
              const countNews = news.filter(
                (item) =>
                  item.committeeId === committee.id ||
                  (item.committeeName && item.committeeName === committee.name)
              ).length;

              return (
                <article
                  key={committee.id}
                  className="flex h-full flex-col justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm transition-colors duration-state-change hover:border-primary"
                >
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-tint text-primary">
                        <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                          {committee.icon || "groups"}
                        </span>
                      </div>
                      <span className="rounded-full bg-secondary-container px-2.5 py-0.5 font-label text-label-sm text-on-secondary-container">
                        {countNews > 0 ? `${countNews} خبر مرتبط` : "لجنة نشطة"}
                      </span>
                    </div>

                    <h2 className="font-headline text-title-lg text-on-surface">
                      {committee.name}
                    </h2>
                    <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                      {committee.description}
                    </p>

                    {committee.responsibilities?.length > 0 && (
                      <ul className="mt-1 space-y-1 border-t border-outline-variant/60 pt-gutter-sm font-label text-label-md text-on-surface-variant">
                        {committee.responsibilities.slice(0, 2).map((item, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <span className="material-symbols-outlined mt-0.5 text-sm text-secondary" aria-hidden="true">
                              check_circle
                            </span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-outline-variant/60 pt-gutter-sm">
                    <span className="truncate font-label text-label-sm text-on-surface-variant">
                      {committee.chairTitle || "مقرر اللجنة"}
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelected(committee)}
                      className="inline-flex shrink-0 items-center gap-1 font-label text-label-md text-primary hover:underline"
                    >
                      <span>التفاصيل والأخبار</span>
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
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

      <ModalDialog
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || ""}
        subtitle={selected?.chairTitle || "لجنة نقابية متخصصة"}
        size="lg"
      >
        {selected && (
          <div className="flex flex-col gap-gutter-md font-body text-body-md text-on-surface">
            <p className="leading-relaxed text-on-surface-variant">{selected.description}</p>

            <div className="grid gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low/60 p-gutter-md sm:grid-cols-2">
              <div>
                <p className="font-label text-label-md text-on-surface-variant">مواعيد الاجتماع</p>
                <p className="mt-0.5 font-title text-body-md text-on-surface">
                  {selected.meetingSchedule || "يُعلن عنها دورياً"}
                </p>
              </div>
              <div>
                <p className="font-label text-label-md text-on-surface-variant">التواصل الرسمي</p>
                <p dir="ltr" className="mt-0.5 text-right font-mono text-mono-md text-primary">
                  {selected.contactEmail || "—"}
                </p>
              </div>
            </div>

            {selected.responsibilities?.length > 0 && (
              <div>
                <h3 className="mb-gutter-xs font-headline text-title-md text-on-surface">
                  الاختصاصات والمهام
                </h3>
                <ul className="space-y-1.5">
                  {selected.responsibilities.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 rounded-md border border-outline-variant/60 bg-surface-container-low/40 px-gutter-md py-gutter-sm"
                    >
                      <span className="material-symbols-outlined mt-0.5 text-title-md text-secondary" aria-hidden="true">
                        task_alt
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="border-t border-outline-variant pt-gutter-md">
              <h3 className="mb-gutter-xs font-headline text-title-md text-on-surface">
                الأخبار والفعاليات المرتبطة باللجنة
              </h3>
              {relatedNews.length === 0 ? (
                <p className="rounded-md bg-surface-container-low p-gutter-md text-center font-label text-label-md text-on-surface-variant">
                  لا توجد أخبار منشورة ومرتبطة بهذه اللجنة حالياً.
                </p>
              ) : (
                <ul className="flex flex-col gap-gutter-xs">
                  {relatedNews.map((item) => (
                    <li
                      key={item.id}
                      className="rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <strong className="font-title text-body-md text-on-surface">
                          {item.title}
                        </strong>
                        <span dir="ltr" className="tabular-nums font-mono text-[11px] text-on-surface-variant">
                          {(item.publishedAt || item.createdAt || "").slice(0, 10)}
                        </span>
                      </div>
                      <p className="mt-1 text-on-surface-variant">{item.summary}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
