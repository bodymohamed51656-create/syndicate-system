import { useEffect, useMemo, useState } from "react";
import { onValue, ref } from "firebase/database";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import AppShell from "../components/AppShell";
import { db } from "../config/firebase";
import { todayCairoIso, toMillis } from "../utils/date";

const STATUS_LABELS = {
  draft: "مسودة",
  pending_review: "قيد المراجعة",
  needs_info: "استكمال بيانات",
  awaiting_payment: "بانتظار السداد",
  issued: "معتمد وصادر",
  rejected: "مرفوض",
};

const AI_MODULE_LABELS = {
  assistant: "المساعد الذكي",
  doc_precheck: "فحص المستندات",
  edu_helper: "المساعد التعليمي",
  content_review: "مراجعة المحتوى",
};

const PIE_COLORS = ["#0037B0", "#006C4A", "#7F2500", "#1D4ED8", "#BA1A1A", "#747686"];

function downloadCsv(filename, rows) {
  const escape = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const csv = "\uFEFF" + rows.map((row) => row.map(escape).join(",")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default function AdminRadar() {
  const [requests, setRequests] = useState([]);
  const [aiLogs, setAiLogs] = useState([]);
  const [complaintsCount, setComplaintsCount] = useState(0);
  const [engineersCount, setEngineersCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let loaded = 0;
    const tick = () => {
      loaded += 1;
      if (loaded >= 4) setLoading(false);
    };

    const u1 = onValue(
      ref(db, "requests"),
      (s) => {
        setRequests(
          s.exists()
            ? Object.entries(s.val() || {})
                .filter(([, v]) => v && typeof v === "object")
                .map(([id, v]) => ({ id, ...v }))
            : []
        );
        tick();
      },
      () => tick()
    );

    const u2 = onValue(
      ref(db, "aiLogs"),
      (s) => {
        setAiLogs(
          s.exists()
            ? Object.entries(s.val() || {})
                .filter(([, v]) => v && typeof v === "object")
                .map(([id, v]) => ({ id, ...v }))
            : []
        );
        tick();
      },
      () => tick()
    );

    const u3 = onValue(
      ref(db, "complaints"),
      (s) => {
        setComplaintsCount(s.exists() ? Object.keys(s.val() || {}).length : 0);
        tick();
      },
      () => tick()
    );

    const u4 = onValue(
      ref(db, "engineers"),
      (s) => {
        setEngineersCount(s.exists() ? Object.keys(s.val() || {}).length : 0);
        tick();
      },
      () => tick()
    );

    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  const submittedRequests = useMemo(
    () => requests.filter((r) => r.status !== "draft"),
    [requests]
  );

  const kpis = useMemo(() => {
    const total = submittedRequests.length;
    const issued = submittedRequests.filter((r) => r.status === "issued").length;
    const completionRate = total > 0 ? Math.round((issued / total) * 100) : 0;

    let sumHours = 0;
    let countedHours = 0;
    submittedRequests.forEach((r) => {
      const start = toMillis(r.submittedAt || r.createdAt);
      const end = toMillis(r.issuedAt || r.reviewedAt);
      if (start > 0 && end > start) {
        sumHours += (end - start) / (1000 * 60 * 60);
        countedHours += 1;
      }
    });

    const avgHours = countedHours > 0 ? (sumHours / countedHours).toFixed(1) : "—";

    return {
      total,
      issued,
      completionRate,
      avgHours,
      aiCount: aiLogs.length,
    };
  }, [submittedRequests, aiLogs]);

  const serviceChartData = useMemo(() => {
    const tally = new Map();
    submittedRequests.forEach((r) => {
      const key = r.serviceTitle || "خدمة نقابية";
      tally.set(key, (tally.get(key) || 0) + 1);
    });
    return Array.from(tally.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, value]) => ({ name, العدد: value }));
  }, [submittedRequests]);

  const statusChartData = useMemo(() => {
    const tally = new Map();
    requests.forEach((r) => {
      const key = STATUS_LABELS[r.status] || r.status || "أخرى";
      tally.set(key, (tally.get(key) || 0) + 1);
    });
    return Array.from(tally.entries()).map(([name, value]) => ({ name, value }));
  }, [requests]);

  const divisionChartData = useMemo(() => {
    const tally = new Map();
    submittedRequests.forEach((r) => {
      const key = (r.division || "غير محدد").replace("هندسة ", "").replace("الهندسة ", "");
      tally.set(key, (tally.get(key) || 0) + 1);
    });
    return Array.from(tally.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([name, value]) => ({ name, الطلبات: value }));
  }, [submittedRequests]);

  const aiModuleChartData = useMemo(() => {
    const tally = new Map();
    aiLogs.forEach((log) => {
      const key = AI_MODULE_LABELS[log.module_type] || log.module_type || "أخرى";
      tally.set(key, (tally.get(key) || 0) + 1);
    });
    return Array.from(tally.entries()).map(([name, value]) => ({ name, الاستخدام: value }));
  }, [aiLogs]);

  const topQuestions = useMemo(() => {
    const tally = new Map();
    aiLogs.forEach((log) => {
      const q = String(log.query_input || log.question || "").trim();
      if (!q) return;
      const mod = AI_MODULE_LABELS[log.module_type] || "المساعد الذكي";
      const prev = tally.get(q) || { question: q, count: 0, module: mod };
      tally.set(q, { ...prev, count: prev.count + 1 });
    });
    return Array.from(tally.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [aiLogs]);

  const handleExportCsv = () => {
    const rows = [
      ["التقرير", "الرادار التحليلي - البوابة الرقمية لنقابة المهندسين بالبحيرة", "تاريخ التصدير", todayCairoIso()],
      [],
      ["المؤشر", "القيمة"],
      ["إجمالي المهندسين المسجلين", engineersCount],
      ["إجمالي الطلبات المرسلة", kpis.total],
      ["الطلبات الصادرة", kpis.issued],
      ["نسبة الإنجاز (%)", kpis.completionRate],
      ["متوسط زمن المعالجة (ساعة)", kpis.avgHours],
      ["إجمالي الشكاوى والمقترحات", complaintsCount],
      ["إجمالي تفاعلات الذكاء الاصطناعي", kpis.aiCount],
      [],
      ["أكثر الخدمات طلباً", "العدد"],
      ...serviceChartData.map((d) => [d.name, d.العدد]),
      [],
      ["توزيع الطلبات حسب الشعبة", "العدد"],
      ...divisionChartData.map((d) => [d.name, d.الطلبات]),
      [],
      ["أكثر الاستفسارات تكراراً (مجهولة الهوية)", "الوحدة", "التكرار"],
      ...topQuestions.map((q) => [q.question, q.module, q.count]),
    ];
    downloadCsv(`syndicate-radar-${todayCairoIso()}.csv`, rows);
  };

  return (
    <AppShell
      title="الرادار التحليلي والتقارير"
      subtitle="تحليل استخدام الخدمات ومؤشرات الذكاء الاصطناعي (مجهولة الهوية) مع قابلية الطباعة والتصدير"
      headerAction={
        <div className="no-print flex items-center gap-1.5 sm:gap-gutter-xs">
          <button
            type="button"
            onClick={handleExportCsv}
            aria-label="تصدير CSV"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 font-label text-label-md text-on-surface hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint sm:min-h-10 sm:px-gutter-md"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              download
            </span>
            <span className="hidden sm:inline">تصدير CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="طباعة التقرير"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-2.5 font-label text-label-md text-on-primary hover:bg-primary-container sm:min-h-10 sm:px-gutter-md"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              print
            </span>
            <span className="hidden sm:inline">طباعة التقرير</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-gutter-lg font-body text-on-surface">
        {/* Print Header */}
        <div className="hidden border-b border-outline-variant pb-gutter-sm print:block">
          <h2 className="font-headline text-title-lg">
            تقرير الرادار التحليلي — نقابة المهندسين بالبحيرة
          </h2>
          <p className="font-label text-label-md text-on-surface-variant">
            تاريخ التقرير: {todayCairoIso()} • جميع المؤشرات مجهولة الهوية
          </p>
        </div>

        {/* KPI Row */}
        <section className="grid grid-cols-2 gap-gutter-md xl:grid-cols-4">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">الطلبات المرسلة</p>
            <p className="tabular-nums mt-1 font-headline text-headline-lg text-primary">
              {kpis.total}
            </p>
            <p className="mt-1 font-label text-[11px] text-on-surface-variant">
              {engineersCount} مهندس مسجّل
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">نسبة الإنجاز</p>
            <p className="tabular-nums mt-1 font-headline text-headline-lg text-secondary">
              {kpis.completionRate}%
            </p>
            <p className="mt-1 font-label text-[11px] text-on-surface-variant">
              {kpis.issued} طلب معتمد وصادر
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">متوسط زمن المعالجة</p>
            <p className="tabular-nums mt-1 font-headline text-headline-lg text-on-surface">
              {kpis.avgHours === "—" ? "—" : `${kpis.avgHours} س`}
            </p>
            <p className="mt-1 font-label text-[11px] text-on-surface-variant">
              من الإرسال حتى القرار / الإصدار
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">تفاعلات الذكاء الاصطناعي</p>
            <p className="tabular-nums mt-1 font-headline text-headline-lg text-primary">
              {kpis.aiCount}
            </p>
            <p className="mt-1 font-label text-[11px] text-on-surface-variant">
              {complaintsCount} شكوى ومقترح مسجل
            </p>
          </div>
        </section>

        {loading ? (
          <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-20 shadow-sm">
            <span className="material-symbols-outlined animate-spin text-headline-md text-primary" aria-hidden="true">
              progress_activity
            </span>
          </div>
        ) : (
          <>
            {/* Charts Row 1 */}
            <div className="grid gap-gutter-lg lg:grid-cols-12">
              <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm lg:col-span-7">
                <h2 className="mb-gutter-md font-headline text-title-lg text-on-surface">
                  أكثر الخدمات طلباً
                </h2>
                {serviceChartData.length === 0 ? (
                  <p className="py-12 text-center text-on-surface-variant">لا توجد بيانات كافية بعد.</p>
                ) : (
                  <div className="h-72 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={serviceChartData} margin={{ top: 8, right: 16, left: 0, bottom: 24 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#C4C5D7" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#434655" }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#434655" }} />
                        <Tooltip />
                        <Bar dataKey="العدد" fill="#0037B0" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm lg:col-span-5">
                <h2 className="mb-gutter-md font-headline text-title-lg text-on-surface">
                  توزيع حالات الطلبات
                </h2>
                {statusChartData.length === 0 ? (
                  <p className="py-12 text-center text-on-surface-variant">لا توجد طلبات بعد.</p>
                ) : (
                  <div className="h-72 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={statusChartData}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="45%"
                          outerRadius={80}
                          label
                        >
                          {statusChartData.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>
            </div>

            {/* Charts Row 2 */}
            <div className="grid gap-gutter-lg lg:grid-cols-12">
              <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm lg:col-span-6">
                <h2 className="mb-gutter-md font-headline text-title-lg text-on-surface">
                  توزيع الطلبات حسب الشعبة الهندسية
                </h2>
                {divisionChartData.length === 0 ? (
                  <p className="py-12 text-center text-on-surface-variant">لا توجد بيانات كافية بعد.</p>
                ) : (
                  <div className="h-64 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={divisionChartData} margin={{ top: 8, right: 16, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#C4C5D7" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#434655" }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#434655" }} />
                        <Tooltip />
                        <Bar dataKey="الطلبات" fill="#006C4A" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm lg:col-span-6">
                <h2 className="mb-gutter-md font-headline text-title-lg text-on-surface">
                  استخدام وحدات الذكاء الاصطناعي
                </h2>
                {aiModuleChartData.length === 0 ? (
                  <p className="py-12 text-center text-on-surface-variant">لا توجد تفاعلات ذكاء اصطناعي بعد.</p>
                ) : (
                  <div className="h-64 w-full" dir="ltr">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={aiModuleChartData} margin={{ top: 8, right: 16, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#C4C5D7" />
                        <XAxis dataKey="name" tick={{ fontSize: 10, fill: "#434655" }} />
                        <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#434655" }} />
                        <Tooltip />
                        <Bar dataKey="الاستخدام" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </section>
            </div>

            {/* Top Anonymized AI Queries */}
            <section className="overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-outline-variant p-gutter-lg">
                <div>
                  <h2 className="font-headline text-title-lg text-on-surface">
                    أبرز استفسارات المهندسين في الذكاء الاصطناعي
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    تحليل مجهول الهوية يساعد النقابة على اكتشاف الأسئلة المتكررة وتحسين الخدمات.
                  </p>
                </div>
                <span className="rounded-full bg-secondary-container px-gutter-md py-1 font-label text-label-sm text-on-secondary-container">
                  مجهول الهوية بالكامل
                </span>
              </div>
              {topQuestions.length === 0 ? (
                <p className="p-gutter-lg text-center text-on-surface-variant">
                  لا توجد استفسارات مسجّلة حتى الآن.
                </p>
              ) : (
                <>
                  <ul className="divide-y divide-outline-variant/60 md:hidden">
                    {topQuestions.map((item) => (
                      <li key={item.question} className="flex items-start justify-between gap-3 p-4">
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-on-surface">{item.question}</p>
                          <span className="mt-1.5 inline-block rounded-full bg-primary-tint px-2.5 py-0.5 font-label text-[11px] text-on-primary-tint">
                            {item.module}
                          </span>
                        </div>
                        <span className="tabular-nums shrink-0 rounded-lg bg-surface-container-low px-2.5 py-1 font-headline text-sm font-bold text-primary">
                          {item.count}
                        </span>
                      </li>
                    ))}
                  </ul>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[600px] border-collapse text-right font-body text-body-md">
                      <thead className="border-b border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant">
                        <tr>
                          <th className="px-gutter-lg py-gutter-sm font-semibold">الاستفسار</th>
                          <th className="px-gutter-md py-gutter-sm font-semibold">الوحدة</th>
                          <th className="px-gutter-md py-gutter-sm font-semibold">التكرار</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-outline-variant/60">
                        {topQuestions.map((item) => (
                          <tr key={item.question} className="hover:bg-surface-container-low/40">
                            <td className="px-gutter-lg py-gutter-sm text-on-surface">{item.question}</td>
                            <td className="px-gutter-md py-gutter-sm">
                              <span className="rounded-full bg-primary-tint px-2.5 py-0.5 font-label text-label-sm text-on-primary-tint">
                                {item.module}
                              </span>
                            </td>
                            <td className="tabular-nums px-gutter-md py-gutter-sm font-bold text-primary">
                              {item.count}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
