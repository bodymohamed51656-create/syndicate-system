import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell";
import DigitalSyndicateCard from "../components/ui/DigitalSyndicateCard";
import ModalDialog from "../components/ui/ModalDialog";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  isEventRegistrable,
  subscribeMyEventRegistrations,
} from "../services/eventRegistrationsService";
import { subscribePublishedNews } from "../services/newsService";
import { subscribeActiveOffers } from "../services/offersService";
import { subscribePublishedOpportunities } from "../services/opportunitiesService";
import {
  REQUEST_STATUS_META,
  subscribeMyRequests,
} from "../services/requestsService";
import { subscribeMyTreasurySlots } from "../services/treasuryService";
import { todayCairoIso } from "../utils/date";
import { readOfflineCache, writeOfflineCache } from "../utils/offlineCache";

const ACTIVE_STATUSES = new Set(["pending_review", "needs_info", "awaiting_payment"]);

const STATUS_BADGE_STYLES = {
  draft: "bg-surface-container text-on-surface-variant",
  pending_review: "bg-primary-tint text-on-primary-tint",
  needs_info: "bg-tertiary-container text-on-tertiary-container",
  awaiting_payment: "bg-tertiary-container text-on-tertiary-container",
  issued: "bg-secondary-container text-on-secondary-container",
  rejected: "bg-error-container text-on-error-container",
};

const PULSE_TABS = [
  { id: "news", label: "الأخبار", to: "/engineer/news", allLabel: "عرض جميع الأخبار والفعاليات" },
  { id: "offers", label: "العروض", to: "/engineer/offers", allLabel: "عرض جميع العروض الطبية" },
  {
    id: "opportunities",
    label: "الوظائف",
    to: "/engineer/opportunities",
    allLabel: "عرض جميع الوظائف والتدريب",
  },
];

function getSubscriptionMeta(profile) {
  const today = todayCairoIso();
  const rawExpiry = String(profile?.subscriptionExpiry || "").trim();
  const hasRealExpiry = Boolean(rawExpiry && rawExpiry !== "—");
  const isFlagActive = profile?.subscriptionStatus === "active";
  const isNotExpired = !hasRealExpiry || rawExpiry >= today;
  const active = isFlagActive && isNotExpired;

  if (active) {
    return {
      active: true,
      label: "موثّق وسارٍ",
      detail: hasRealExpiry ? rawExpiry : "مفعّل",
      badgeCls: "bg-secondary-container text-on-secondary-container",
    };
  }

  return {
    active: false,
    label: profile?.verifiedBySyndicate ? "موثّق" : hasRealExpiry ? "اشتراك منتهي" : "قيد التوثيق",
    detail: hasRealExpiry ? rawExpiry : "يتطلب التجديد",
    badgeCls: "bg-surface-container-lowest/20 text-on-primary border border-on-primary/25",
  };
}

function getRequestStepSummary(status, isFree = false) {
  const total = isFree ? 3 : 4;
  switch (status) {
    case "draft":
      return { step: 1, total, note: "مسودة محفوظة — جاهزة للإرسال" };
    case "pending_review":
      return {
        step: 2,
        total,
        note: isFree ? "قيد مراجعة وموافقة الإدارة" : "قيد المراجعة الفنية والإدارية",
      };
    case "needs_info":
      return { step: 2, total, note: "مطلوب استكمال مرفق أو ملاحظة" };
    case "awaiting_payment":
      return {
        step: isFree ? 2 : 3,
        total,
        note: isFree ? "بانتظار الاعتماد النهائي" : "معتمد مبدئياً — احجز موعد الخزينة",
      };
    case "issued":
      return {
        step: total,
        total,
        note: isFree ? "تمت الموافقة والاعتماد" : "تم الإصدار والاعتماد برمز QR",
      };
    case "rejected":
      return { step: 2, total, note: "تم رفض الطلب — راجع ملاحظة المراجع" };
    default:
      return { step: 2, total, note: "قيد المتابعة" };
  }
}

