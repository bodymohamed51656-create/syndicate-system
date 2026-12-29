import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "../components/AppShell";
import CountUpNumber from "../components/ui/CountUpNumber";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { CardsSkeletonGrid } from "../components/ui/SkeletonLoaders";
import { computeSalaryStats, subscribeSalaryGuide } from "../services/salaryGuideService";

function formatEgp(value) {
  return `${Number(value || 0).toLocaleString("en-US")} ج.م`;
}

export default function SalaryGuidePage() {
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [specFilter, setSpecFilter] = useState("all");
  const [expFilter, setExpFilter] = useState("all");
  const [locFilter, setLocFilter] = useState("all");

  useEffect(() => {
    const unsub = subscribeSalaryGuide(
      (list) => {
        setEntries(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const specializations = useMemo(
    () => ["all", ...Array.from(new Set(entries.map((e) => e.specialization).filter(Boolean)))],
    [entries]
  );
  const experienceBands = useMemo(
    () => ["all", ...Array.from(new Set(entries.map((e) => e.experienceBand).filter(Boolean)))],
    [entries]
  );
  const locations = useMemo(
    () => ["all", ...Array.from(new Set(entries.map((e) => e.location).filter(Boolean)))],
    [entries]
  );

  const filtered = useMemo(() => {
    return entries.filter((item) => {
      const sOk = specFilter === "all" || item.specialization === specFilter;
      const eOk = expFilter === "all" || item.experienceBand === expFilter;
      const lOk = locFilter === "all" || item.location === locFilter;
      return sOk && eOk && lOk;
    });
  }, [entries, specFilter, expFilter, locFilter]);

  const stats = useMemo(() => computeSalaryStats(filtered), [filtered]);

  const chartData = useMemo(
    () =>
      filtered.slice(0, 8).map((item) => ({
        name: `${item.specialization.replace("هندسة ", "").replace("الهندسة ", "")} (${item.experienceBand})`,
        المتوسط: item.meanSalary,
        الوسيط: item.medianSalary,
      })),
    [filtered]
  );

  const sampleMeta = filtered[0] || entries[0] || null;

  return (
    <AppShell
      title="دليل الرواتب المهنية الاسترشادي"
      subtitle="مؤشرات استرشادية شفافة تميّز بين المتوسط والوسيط والنطاق التقريبي وحجم العينة"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        <FeedbackBanner
          type="warning"
          message="تنبيه شفافية إحصائية: جميع الأرقام المعروضة حالياً هي تقديرات استرشادية تجريبية لأغراض النموذج الأولي بالمسابقة، وليست أرقاماً رسمية نهائية أو عقود أجور ملزمة."
        />

        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-border-subtle bg-white p-4 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)] sm:grid-cols-3">
          <div>
            <label htmlFor="sal-spec" className="mb-1.5 block text-xs font-semibold text-on-surface-variant">
              التخصص الهندسي
            </label>
            <select
              id="sal-spec"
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
          <div>
            <label htmlFor="sal-exp" className="mb-1.5 block text-xs font-semibold text-on-surface-variant">
              سنوات الخبرة
            </label>
            <select
              id="sal-exp"
              value={expFilter}
              onChange={(e) => setExpFilter(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-xs font-semibold text-on-surface outline-none focus:border-primary focus:bg-white"
            >
              {experienceBands.map((s) => (
                <option key={s} value={s}>
                  {s === "all" ? "جميع شرائح الخبرة" : s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sal-loc" className="mb-1.5 block text-xs font-semibold text-on-surface-variant">
              الموقع الجغرافي
            </label>
            <select
              id="sal-loc"
              value={locFilter}
              onChange={(e) => setLocFilter(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-surface px-3 py-2.5 text-xs font-semibold text-on-surface outline-none focus:border-primary focus:bg-white"
            >
              {locations.map((s) => (
                <option key={s} value={s}>
                  {s === "all" ? "جميع المناطق" : s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* KPI Cards */}
        <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <div className="rounded-2xl border border-border-subtle bg-white p-4 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)] sm:p-5">
            <p className="text-xs font-semibold text-on-surface-variant">المتوسط الحسابي</p>
            <p className="mt-1.5 font-headline text-xl font-bold text-primary sm:text-2xl">
              <CountUpNumber value={stats.avgMean} suffix=" ج.م" />
            </p>
            <p className="mt-1 text-[11px] text-ink-muted sm:text-[11.5px]">
              موزون بحجم العينة لكل شريحة
            </p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-white p-4 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)] sm:p-5">
            <p className="text-xs font-semibold text-on-surface-variant">الوسيط (Median)</p>
            <p className="mt-1.5 font-headline text-xl font-bold text-secondary sm:text-2xl">
              <CountUpNumber value={stats.overallMedian} suffix=" ج.م" />
            </p>
            <p className="mt-1 text-[11px] text-ink-muted sm:text-[11.5px]">
              أقل تأثراً بالقيم المتطرفة
            </p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-white p-4 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)] sm:p-5">
            <p className="text-xs font-semibold text-on-surface-variant">النطاق التقريبي</p>
            <p dir="ltr" className="tabular-nums mt-1.5 text-right font-headline text-base font-bold text-on-surface sm:text-xl">
              <CountUpNumber value={stats.minSalary} /> – <CountUpNumber value={stats.maxSalary} />
            </p>
            <p className="mt-1 text-[11px] text-ink-muted sm:text-[11.5px]">جنيه مصري شهرياً</p>
          </div>
          <div className="rounded-2xl border border-border-subtle bg-white p-4 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)] sm:p-5">
            <p className="text-xs font-semibold text-on-surface-variant">إجمالي العينة</p>
            <p className="mt-1.5 font-headline text-xl font-bold text-on-surface sm:text-2xl">
              <CountUpNumber value={stats.totalSampleSize} suffix=" مشاركة" />
            </p>
            <p className="mt-1 text-[11px] text-ink-muted sm:text-[11.5px]">
              موزعة على {stats.count} شريحة
            </p>
          </div>
        </section>

        {loading ? (
          <CardsSkeletonGrid count={4} columns={2} />
        ) : filtered.length === 0 ? (
          <EmptyStateVisual
            icon="bar_chart"
            title="لا توجد شرائح رواتب مطابقة للتصفية الحالية"
            description="جرّب اختيار «جميع التخصصات» أو «جميع المناطق» لعرض كامل بيانات دليل الرواتب."
          />
        ) : (
          <>
            {/* Chart */}
            <section className="rounded-2xl border border-border-subtle bg-white p-5 shadow-[0_2px_12px_-6px_rgba(0,38,130,0.06)] sm:p-6">
              <h2 className="mb-4 font-headline text-lg font-bold text-on-surface">
                مقارنة المتوسط (Mean) مقابل الوسيط (Median)
              </h2>
              <div className="h-72 w-full" dir="ltr">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: 8, bottom: 16 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#C4C5D7" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#434655" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#434655" }} />
                    <Tooltip formatter={(val) => formatEgp(val)} />
                    <Legend />
                    <Bar dataKey="المتوسط" fill="#0037B0" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="الوسيط" fill="#006C4A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Mobile Cards View (Zero Horizontal Scroll) */}
            <section className="flex flex-col gap-3 md:hidden" aria-label="شرائح الرواتب">
              {filtered.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-white p-4 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)]"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-headline text-base font-bold text-on-surface">
                        {item.specialization}
                      </h3>
                      <p className="mt-0.5 text-xs font-medium text-on-surface-variant">
                        {item.experienceBand} • {item.location}
                      </p>
                    </div>
                    <span className="tabular-nums shrink-0 rounded-full bg-primary-tint px-2.5 py-0.5 text-[11px] font-semibold text-on-primary-tint">
                      عينة: {item.sampleSize}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 rounded-xl bg-surface p-3">
                    <div>
                      <span className="block text-[11px] font-semibold text-ink-muted">المتوسط</span>
                      <span className="tabular-nums font-headline text-sm font-bold text-primary">
                        {formatEgp(item.meanSalary)}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[11px] font-semibold text-ink-muted">الوسيط</span>
                      <span className="tabular-nums font-headline text-sm font-bold text-secondary">
                        {formatEgp(item.medianSalary)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-primary-tint pt-2.5 text-xs text-on-surface-variant">
                    <span>النطاق الشهري:</span>
                    <span dir="ltr" className="tabular-nums font-mono font-semibold text-on-surface">
                      {item.minSalary.toLocaleString("en-US")} – {item.maxSalary.toLocaleString("en-US")} ج.م
                    </span>
                  </div>
                </article>
              ))}
            </section>

            {/* Detailed Table (Desktop / Tablet) */}
            <section className="hidden overflow-hidden rounded-2xl border border-border-subtle bg-white shadow-[0_2px_12px_-6px_rgba(0,38,130,0.06)] md:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-right font-body text-body-md">
                  <thead className="border-b border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant">
                    <tr>
                      <th className="px-gutter-md py-gutter-sm font-semibold">التخصص</th>
                      <th className="px-gutter-md py-gutter-sm font-semibold">الخبرة</th>
                      <th className="px-gutter-md py-gutter-sm font-semibold">المنطقة</th>
                      <th className="px-gutter-md py-gutter-sm font-semibold">المتوسط</th>
                      <th className="px-gutter-md py-gutter-sm font-semibold">الوسيط</th>
                      <th className="px-gutter-md py-gutter-sm font-semibold">النطاق</th>
                      <th className="px-gutter-md py-gutter-sm font-semibold">العينة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/60">
                    {filtered.map((item) => (
                      <tr key={item.id} className="hover:bg-surface-container-low/40">
                        <td className="px-gutter-md py-gutter-sm font-title text-body-md">
                          {item.specialization}
                        </td>
                        <td className="px-gutter-md py-gutter-sm">{item.experienceBand}</td>
                        <td className="px-gutter-md py-gutter-sm text-on-surface-variant">
                          {item.location}
                        </td>
                        <td className="tabular-nums px-gutter-md py-gutter-sm font-bold text-primary">
                          {formatEgp(item.meanSalary)}
                        </td>
                        <td className="tabular-nums px-gutter-md py-gutter-sm font-bold text-secondary">
                          {formatEgp(item.medianSalary)}
                        </td>
                        <td dir="ltr" className="tabular-nums px-gutter-md py-gutter-sm text-right font-mono text-[12px]">
                          {item.minSalary.toLocaleString("en-US")} – {item.maxSalary.toLocaleString("en-US")}
                        </td>
                        <td className="tabular-nums px-gutter-md py-gutter-sm font-label text-label-md">
                          {item.sampleSize}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {/* Mandatory Statistical Disclosure Card (RFP Art. 5.6) */}
        {sampleMeta && (
          <section className="rounded-2xl border border-border-subtle bg-surface p-5 sm:p-6">
            <h2 className="mb-3 flex items-center gap-2 font-headline text-base font-bold text-on-surface">
              <span className="material-symbols-outlined text-[18px] text-primary" aria-hidden="true">
                bar_chart
              </span>
              <span>الإفصاح الإحصائي ومصدر البيانات</span>
            </h2>
            <dl className="grid gap-gutter-sm font-body text-body-md sm:grid-cols-2">
              <div>
                <dt className="font-label text-label-md text-on-surface-variant">المصدر</dt>
                <dd className="mt-0.5 text-on-surface">{sampleMeta.dataSource}</dd>
              </div>
              <div>
                <dt className="font-label text-label-md text-on-surface-variant">تاريخ الجمع</dt>
                <dd dir="ltr" className="tabular-nums mt-0.5 text-right font-mono text-on-surface">
                  {sampleMeta.collectedAt}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="font-label text-label-md text-on-surface-variant">منهجية التحليل</dt>
                <dd className="mt-0.5 leading-relaxed text-on-surface">{sampleMeta.methodology}</dd>
              </div>
            </dl>
          </section>
        )}
      </div>
    </AppShell>
  );
}
