import { useEffect, useMemo, useState } from "react";
import {
  Briefcase,
  Building2,
  Calendar,
  ExternalLink,
  GraduationCap,
  MapPin,
  Search,
} from "lucide-react";
import AppShell from "../components/AppShell";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { CardsSkeletonGrid } from "../components/ui/SkeletonLoaders";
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
      <div className="flex flex-col gap-5 font-['IBM_Plex_Sans_Arabic',sans-serif] text-[#1A1B23]">
        <FeedbackBanner
          type="info"
          message="سياسة التحقق والاعتماد: تتم مراجعة الإعلانات واعتمادها قبل النشر وفق سياسة نقابة المهندسين بالبحيرة، ويُرجى مراجعة تفاصيل التعاقد أو التدريب مباشرةً مع جهة العمل قبل التقديم."
        />

        {/* Filters */}
        <div className="grid gap-3 rounded-2xl border border-[#DCDDF0] bg-white p-3.5 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)] md:grid-cols-12">
          <div className="relative md:col-span-6">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5D70]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث بالمسمى الوظيفي، جهة العمل، أو المهارات..."
              className="w-full rounded-xl border border-[#DCDDF0] bg-[#FAF8FF] py-2.5 pl-3.5 pr-10 text-sm text-[#1A1B23] outline-none transition-colors focus:border-[#0037B0] focus:bg-white focus:ring-2 focus:ring-[#EFEFFF]"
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
                className={`flex-1 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors ${
                  typeFilter === t.value
                    ? "bg-[#0037B0] text-white shadow-sm"
                    : "bg-[#F3F2FE] text-[#3B3E4D] hover:bg-[#E4E7FF] hover:text-[#002682]"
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
              className="w-full rounded-xl border border-[#DCDDF0] bg-[#FAF8FF] px-3 py-2.5 text-xs font-semibold text-[#1A1B23] outline-none focus:border-[#0037B0] focus:bg-white"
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
          <CardsSkeletonGrid count={4} columns={2} />
        ) : filtered.length === 0 ? (
          <EmptyStateVisual
            icon={Briefcase}
            title="لا توجد فرص مطابقة حالياً"
            description="يتم تحديث الوظائف وفرص التدريب الهندسي فور اعتمادها من إدارة النقابة."
          />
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
                  className={`flex h-full flex-col justify-between gap-4 rounded-2xl border border-[#DCDDF0] bg-white p-5 shadow-[0_2px_12px_-6px_rgba(0,38,130,0.06)] transition-colors hover:border-[#0037B0]/50 sm:p-6 ${
                    isExpired ? "opacity-75" : ""
                  }`}
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="font-['Cairo',sans-serif] text-[18px] font-bold leading-snug text-[#1A1B23]">
                        {item.title}
                      </h2>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11.5px] font-semibold ${
                          isTraining
                            ? "border-[#B4E8D0] bg-[#EAFBF3] text-[#005238]"
                            : "border-[#C4CEFF] bg-[#EFEFFF] text-[#002682]"
                        }`}
                      >
                        {isTraining ? (
                          <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isTraining ? "فرصة تدريب" : "وظيفة"}</span>
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#434655]">
                      <span className="inline-flex items-center gap-1.5">
                        <Building2 className="h-3.5 w-3.5 text-[#0037B0]" aria-hidden="true" />
                        <span>{org}</span>
                      </span>
                      <span className="font-semibold text-[#0037B0]">{spec}</span>
                      {item.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-[#5A5D70]" aria-hidden="true" />
                          <span>{item.location}</span>
                        </span>
                      )}
                      {isExpired ? (
                        <span className="rounded-full border border-[#F5C2C7] bg-[#FFF2F3] px-2.5 py-0.5 text-[11px] font-semibold text-[#9F1239]">
                          انتهى موعد التقديم
                        </span>
                      ) : (
                        deadline && (
                          <span className="inline-flex items-center gap-1 text-[#434655]">
                            <Calendar className="h-3.5 w-3.5 text-[#5A5D70]" aria-hidden="true" />
                            <span>حتى</span>
                            <span
                              dir="ltr"
                              className="tabular-nums font-['JetBrains_Mono',monospace] text-[11.5px] font-semibold text-[#1A1B23]"
                            >
                              {deadline}
                            </span>
                          </span>
                        )
                      )}
                    </div>

                    {item.requirements && (
                      <div className="rounded-xl bg-[#FAF8FF] p-3.5 text-sm leading-relaxed text-[#3B3E4D]">
                        <p className="mb-1 font-['Cairo',sans-serif] text-xs font-bold text-[#1A1B23]">
                          الشروط والمتطلبات:
                        </p>
                        <p className="whitespace-pre-line">{item.requirements}</p>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EFEFFF] pt-3.5">
                    <div className="min-w-0 text-xs text-[#434655]">
                      <span className="font-semibold text-[#1A1B23]">طريقة التقديم: </span>
                      {safeHref ? (
                        <span
                          dir="ltr"
                          className="break-all font-['JetBrains_Mono',monospace] text-[11.5px] text-[#002682]"
                        >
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
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl bg-[#0037B0] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                      >
                        <span>تقديم الآن</span>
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