export default function EngineerHome() {
  const { user, profile } = useAuth();
  const toast = useToast();

  const [requests, setRequests] = useState(() =>
    user?.uid ? readOfflineCache(`engineer_requests_${user.uid}`, []) : []
  );
  const [slots, setSlots] = useState(() =>
    user?.uid ? readOfflineCache(`engineer_slots_${user.uid}`, []) : []
  );
  const [eventRegsMap, setEventRegsMap] = useState({});
  const [newsItems, setNewsItems] = useState([]);
  const [offersItems, setOffersItems] = useState([]);
  const [jobsItems, setJobsItems] = useState([]);
  const [pulseLoaded, setPulseLoaded] = useState({ news: false, offers: false, jobs: false });
  const [pulseTab, setPulseTab] = useState("news");
  const [qrModalOpen, setQrModalOpen] = useState(false);

  useEffect(() => {
    const today = todayCairoIso();

    const unsubNews = subscribePublishedNews(
      (list) => {
        setNewsItems(Array.isArray(list) ? list.slice(0, 3) : []);
        setPulseLoaded((prev) => ({ ...prev, news: true }));
      },
      () => setPulseLoaded((prev) => ({ ...prev, news: true }))
    );

    const unsubOffers = subscribeActiveOffers(
      (list) => {
        setOffersItems(Array.isArray(list) ? list.slice(0, 3) : []);
        setPulseLoaded((prev) => ({ ...prev, offers: true }));
      },
      () => setPulseLoaded((prev) => ({ ...prev, offers: true }))
    );

    const unsubJobs = subscribePublishedOpportunities(
      (list) => {
        const active = (Array.isArray(list) ? list : [])
          .filter((item) => !item.deadline || item.deadline >= today)
          .slice(0, 3);
        setJobsItems(active);
        setPulseLoaded((prev) => ({ ...prev, jobs: true }));
      },
      () => setPulseLoaded((prev) => ({ ...prev, jobs: true }))
    );

    if (!user?.uid) {
      return () => {
        unsubNews();
        unsubOffers();
        unsubJobs();
      };
    }

    const unsubRequests = subscribeMyRequests(
      user.uid,
      (list) => {
        setRequests(list);
        writeOfflineCache(`engineer_requests_${user.uid}`, list);
      },
      () => {}
    );

    const unsubSlots = subscribeMyTreasurySlots(
      user.uid,
      (list) => {
        setSlots(list);
        writeOfflineCache(`engineer_slots_${user.uid}`, list);
      },
      () => {}
    );

    const unsubEvents = subscribeMyEventRegistrations(
      user.uid,
      setEventRegsMap,
      () => setEventRegsMap({})
    );

    return () => {
      unsubNews();
      unsubOffers();
      unsubJobs();
      unsubRequests();
      unsubSlots();
      unsubEvents();
    };
  }, [user?.uid]);

  const metrics = useMemo(() => {
    let activeCount = 0;
    let issuedCount = 0;
    requests.forEach((req) => {
      if (ACTIVE_STATUSES.has(req.status)) activeCount += 1;
      if (req.status === "issued") issuedCount += 1;
    });
    const registeredEventsCount = Object.keys(eventRegsMap || {}).length;
    return { activeCount, issuedCount, registeredEventsCount };
  }, [requests, eventRegsMap]);

  const priorityRequests = useMemo(() => {
    const priorityOrder = {
      needs_info: 0,
      awaiting_payment: 1,
      pending_review: 2,
      draft: 3,
    };

    return requests
      .filter((r) => ACTIVE_STATUSES.has(r.status) || r.status === "draft")
      .sort((a, b) => {
        const diff = (priorityOrder[a.status] ?? 9) - (priorityOrder[b.status] ?? 9);
        if (diff !== 0) return diff;
        return (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || "");
      })
      .slice(0, 2);
  }, [requests]);

  const latestIssuedRequest = useMemo(
    () => requests.find((r) => r.status === "issued") || null,
    [requests]
  );

  const upcomingSlot = useMemo(() => {
    const booked = slots
      .filter((s) => s.status === "booked")
      .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
    return booked[0] || null;
  }, [slots]);

  const cardCertCode = useMemo(() => {
    if (profile?.cardCertCode) return profile.cardCertCode;
    const latestIssued = requests.find((r) => r.status === "issued" && r.certCode);
    return latestIssued?.certCode || "";
  }, [profile, requests]);

  const subMeta = useMemo(() => getSubscriptionMeta(profile), [profile]);
  const engineerName = profile?.fullName || user?.displayName || "مهندس";
  const isVerified = Boolean(profile?.verifiedBySyndicate) || subMeta.active;
  const verifyPath = cardCertCode ? `/verify/${encodeURIComponent(cardCertCode)}` : "/verify";

  const activePulseMeta = PULSE_TABS.find((t) => t.id === pulseTab) || PULSE_TABS[0];
  const isCurrentPulseLoading =
    (pulseTab === "news" && !pulseLoaded.news) ||
    (pulseTab === "offers" && !pulseLoaded.offers) ||
    (pulseTab === "opportunities" && !pulseLoaded.jobs);

  const handleCopyCode = async (codeToCopy = cardCertCode) => {
    if (!codeToCopy) return;
    try {
      await navigator.clipboard.writeText(codeToCopy);
      toast.success(`تم نسخ كود التحقق الرقمي ${codeToCopy}`);
    } catch {
      toast.warning(`كود التحقق هو: ${codeToCopy}`);
    }
  };

  return (
    <AppShell
      title="الرئيسية"
      subtitle={`بوابة المهندس — ${profile?.division || "العضوية"} / ${profile?.branch || "نقابة البحيرة"}`}
    >
      <div className="flex flex-col gap-5 font-body text-on-surface">
        {/* Band 1: Asymmetric 5 / 7 Minimal Workspace — Digital Member Card + KPIs & Actions */}
        <section
          aria-label="بطاقة العضوية وملخص الحساب"
          className="grid grid-cols-1 gap-4 lg:grid-cols-12"
        >
          {/* Right (5 cols): Compact Syndicate Credential Card */}
          <article className="flex flex-col justify-between gap-5 rounded-2xl bg-gradient-to-br from-on-primary-tint via-primary to-primary-container p-5 text-on-primary shadow-sm lg:col-span-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-on-primary-container">
                نقابة المهندسين الفرعية بالبحيرة
              </span>
              <span
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 font-label text-xs font-bold ${subMeta.badgeCls}`}
              >
                <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                  {subMeta.active || profile?.verifiedBySyndicate ? "verified" : "schedule"}
                </span>
                <span>{subMeta.label}</span>
              </span>
            </div>

            <div className="min-w-0">
              <h2 className="truncate font-headline text-title-lg font-extrabold text-on-primary sm:text-headline-sm">
                {engineerName}
              </h2>
              <p className="mt-1 truncate font-body text-label-md text-on-primary-container">
                {profile?.division || "مهندس مسجل"} • {profile?.branch || "دمنهور"}
              </p>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-3 border-t border-on-primary/15 pt-4">
              <div className="flex items-center gap-5">
                <div>
                  <span className="block font-label text-[11px] text-on-primary-container">
                    رقم القيد النقابي
                  </span>
                  <span
                    dir="ltr"
                    className="tabular-nums mt-0.5 block font-mono text-title-md font-bold tracking-wider text-on-primary"
                  >
                    {profile?.syndicateId || "—"}
                  </span>
                </div>
                <div className="border-r border-on-primary/20 pr-4">
                  <span className="block font-label text-[11px] text-on-primary-container">
                    صالح حتى
                  </span>
                  <span
                    dir="ltr"
                    className="tabular-nums mt-0.5 block font-mono text-body-md font-semibold text-on-primary"
                  >
                    {subMeta.detail}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-surface-container-lowest px-3.5 py-2 font-label text-label-md font-bold text-on-primary-tint transition-colors duration-state-change hover:bg-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-primary"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  qr_code_2
                </span>
                <span>بطاقة QR</span>
              </button>
            </div>
          </article>

          {/* Left (7 cols): Calm KPI Summary + 4 Direct Actions */}
          <div className="flex flex-col justify-between gap-5 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm lg:col-span-7 sm:p-6">
            <div>
              <h2 className="font-headline text-title-md text-on-surface">ملخص حسابك اليوم</h2>
              <div className="mt-3 grid grid-cols-3 gap-2.5 sm:gap-3">
                <Link
                  to="/engineer/requests"
                  className="group rounded-xl border border-outline-variant/70 bg-surface p-3 text-center transition-colors hover:border-primary/50 hover:bg-primary-tint/30 sm:p-3.5"
                >
                  <span className="tabular-nums block font-headline text-headline-sm font-extrabold text-primary sm:text-headline-md">
                    {metrics.activeCount}
                  </span>
                  <span className="mt-1 block font-label text-[11.5px] font-semibold text-on-surface-variant group-hover:text-on-surface sm:text-label-md">
                    طلب قيد المتابعة
                  </span>
                </Link>

                <Link
                  to="/engineer/requests"
                  className="group rounded-xl border border-outline-variant/70 bg-surface p-3 text-center transition-colors hover:border-secondary/50 hover:bg-secondary-container/30 sm:p-3.5"
                >
                  <span className="tabular-nums block font-headline text-headline-sm font-extrabold text-secondary sm:text-headline-md">
                    {metrics.issuedCount}
                  </span>
                  <span className="mt-1 block font-label text-[11.5px] font-semibold text-on-surface-variant group-hover:text-on-surface sm:text-label-md">
                    شهادات صادرة
                  </span>
                </Link>

                <Link
                  to="/engineer/news"
                  className="group rounded-xl border border-outline-variant/70 bg-surface p-3 text-center transition-colors hover:border-primary/50 hover:bg-primary-tint/30 sm:p-3.5"
                >
                  <span className="tabular-nums block font-headline text-headline-sm font-extrabold text-on-surface sm:text-headline-md">
                    {metrics.registeredEventsCount}
                  </span>
                  <span className="mt-1 block font-label text-[11.5px] font-semibold text-on-surface-variant group-hover:text-on-surface sm:text-label-md">
                    فعاليات محجوزة
                  </span>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <Link
                to="/engineer/new"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  post_add
                </span>
                <span>تقديم طلب جديد</span>
              </Link>

              <Link
                to="/engineer/assistant"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-primary-tint px-4 py-2.5 font-label text-label-lg font-bold text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary"
              >
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                  smart_toy
                </span>
                <span>نقيبي الذكي</span>
              </Link>

              <Link
                to="/engineer/requests"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2.5 font-label text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary hover:text-primary"
              >
                <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                  assignment
                </span>
                <span>متابعة طلباتي</span>
              </Link>

              <Link
                to="/engineer/complaints"
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest px-4 py-2.5 font-label text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary hover:text-primary"
              >
                <span className="material-symbols-outlined text-[20px] text-primary" aria-hidden="true">
                  chat_bubble_outline
                </span>
                <span>الشكاوى والمقترحات</span>
              </Link>
            </div>
          </div>
        </section>

        {/* Band 2: Clean 2-Column Split — Requests & Treasury Updates + Tabbed Syndicate Pulse */}
        <section className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          {/* Right: My Latest Requests & Treasury Updates */}
          <article
            id="active-request"
            aria-label="آخر تحديثات طلباتك ومواعيدك"
            className="flex flex-col gap-4 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6"
          >
            <header className="flex items-center justify-between gap-2 border-b border-surface-container pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-tint text-on-primary-tint">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    assignment_turned_in
                  </span>
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">
                  آخر تحديثات طلباتك
                </h2>
              </div>
              <Link
                to="/engineer/requests"
                className="inline-flex items-center gap-1 font-label text-label-md font-bold text-primary hover:underline"
              >
                <span>عرض الكل</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_back
                </span>
              </Link>
            </header>

            {priorityRequests.length === 0 && !upcomingSlot && !latestIssuedRequest ? (
              <div className="flex flex-col items-center gap-3 rounded-xl bg-surface px-4 py-8 text-center">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-tint text-on-primary-tint">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    receipt_long
                  </span>
                </span>
                <p className="font-title text-title-md text-on-surface">
                  لا توجد طلبات مسجلة حتى الآن
                </p>
                <p className="max-w-xs font-body text-label-md leading-relaxed text-on-surface-variant">
                  قدّم أول طلب إلكتروني من قسم «طلب جديد» لمتابعة مراحله ومواعيد الخزينة من هنا.
                </p>
                <Link
                  to="/engineer/new"
                  className="mt-1 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 font-label text-label-md text-on-primary transition-colors hover:bg-primary-container"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    post_add
                  </span>
                  <span>ابدأ أول طلب</span>
                </Link>
              </div>
            ) : (
              <div className="flex flex-col gap-3">
                {priorityRequests.map((req) => {
                  const isFree = Number(req.fee || 0) <= 0;
                  const st = REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.pending_review;
                  const badgeCls =
                    STATUS_BADGE_STYLES[req.status] || "bg-surface-container text-on-surface-variant";
                  const stepInfo = getRequestStepSummary(req.status, isFree);
                  const refCode = req.referenceCode || req.id.slice(-6).toUpperCase();
                  const actionLink =
                    req.status === "needs_info" || req.status === "draft"
                      ? `/engineer/new?edit=${req.id}`
                      : "/engineer/requests";
                  const actionLabel =
                    req.status === "needs_info"
                      ? "استكمال المرفقات"
                      : req.status === "awaiting_payment" && !isFree
                      ? "حجز موعد الخزينة"
                      : req.status === "draft"
                      ? "متابعة المسودة"
                      : "التفاصيل";

                  return (
                    <div
                      key={req.id}
                      className="flex flex-col gap-2 rounded-xl border border-outline-variant/80 bg-surface p-3.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-title text-body-md font-bold text-on-surface">
                          {req.serviceTitle}
                        </h3>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold ${badgeCls}`}
                        >
                          {st.label}
                        </span>
                      </div>
                      <p className="font-body text-label-md text-on-surface-variant">
                        <span
                          dir="ltr"
                          className="tabular-nums font-mono text-label-sm font-semibold text-on-surface"
                        >
                          {refCode}
                        </span>{" "}
                        • {stepInfo.note}
                      </p>
                      <div className="flex items-center justify-between gap-2 border-t border-outline-variant/40 pt-2">
                        <span className="tabular-nums font-label text-[11px] text-on-surface-variant">
                          المرحلة {stepInfo.step} من {stepInfo.total}
                        </span>
                        <Link
                          to={actionLink}
                          className="inline-flex items-center gap-1 font-label text-label-sm font-bold text-primary hover:underline"
                        >
                          <span>{actionLabel}</span>
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            arrow_back
                          </span>
                        </Link>
                      </div>
                    </div>
                  );
                })}

                {upcomingSlot && (
                  <div className="flex flex-col gap-1.5 rounded-xl border border-primary/25 bg-primary-tint/45 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-title text-body-md font-bold text-on-primary-tint">
                        موعد الخزينة القادم
                      </h3>
                      <span
                        dir="ltr"
                        className="tabular-nums rounded-md bg-primary px-2 py-0.5 font-mono text-[11px] font-bold text-on-primary"
                      >
                        {upcomingSlot.ticketCode}
                      </span>
                    </div>
                    <p className="font-body text-label-md text-on-surface">
                      <span dir="ltr" className="tabular-nums font-semibold">
                        {upcomingSlot.date}
                      </span>{" "}
                      • {upcomingSlot.timeSlot}
                    </p>
                  </div>
                )}

                {latestIssuedRequest && (
                  <div className="flex flex-col gap-1.5 rounded-xl border border-secondary/30 bg-secondary-container/35 p-3.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-title text-body-md font-bold text-on-secondary-container">
                        {latestIssuedRequest.serviceTitle}
                      </h3>
                      <span className="shrink-0 rounded-full bg-secondary-container px-2.5 py-0.5 font-label text-[11px] font-semibold text-on-secondary-container">
                        صادرة بـ QR
                      </span>
                    </div>
                    <p className="font-body text-label-md text-on-surface-variant">
                      {latestIssuedRequest.certCode ? (
                        <>
                          كود التحقق:{" "}
                          <span
                            dir="ltr"
                            className="tabular-nums font-mono text-label-sm font-bold text-on-surface"
                          >
                            {latestIssuedRequest.certCode}
                          </span>
                        </>
                      ) : (
                        "جاهزة للعرض والطباعة من سجل الطلبات"
                      )}
                    </p>
                    {latestIssuedRequest.certCode && (
                      <div className="mt-0.5 flex items-center gap-4">
                        <Link
                          to={`/verify/${encodeURIComponent(latestIssuedRequest.certCode)}`}
                          className="font-label text-label-sm font-bold text-secondary hover:underline"
                        >
                          فتح الشهادة
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleCopyCode(latestIssuedRequest.certCode)}
                          className="font-label text-label-sm font-semibold text-on-surface-variant hover:text-primary"
                        >
                          نسخ الكود
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </article>

          {/* Left: Tabbed Syndicate Pulse (News / Offers / Jobs) */}
          <article
            aria-label="نبض النقابة"
            className="flex flex-col gap-4 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:p-6"
          >
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-surface-container pb-3">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-tint text-on-primary-tint">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    campaign
                  </span>
                </span>
                <h2 className="font-headline text-title-lg text-on-surface">نبض النقابة</h2>
              </div>

              <div
                role="tablist"
                aria-label="أقسام نبض النقابة"
                className="inline-flex rounded-xl border border-outline-variant bg-surface-container p-0.5"
              >
                {PULSE_TABS.map((t) => {
                  const active = pulseTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setPulseTab(t.id)}
                      className={`min-h-[34px] rounded-lg px-3 py-1 font-label text-xs font-bold transition-colors ${
                        active
                          ? "bg-surface-container-lowest text-primary shadow-sm"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </header>

            {isCurrentPulseLoading ? (
              <div className="flex flex-col gap-2.5" role="status" aria-busy="true">
                {[0, 1, 2].map((idx) => (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-3 rounded-xl border border-outline-variant/60 bg-surface p-3.5"
                  >
                    <div className="flex flex-1 flex-col gap-1.5">
                      <div className="skeleton-shimmer h-4 w-3/4 rounded" />
                      <div className="skeleton-shimmer h-3 w-1/2 rounded" />
                    </div>
                    <div className="skeleton-shimmer h-6 w-14 rounded-md" />
                  </div>
                ))}
              </div>
            ) : pulseTab === "news" ? (
              newsItems.length === 0 ? (
                <p className="rounded-xl bg-surface py-8 text-center font-label text-label-md text-on-surface-variant">
                  لا توجد أخبار أو فعاليات منشورة حالياً.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {newsItems.map((item) => {
                    const registrable = isEventRegistrable(item);
                    const isBooked = Boolean(eventRegsMap[item.id]);
                    const dateLabel = (item.eventDate || item.publishedAt || item.createdAt || "").slice(0, 10);
                    return (
                      <Link
                        key={item.id}
                        to="/engineer/news"
                        className="group flex items-center justify-between gap-3 rounded-xl border border-outline-variant/70 bg-surface p-3.5 transition-colors hover:border-primary/50 hover:bg-primary-tint/25"
                      >
                        <div className="min-w-0">
                          <h3 className="truncate font-title text-body-md font-bold text-on-surface group-hover:text-primary">
                            {item.title}
                          </h3>
                          <p className="mt-0.5 flex flex-wrap items-center gap-1.5 font-label text-label-sm text-on-surface-variant">
                            <span>{item.category || "خبر نقابي"}</span>
                            {dateLabel && (
                              <>
                                <span aria-hidden="true">•</span>
                                <span dir="ltr" className="tabular-nums font-mono">
                                  {dateLabel}
                                </span>
                              </>
                            )}
                            {isBooked ? (
                              <span className="rounded-full bg-secondary-container px-2 py-0.5 text-[10.5px] font-bold text-on-secondary-container">
                                مسجّل
                              </span>
                            ) : registrable ? (
                              <span className="rounded-full bg-primary-tint px-2 py-0.5 text-[10.5px] font-bold text-on-primary-tint">
                                تسجيل متاح
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <span
                          className="material-symbols-outlined shrink-0 text-[18px] text-primary"
                          aria-hidden="true"
                        >
                          arrow_back
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )
            ) : pulseTab === "offers" ? (
              offersItems.length === 0 ? (
                <p className="rounded-xl bg-surface py-8 text-center font-label text-label-md text-on-surface-variant">
                  لا توجد عروض طبية أو خصومات سارية حالياً.
                </p>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {offersItems.map((offer) => (
                    <Link
                      key={offer.id}
                      to="/engineer/offers"
                      className="group flex items-center justify-between gap-3 rounded-xl border border-outline-variant/70 bg-surface p-3.5 transition-colors hover:border-primary/50 hover:bg-primary-tint/25"
                    >
                      <div className="min-w-0">
                        <h3 className="truncate font-title text-body-md font-bold text-on-surface group-hover:text-primary">
                          {offer.providerName || offer.offerTitle}
                        </h3>
                        <p className="mt-0.5 truncate font-label text-label-sm text-on-surface-variant">
                          {offer.offerTitle || offer.category || "عرض نقابي"}
                        </p>
                      </div>
                      {offer.discountText ? (
                        <span className="shrink-0 rounded-full bg-secondary-container px-2.5 py-1 font-label text-xs font-bold text-on-secondary-container">
                          {offer.discountText}
                        </span>
                      ) : (
                        <span
                          className="material-symbols-outlined shrink-0 text-[18px] text-primary"
                          aria-hidden="true"
                        >
                          arrow_back
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              )
            ) : jobsItems.length === 0 ? (
              <p className="rounded-xl bg-surface py-8 text-center font-label text-label-md text-on-surface-variant">
                لا توجد فرص عمل أو تدريب منشورة حالياً.
              </p>
            ) : (
              <div className="flex flex-col gap-2.5">
                {jobsItems.map((job) => (
                  <Link
                    key={job.id}
                    to="/engineer/opportunities"
                    className="group flex items-center justify-between gap-3 rounded-xl border border-outline-variant/70 bg-surface p-3.5 transition-colors hover:border-primary/50 hover:bg-primary-tint/25"
                  >
                    <div className="min-w-0">
                      <h3 className="truncate font-title text-body-md font-bold text-on-surface group-hover:text-primary">
                        {job.title}
                      </h3>
                      <p className="mt-0.5 truncate font-label text-label-sm text-on-surface-variant">
                        {job.organization || "جهة معتمدة"}
                        {job.specialization ? ` • ${job.specialization}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-primary-tint px-2.5 py-0.5 font-label text-[11px] font-bold text-on-primary-tint">
                      {job.type === "training" ? "تدريب" : "وظيفة"}
                    </span>
                  </Link>
                ))}
              </div>
            )}

            <Link
              to={activePulseMeta.to}
              className="mt-auto inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-outline-variant bg-surface px-4 py-2 font-label text-label-md font-bold text-primary transition-colors hover:border-primary hover:bg-primary-tint/40"
            >
              <span>{activePulseMeta.allLabel}</span>
              <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                arrow_back
              </span>
            </Link>
          </article>
        </section>
      </div>

      {/* Interactive Flip Digital Syndicate ID & QR Modal */}
      <ModalDialog
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="الكارنيه الرقمي التفاعلي والتحقق بـ QR"
        subtitle="اقلب البطاقة بين الوجه الرسمي للعضوية ورمز المسح السريع في النقابة أو الجهات المتعاقدة"
        size="md"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-gutter-sm">
            <Link
              to={verifyPath}
              onClick={() => setQrModalOpen(false)}
              className="inline-flex items-center gap-1.5 rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-2 font-label text-label-md text-on-surface transition-colors hover:border-primary hover:text-primary"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                verified_user
              </span>
              <span>فتح صفحة التحقق العام</span>
            </Link>
            <button
              type="button"
              onClick={() => setQrModalOpen(false)}
              className="rounded-md bg-primary px-5 py-2 font-label text-label-md text-on-primary transition-colors hover:bg-primary-container"
            >
              إغلاق
            </button>
          </div>
        }
      >
        <div className="py-1">
          <DigitalSyndicateCard
            profile={profile}
            fullName={engineerName}
            cardCertCode={cardCertCode}
            isActive={subMeta.active}
            isVerified={isVerified}
            expiryText={subMeta.detail}
            defaultFlipped={Boolean(cardCertCode)}
            onNavigateVerify={() => setQrModalOpen(false)}
          />
        </div>
      </ModalDialog>
    </AppShell>
  );
}
