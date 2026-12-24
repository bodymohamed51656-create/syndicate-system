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
import FeedbackBanner from "../components/ui/FeedbackBanner";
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
        <div className="grid gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm sm:grid-cols-3">
          <div>
            <label htmlFor="sal-spec" className="mb-1 block font-label text-label-md text-on-surface-variant">
              التخصص الهندسي
            </label>
            <select
              id="sal-spec"
              value={specFilter}
              onChange={(e) => setSpecFilter(e.target.value)}
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md outline-none focus:border-primary"
            >
              {specializations.map((s) => (
                <option key={s} value={s}>
                  {s === "all" ? "جميع التخصصات" : s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sal-exp" className="mb-1 block font-label text-label-md text-on-surface-variant">
              سنوات الخبرة
            </label>
            <select
              id="sal-exp"
              value={expFilter}
              onChange={(e) => setExpFilter(e.target.value)}
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md outline-none focus:border-primary"
            >
              {experienceBands.map((s) => (
                <option key={s} value={s}>
                  {s === "all" ? "جميع شرائح الخبرة" : s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sal-loc" className="mb-1 block font-label text-label-md text-on-surface-variant">
              الموقع الجغرافي
            </label>
            <select
              id="sal-loc"
              value={locFilter}
              onChange={(e) => setLocFilter(e.target.value)}
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md outline-none focus:border-primary"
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
        <section className="grid grid-cols-2 gap-gutter-md xl:grid-cols-4">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">المتوسط الحسابي (Mean)</p>
            <p className="tabular-nums mt-1 font-headline text-headline-sm text-primary">
              {formatEgp(stats.avgMean)}
            </p>
            <p className="mt-1 font-label text-[11px] text-on-surface-variant">
              موزون بحجم العينة لكل شريحة
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">الوسيط (Median)</p>
            <p className="tabular-nums mt-1 font-headline text-headline-sm text-secondary">
              {formatEgp(stats.overallMedian)}
            </p>
            <p className="mt-1 font-label text-[11px] text-on-surface-variant">
              أقل تأثراً بالقيم المتطرفة
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">النطاق التقريبي</p>
            <p dir="ltr" className="tabular-nums mt-1 text-right font-headline text-title-lg text-on-surface">
              {stats.minSalary.toLocaleString("en-US")} – {stats.maxSalary.toLocaleString("en-US")}
            </p>
            <p className="mt-1 font-label text-[11px] text-on-surface-variant">جنيه مصري شهرياً</p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">إجمالي حجم العينة</p>
            <p className="tabular-nums mt-1 font-headline text-headline-sm text-on-surface">
              {stats.totalSampleSize} مشاركة
            </p>
            <p className="mt-1 font-label text-[11px] text-on-surface-variant">
              موزعة على {stats.count} شريحة
            </p>
          </div>
        </section>

        {loading ? (
          <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-20 shadow-sm">
            <span className="material-symbols-outlined animate-spin text-headline-md text-primary" aria-hidden="true">
              progress_activity
            </span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
            لا توجد شرائح رواتب مطابقة للتصفية الحالية.
          </div>
        ) : (
          <>
            {/* Chart */}
            <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
              <h2 className="mb-gutter-md font-headline text-title-lg text-on-surface">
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

            {/* Detailed Table */}
            <section className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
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
          <section className="rounded-xl border border-outline-variant bg-surface-container-low/70 p-gutter-lg">
            <h2 className="mb-gutter-xs flex items-center gap-1.5 font-headline text-title-md text-on-surface">
              <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                analytics
              </span>
              الإفصاح الإحصائي ومصدر البيانات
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
