import { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  GraduationCap,
  Info,
  Loader2,
  MapPin,
  Search,
} from "lucide-react";
import AppShell from "../components/AppShell";
import { subscribeOpportunities } from "../services/opportunitiesService";
import { todayCairoIso } from "../utils/date";

const todayIso = todayCairoIso;

function getSafeHref(method = "") {
  const trimmed = method.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return `mailto:${trimmed}`;
  return null;
}

export default function OpportunitiesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [specFilter, setSpecFilter] = useState("all");

  useEffect(() => {
    const unsub = subscribeOpportunities(
      (list) => {
        const publicList = list.filter(
          (item) => !item.status || ["published", "active", "open"].includes(item.status)
        );
        setItems(publicList);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const specializations = useMemo(() => {
    const set = new Set(
      items
        .map((item) => item.specialization || item.track || item.division)
        .filter(Boolean)
    );
    return ["all", ...Array.from(set)];
  }, [items]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      const itemType = item.type === "training" ? "training" : "job";
      const spec = item.specialization || item.track || item.division || "";
      const typeOk = typeFilter === "all" || itemType === typeFilter;
      const specOk = specFilter === "all" || spec === specFilter;
      const textOk =
        !q ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.organization || item.company || "").toLowerCase().includes(q) ||
        spec.toLowerCase().includes(q) ||
        (item.requirements || "").toLowerCase().includes(q);
      return typeOk && specOk && textOk;
    });
  }, [items, queryText, typeFilter, specFilter]);

  const today = todayIso();

  return (
    <AppShell
      title="الوظائف والتدريب"
      subtitle="فرص العمل والدورات الهندسية المعتمدة للمهندسين"
    >
      <div className="space-y-5">
        {/* Syndicate Approval Policy Notice */}
        <div className="flex items-start gap-2.5 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-xs leading-relaxed text-blue-900">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" aria-hidden="true" />
          <p>
            <strong>سياسة التحقق والاعتماد:</strong> تتم مراجعة الإعلانات واعتمادها قبل النشر وفق
            سياسة نقابة المهندسين بالبحيرة، ويُرجى مراجعة تفاصيل التعاقد أو التدريب مباشرةً مع جهة
            العمل قبل التقديم.
          </p>
        </div>

        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث بالمسمى الوظيفي، جهة العمل، أو المهارات..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2 pl-3 pr-10 text-sm font-semibold outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div className="flex gap-1.5 md:col-span-3">
            {[
              { value: "all", label: "الكل" },
              { value: "job", label: "وظائف" },
              { value: "training", label: "تدريب" },
            ].map((t) => (
              <button
                key={t.value}
                type="button"
                onClick={() => setTypeFilter(t.value)}
                className={`flex-1 rounded-lg border px-2 py-2 text-xs font-bold transition ${
                  typeFilter === t.value
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="تصفية حسب التخصص"
              value={specFilter}
              onChange={(e) => setSpecFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-bold text-slate-800 outline-none focus:border-blue-600 focus:bg-white"
            >
              {specializations.map((s) => (
                <option key={s} value={s}>
                  {s === "all" ? "جميع التخصصات" : s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Cards */}
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
            <p className="mt-2 text-xs font-semibold">جاري تحميل الفرص...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <Briefcase className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-slate-800">لا توجد فرص مطابقة حالياً</p>
            <p className="mt-1 text-xs text-slate-500">
              يتم تحديث الوظائف وفرص التدريب بعد اعتمادها من لوحة الإدارة.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map((item) => {
              const isTraining = item.type === "training";
              const org = item.organization || item.company || "جهة متعاونة";
              const spec = item.specialization || item.track || item.division || "تخصص هندسي";
              const deadline = item.deadline || "";
              const isExpired = Boolean(deadline && deadline < today);
              const applyMethod = item.applyMethod || item.applyUrl || "راجع مقر النقابة للاستفسار";
              const safeHref = getSafeHref(applyMethod);

              return (
                <article
                  key={item.id}
                  className={`flex flex-col justify-between rounded-2xl border bg-white p-5 ${
                    isExpired ? "border-slate-200 opacity-75" : "border-slate-200"
                  }`}
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${
                          isTraining
                            ? "border-indigo-200 bg-indigo-50 text-indigo-700"
                            : "border-blue-200 bg-blue-50 text-blue-700"
                        }`}
                      >
                        {isTraining ? (
                          <GraduationCap className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Briefcase className="h-3 w-3" aria-hidden="true" />
                        )}
                        {isTraining ? "فرصة تدريب" : "وظيفة"}
                      </span>

                      {isExpired ? (
                        <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[10px] font-bold text-rose-700">
                          انتهى موعد التقديم
                        </span>
                      ) : (
                        deadline && (
                          <span className="tabular-nums inline-flex items-center gap-1 text-[11px] font-bold text-slate-600">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                            حتى {deadline}
                          </span>
                        )
                      )}
                    </div>

                    <h2 className="mt-3 text-base font-extrabold text-slate-900">{item.title}</h2>
                    <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-semibold text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Building2 className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        {org}
                      </span>
                      <span className="inline-flex items-center gap-1 text-blue-700">{spec}</span>
                      {item.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          {item.location}
                        </span>
                      )}
                    </div>

                    {item.requirements && (
                      <div className="mt-3 rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700">
                        <p className="mb-1 text-[11px] font-extrabold text-slate-900">
                          الشروط والمتطلبات:
                        </p>
                        <p className="whitespace-pre-line">{item.requirements}</p>
                      </div>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                    <div className="min-w-0 text-[11px] font-semibold text-slate-600">
                      <span className="font-extrabold text-slate-800">طريقة التقديم: </span>
                      {safeHref ? (
                        <span dir="ltr" className="break-all font-mono text-slate-700">
                          {applyMethod}
                        </span>
                      ) : (
                        <span>{applyMethod}</span>
                      )}
                    </div>

                    {safeHref && !isExpired && (
                      <a
                        href={safeHref}
                        target={safeHref.startsWith("http") ? "_blank" : undefined}
                        rel={safeHref.startsWith("http") ? "noreferrer" : undefined}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                      >
                        تقديم الآن
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </a>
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