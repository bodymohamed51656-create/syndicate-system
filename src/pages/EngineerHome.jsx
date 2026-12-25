import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import AppShell from "../components/AppShell";
import ModalDialog from "../components/ui/ModalDialog";
import { useAuth } from "../context/AuthContext";
import {
  REQUEST_STATUS_META,
  subscribeMyRequests,
  subscribeServices,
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

const QUICK_DESTINATIONS = [
  {
    to: "/engineer/assistant",
    label: "نقيبي الذكي",
    icon: "smart_toy",
  },
  {
    to: "/engineer/offers",
    label: "العروض الطبية",
    icon: "local_offer",
  },
  {
    to: "/engineer/library",
    label: "المكتبة والأكواد",
    icon: "menu_book",
  },
  {
    to: "/engineer/salaries",
    label: "دليل الرواتب",
    icon: "bar_chart",
  },
];

function normalizeArabic(text = "") {
  return String(text)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

function getServiceVisuals(srv) {
  const text = `${srv?.id || ""} ${srv?.category || ""} ${srv?.title || ""}`.toLowerCase();
  const iconWrap = "bg-primary-tint text-on-primary-tint";

  if (/كارنيه|كارنية|card|بدل فاقد/.test(text)) {
    return { icon: "badge", iconWrap };
  }
  if (/طب|روشت|صح|health|medical/.test(text)) {
    return { icon: "medical_services", iconWrap };
  }
  if (/اشتراك|تجديد|مالي|رسوم|سداد|renew|sub/.test(text)) {
    return { icon: "autorenew", iconWrap };
  }
  if (/شهاد[ةه]|قيد|cert/.test(text)) {
    return { icon: "workspace_premium", iconWrap };
  }
  if (/إفاد[ةه]|افاد[ةه]|خطاب|وثيق/.test(text)) {
    return { icon: "description", iconWrap };
  }
  if (/فني|ورش|تصريح|معاين|tech|workshop/.test(text)) {
    return { icon: "build", iconWrap };
  }
  if (/تحديث|بيانات|ملف|عضوي|update|profile/.test(text)) {
    return { icon: "manage_accounts", iconWrap };
  }

  return { icon: "assignment", iconWrap };
}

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
      label: "سارٍ",
      detail: hasRealExpiry ? rawExpiry : "مفعّل",
      badgeCls: "bg-secondary-container text-on-secondary-container",
    };
  }

  return {
    active: false,
    label: hasRealExpiry ? "منتهي" : "غير مفعّل",
    detail: hasRealExpiry ? rawExpiry : "يتطلب التجديد",
    badgeCls: "bg-tertiary-container text-on-tertiary-container",
  };
}

function getRequestStepSummary(status, isFree = false) {
  const total = isFree ? 3 : 4;
  switch (status) {
    case "draft":
      return { step: 1, total, note: "مسودة محفوظة — جاهزة للإرسال", dotCls: "bg-outline" };
    case "pending_review":
      return {
        step: 2,
        total,
        note: isFree
          ? "قيد مراجعة وموافقة الإدارة (بدون خزينة)"
          : "قيد المراجعة الفنية والإدارية",
        dotCls: "bg-primary",
      };
    case "needs_info":
      return { step: 2, total, note: "مطلوب استكمال مرفق أو ملاحظة", dotCls: "bg-tertiary" };
    case "awaiting_payment":
      return {
        step: isFree ? 2 : 3,
        total,
        note: isFree
          ? "بانتظار الاعتماد النهائي من الإدارة"
          : "معتمد مبدئياً — احجز موعد الخزينة للسداد",
        dotCls: "bg-tertiary",
      };
    case "issued":
      return {
        step: total,
        total,
        note: isFree ? "تمت الموافقة والاعتماد من الإدارة" : "تم الإصدار والاعتماد برمز QR",
        dotCls: "bg-secondary",
      };
    case "rejected":
      return { step: 2, total, note: "تم رفض الطلب — راجع ملاحظة المراجع", dotCls: "bg-error" };
    default:
      return { step: 2, total, note: "قيد المتابعة", dotCls: "bg-primary" };
  }
}

export default function EngineerHome() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const copyTimerRef = useRef(null);
  const toastTimerRef = useRef(null);

  const [services, setServices] = useState(() => readOfflineCache("services_catalog", []));
  const [requests, setRequests] = useState(() =>
    user?.uid ? readOfflineCache(`engineer_requests_${user.uid}`, []) : []
  );
  const [slots, setSlots] = useState(() =>
    user?.uid ? readOfflineCache(`engineer_slots_${user.uid}`, []) : []
  );
  const [loadingServices, setLoadingServices] = useState(
    () => readOfflineCache("services_catalog", []).length === 0
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  useEffect(() => {
    const unsubServices = subscribeServices(
      (list) => {
        setServices(list);
        writeOfflineCache("services_catalog", list);
        setLoadingServices(false);
      },
      () => setLoadingServices(false)
    );

    if (!user?.uid) {
      return () => {
        unsubServices();
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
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

    return () => {
      unsubServices();
      unsubRequests();
      unsubSlots();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, [user?.uid]);

  const showToast = (msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(""), 3000);
  };

  const metrics = useMemo(() => {
    let activeCount = 0;
    let issuedCount = 0;
    let needsActionCount = 0;

    requests.forEach((req) => {
      if (ACTIVE_STATUSES.has(req.status)) activeCount += 1;
      if (req.status === "issued") issuedCount += 1;
      if (req.status === "needs_info" || req.status === "awaiting_payment") {
        needsActionCount += 1;
      }
    });

    return { activeCount, issuedCount, needsActionCount };
  }, [requests]);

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

  const categories = useMemo(() => {
    const unique = new Set();
    services.forEach((srv) => {
      if (srv.category) unique.add(srv.category);
    });
    return ["all", ...Array.from(unique)];
  }, [services]);

  const filteredServices = useMemo(() => {
    const q = normalizeArabic(searchQuery);
    return services.filter((srv) => {
      const catOk = selectedCategory === "all" || srv.category === selectedCategory;
      if (!catOk) return false;
      if (!q) return true;
      const haystack = normalizeArabic(
        `${srv.title || ""} ${srv.description || ""} ${srv.category || ""}`
      );
      return haystack.includes(q);
    });
  }, [services, searchQuery, selectedCategory]);

  const engineerName = profile?.fullName || user?.displayName || "مهندس";
  const enrollmentYear = profile?.gradYear || "—";

  const verifyPath = cardCertCode ? `/verify/${encodeURIComponent(cardCertCode)}` : "/verify";
  const verifyQrValue = cardCertCode
    ? `${window.location.origin}/verify/${encodeURIComponent(cardCertCode)}`
    : "";

  const handleCopyCode = async (codeToCopy = cardCertCode) => {
    if (!codeToCopy) return;
    try {
      await navigator.clipboard.writeText(codeToCopy);
      setCopied(true);
      showToast(`تم نسخ كود التحقق الرقمي ${codeToCopy} بنجاح.`);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Enter" && filteredServices.length > 0 && searchQuery.trim()) {
      e.preventDefault();
      navigate(`/engineer/new?service=${encodeURIComponent(filteredServices[0].id)}`);
    }
  };

  return (
    <AppShell
      title="الرئيسية"
      subtitle={`بوابة المهندس — ${profile?.division || "العضوية"} / ${profile?.branch || "الخدمات الإلكترونية"}`}
      headerAction={
        <Link
          to="/engineer/new"
          className="inline-flex min-h-10 items-center justify-center gap-gutter-xs rounded bg-primary px-gutter-md py-gutter-sm font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            post_add
          </span>
          <span className="hidden sm:inline">تقديم طلب جديد</span>
        </Link>
      }
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        {/* Toast Feedback Banner */}
        {toastMsg && (
          <div
            role="status"
            className="flex items-center justify-between gap-gutter-md rounded-md border border-secondary/30 bg-secondary-container px-gutter-md py-gutter-sm text-on-secondary-container"
          >
            <div className="flex min-w-0 items-center gap-gutter-sm">
              <span className="material-symbols-outlined shrink-0 text-title-md" aria-hidden="true">
                check_circle
              </span>
              <span className="truncate font-label text-label-lg">{toastMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg("")}
              aria-label="إغلاق الإشعار"
              className="shrink-0 rounded p-1 hover:bg-on-secondary-container/10"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        )}

        {/* Band 1: Executive Credential Ribbon */}
        <section
          aria-label="ملخص العضوية الرقمية"
          className="rounded-lg bg-gradient-to-l from-primary to-on-primary-tint px-gutter-lg py-gutter-md text-on-primary shadow-sm"
        >
          <div className="flex flex-col justify-between gap-gutter-md lg:flex-row lg:items-center">
            {/* Engineer Identity */}
            <div className="min-w-0">
              <h2 className="truncate font-headline text-title-lg text-on-primary sm:text-headline-sm">
                {engineerName}
              </h2>
              <p className="truncate font-body text-label-md text-on-primary-container">
                {profile?.division || "مهندس مسجل"} • {profile?.branch || "نقابة البحيرة — دمنهور"}
              </p>
            </div>

            {/* Key Credentials Strip */}
            <div className="grid grid-cols-3 gap-gutter-md border-y border-on-primary/15 py-gutter-sm lg:flex lg:items-center lg:gap-gutter-lg lg:border-y-0 lg:py-0">
              <div className="lg:border-r lg:border-on-primary/20 lg:pr-gutter-md">
                <span className="block font-label text-label-sm text-on-primary-container">
                  رقم القيد
                </span>
                <span dir="ltr" className="tabular-nums font-mono text-body-md font-semibold text-on-primary">
                  {profile?.syndicateId || "—"}
                </span>
              </div>

              <div className="lg:border-r lg:border-on-primary/20 lg:pr-gutter-md">
                <span className="block font-label text-label-sm text-on-primary-container">
                  صالح حتى
                </span>
                <span dir="ltr" className="tabular-nums font-mono text-body-md font-semibold text-on-primary">
                  {subMeta.detail}
                </span>
              </div>

              <div className="lg:border-r lg:border-on-primary/20 lg:pr-gutter-md">
                <span className="block font-label text-label-sm text-on-primary-container">
                  الطلبات / الشهادات
                </span>
                <span className="tabular-nums font-label text-label-lg text-on-primary">
                  {metrics.activeCount} نشط • {metrics.issuedCount} صادرة
                </span>
              </div>
            </div>

            {/* Status Pill + QR Pass Trigger */}
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-label text-label-md ${subMeta.badgeCls}`}
              >
                <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                  {subMeta.active ? "verified" : "schedule"}
                </span>
                <span>{subMeta.label}</span>
              </span>

              <button
                type="button"
                onClick={() => setQrModalOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded bg-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-md font-bold text-on-primary-tint transition-colors duration-state-change hover:bg-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-on-primary"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  qr_code_2
                </span>
                <span>عرض بطاقة QR</span>
              </button>
            </div>
          </div>
        </section>

        {/* Band 2: Action-First Command & Quick Filter Deck */}
        <section
          aria-label="البحث والوصول السريع للخدمات"
          className="flex flex-col gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md"
        >
          <div className="flex flex-col gap-gutter-sm lg:flex-row lg:items-center">
            {/* Primary Service Command Search */}
            <div className="flex flex-1 items-center gap-gutter-sm rounded-md border border-primary/50 bg-surface-container-low px-gutter-md py-1.5 focus-within:border-primary focus-within:bg-surface-container-lowest focus-within:ring-2 focus-within:ring-primary/15">
              <span className="material-symbols-outlined shrink-0 text-title-lg text-primary" aria-hidden="true">
                search
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder="ماذا تريد إنجازه اليوم؟ (مثال: شهادة قيد، تجديد، كارنيه، مشروع العلاج...)"
                aria-label="ابحث عن خدمة نقابية"
                className="min-h-[36px] w-full border-0 bg-transparent font-body text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="مسح البحث"
                  className="shrink-0 rounded p-1 text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    close
                  </span>
                </button>
              ) : (
                <span className="tabular-nums hidden shrink-0 rounded bg-primary-tint px-2 py-0.5 font-label text-label-sm text-on-primary-tint sm:inline">
                  {services.length} خدمات
                </span>
              )}
            </div>

            {/* Quick Ecosystem Shortcuts */}
            <div className="flex flex-wrap items-center gap-gutter-xs">
              {QUICK_DESTINATIONS.map((dest) => (
                <Link
                  key={dest.to}
                  to={dest.to}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-md bg-primary-tint px-3 py-2 font-label text-label-md text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary"
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {dest.icon}
                  </span>
                  <span>{dest.label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Quick Category Filter Chips */}
          {categories.length > 2 && (
            <div
              className="flex flex-wrap items-center gap-gutter-xs pt-1"
              role="group"
              aria-label="تصفية الخدمات حسب التصنيف"
            >
              <span className="ml-1 font-label text-label-sm text-on-surface-variant">
                تصفية سريعة:
              </span>
              {categories.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={
                      active
                        ? "rounded-full bg-primary px-3 py-1 font-label text-label-sm text-on-primary transition-colors duration-state-change"
                        : "rounded-full border border-outline-variant bg-surface px-3 py-1 font-label text-label-sm text-on-surface-variant transition-colors duration-state-change hover:border-primary hover:text-on-surface"
                    }
                  >
                    {cat === "all" ? `الكل (${services.length})` : cat}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Band 3: 65 / 35 Operational Split — Services Directory + Live Activity Timeline */}
        <section className="grid grid-cols-1 items-start gap-gutter-md xl:grid-cols-12">
          {/* Right (8 cols): Structured Services Table */}
          <article
            id="services-catalog"
            className="overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest xl:col-span-8"
          >
            <header className="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-outline-variant bg-surface-container-low px-gutter-lg py-gutter-md">
              <h2 className="font-headline text-title-lg text-on-surface">
                دليل الخدمات الإلكترونية
              </h2>
              <span className="font-label text-label-md text-on-surface-variant">
                {loadingServices
                  ? "جارٍ التحديث..."
                  : `عرض ${filteredServices.length} من ${services.length} خدمة — مع فحص AI للمستندات`}
              </span>
            </header>

            {loadingServices ? (
              <div className="flex flex-col items-center justify-center gap-gutter-sm p-gutter-xl text-on-surface-variant">
                <span
                  className="material-symbols-outlined animate-spin text-headline-md text-primary"
                  aria-hidden="true"
                >
                  progress_activity
                </span>
                <p className="font-label text-label-md">جارٍ تحميل الخدمات النقابية...</p>
              </div>
            ) : filteredServices.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-gutter-sm p-gutter-xl text-center">
                <span className="material-symbols-outlined text-headline-md text-outline" aria-hidden="true">
                  search_off
                </span>
                <p className="font-title text-title-md text-on-surface">
                  لا توجد خدمات مطابقة لكلمة «{searchQuery}»
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("all");
                  }}
                  className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-xs font-label text-label-md text-primary hover:border-primary"
                >
                  عرض جميع الخدمات
                </button>
              </div>
            ) : (
              <>
                {/* Desktop Structured Table */}
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-right">
                    <thead>
                      <tr className="border-b border-outline-variant/70 bg-surface text-on-surface-variant">
                        <th scope="col" className="px-gutter-lg py-3 font-label text-label-sm">
                          الخدمة والمتطلبات
                        </th>
                        <th scope="col" className="px-gutter-md py-3 font-label text-label-sm">
                          التصنيف
                        </th>
                        <th scope="col" className="px-gutter-md py-3 font-label text-label-sm">
                          الرسوم
                        </th>
                        <th scope="col" className="px-gutter-lg py-3 text-left font-label text-label-sm">
                          إجراء
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container">
                      {filteredServices.map((srv) => {
                        const { icon, iconWrap } = getServiceVisuals(srv);
                        const feeNum = Number(srv.fee || 0);
                        const isFree = feeNum <= 0;
                        const docsCount = Array.isArray(srv.requiredDocs)
                          ? srv.requiredDocs.length
                          : 0;

                        return (
                          <tr
                            key={srv.id}
                            className="group transition-colors duration-state-change hover:bg-surface-container-low/70"
                          >
                            <td className="px-gutter-lg py-3.5">
                              <div className="flex items-center gap-gutter-sm">
                                <span
                                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded ${iconWrap}`}
                                >
                                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                    {icon}
                                  </span>
                                </span>
                                <div className="min-w-0">
                                  <Link
                                    to={`/engineer/new?service=${encodeURIComponent(srv.id)}`}
                                    className="block truncate font-title text-title-md text-on-surface group-hover:text-primary"
                                  >
                                    {srv.title}
                                  </Link>
                                  <p className="line-clamp-1 font-body text-label-md text-on-surface-variant">
                                    {docsCount > 0 ? `مستندات مطلوبة: ${docsCount} • ` : ""}
                                    {srv.description}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="whitespace-nowrap px-gutter-md py-3.5 font-label text-label-md text-on-surface-variant">
                              {srv.category || "خدمات نقابية"}
                            </td>
                            <td className="whitespace-nowrap px-gutter-md py-3.5">
                              {isFree ? (
                                <span className="font-label text-label-lg font-bold text-secondary">
                                  مجانية
                                </span>
                              ) : (
                                <span className="tabular-nums font-mono text-body-md font-bold text-on-surface">
                                  {feeNum} ج.م
                                </span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-gutter-lg py-3.5 text-left">
                              <Link
                                to={`/engineer/new?service=${encodeURIComponent(srv.id)}`}
                                className="inline-flex items-center gap-1 rounded bg-primary-tint px-3 py-1.5 font-label text-label-md font-bold text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary"
                              >
                                <span>ابدأ</span>
                                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                                  arrow_back
                                </span>
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile Compact Rows */}
                <div className="divide-y divide-surface-container md:hidden">
                  {filteredServices.map((srv) => {
                    const { icon, iconWrap } = getServiceVisuals(srv);
                    const feeNum = Number(srv.fee || 0);
                    const isFree = feeNum <= 0;

                    return (
                      <Link
                        key={srv.id}
                        to={`/engineer/new?service=${encodeURIComponent(srv.id)}`}
                        className="flex min-h-[64px] items-center justify-between gap-gutter-sm px-gutter-md py-3 transition-colors hover:bg-surface-container-low"
                      >
                        <div className="flex min-w-0 items-center gap-gutter-sm">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded ${iconWrap}`}
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              {icon}
                            </span>
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-title text-body-md font-bold text-on-surface">
                              {srv.title}
                            </p>
                            <p className="truncate font-label text-label-sm text-on-surface-variant">
                              {srv.category || "خدمات نقابية"} • {isFree ? "مجانية" : `${feeNum} ج.م`}
                            </p>
                          </div>
                        </div>
                        <span className="material-symbols-outlined shrink-0 text-title-md text-primary" aria-hidden="true">
                          arrow_back
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </>
            )}
          </article>

          {/* Left (4 cols): Live Requests & Treasury Timeline */}
          <aside
            id="active-request"
            aria-label="سجل المتابعة والخزينة"
            className="flex flex-col justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg xl:col-span-4"
          >
            <div className="flex items-center justify-between gap-gutter-sm border-b border-surface-container pb-gutter-sm">
              <h2 className="font-headline text-title-lg text-on-surface">
                سجل المتابعة والخزينة
              </h2>
              <Link
                to="/engineer/requests"
                className="inline-flex items-center gap-1 font-label text-label-md text-primary hover:underline"
              >
                <span>عرض الكل</span>
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  arrow_back
                </span>
              </Link>
            </div>

            {priorityRequests.length === 0 && !upcomingSlot && !latestIssuedRequest ? (
              <div className="flex flex-col items-center gap-gutter-sm rounded-md bg-surface-container-low px-gutter-md py-gutter-xl text-center">
                <span className="material-symbols-outlined text-headline-md text-primary" aria-hidden="true">
                  receipt_long
                </span>
                <p className="font-title text-title-md text-on-surface">
                  لا توجد طلبات مسجلة حتى الآن
                </p>
                <p className="font-body text-label-md text-on-surface-variant">
                  اختر أي خدمة من الدليل المجاور لبدء أول طلب إلكتروني ومتابعة حالته وموعد الخزينة من هنا.
                </p>
              </div>
            ) : (
              <ol className="relative flex flex-col gap-gutter-md pr-5 before:absolute before:bottom-2 before:right-[7px] before:top-2 before:w-[2px] before:bg-surface-variant">
                {/* Active / Priority Requests */}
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
                      : "عرض التفاصيل";

                  return (
                    <li key={req.id} className="relative">
                      <span
                        aria-hidden="true"
                        className={`absolute -right-5 top-1.5 h-4 w-4 rounded-full border-[3px] border-surface-container-lowest ${stepInfo.dotCls}`}
                      />
                      <div className="flex flex-col gap-1.5 rounded-md border border-outline-variant/70 bg-surface p-3">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-title text-body-md font-bold text-on-surface">
                            {req.serviceTitle}
                          </h3>
                          <span className={`shrink-0 rounded-full px-2 py-0.5 font-label text-[11px] ${badgeCls}`}>
                            {st.label}
                          </span>
                        </div>
                        <p className="font-body text-label-md text-on-surface-variant">
                          <span dir="ltr" className="tabular-nums font-mono text-label-sm font-semibold text-on-surface">
                            {refCode}
                          </span>{" "}
                          • {stepInfo.note}
                        </p>
                        <div className="mt-1 flex items-center justify-between gap-2 pt-1">
                          <span className="tabular-nums font-label text-[11px] text-on-surface-variant">
                            المرحلة {stepInfo.step} من {stepInfo.total}
                          </span>
                          <Link
                            to={actionLink}
                            className="inline-flex items-center gap-1 font-label text-label-sm font-bold text-primary hover:underline"
                          >
                            <span>{actionLabel}</span>
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              arrow_back
                            </span>
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}

                {/* Upcoming Booked Treasury Appointment */}
                {upcomingSlot && (
                  <li className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -right-5 top-1.5 h-4 w-4 rounded-full border-[3px] border-surface-container-lowest bg-primary"
                    />
                    <div className="flex flex-col gap-1 rounded-md border border-primary/25 bg-primary-tint/45 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-title text-body-md font-bold text-on-primary-tint">
                          موعد الخزينة المحجوز
                        </h3>
                        <span
                          dir="ltr"
                          className="tabular-nums rounded bg-primary px-2 py-0.5 font-mono text-[11px] font-bold text-on-primary"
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
                  </li>
                )}

                {/* Latest Issued QR Certificate */}
                {latestIssuedRequest && (
                  <li className="relative">
                    <span
                      aria-hidden="true"
                      className="absolute -right-5 top-1.5 h-4 w-4 rounded-full border-[3px] border-surface-container-lowest bg-secondary"
                    />
                    <div className="flex flex-col gap-1.5 rounded-md border border-secondary/30 bg-secondary-container/35 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-title text-body-md font-bold text-on-secondary-container">
                          {latestIssuedRequest.serviceTitle}
                        </h3>
                        <span className="shrink-0 rounded-full bg-secondary-container px-2 py-0.5 font-label text-[11px] text-on-secondary-container">
                          مُصدرة بـ QR
                        </span>
                      </div>
                      <p className="font-body text-label-md text-on-surface-variant">
                        {latestIssuedRequest.certCode ? (
                          <>
                            كود التحقق{" "}
                            <span dir="ltr" className="tabular-nums font-mono text-label-sm font-bold text-on-surface">
                              {latestIssuedRequest.certCode}
                            </span>
                          </>
                        ) : (
                          "جاهزة للاستعراض والطباعة من سجل الطلبات"
                        )}
                      </p>
                      {latestIssuedRequest.certCode && (
                        <div className="mt-0.5 flex items-center gap-3">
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
                  </li>
                )}
              </ol>
            )}

            <Link
              to="/engineer/requests"
              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-md bg-primary px-gutter-md py-2.5 font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
            >
              <span>إدارة المواعيد والطلبات</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_back
              </span>
            </Link>
          </aside>
        </section>
      </div>

      {/* Focused Digital Syndicate ID & QR Verification Modal */}
      <ModalDialog
        open={qrModalOpen}
        onClose={() => setQrModalOpen(false)}
        title="بطاقة العضوية الرقمية والتحقق بـ QR"
        subtitle="اعرض الرمز للمسح في مقر النقابة أو الجهات الطبية والتجارية المتعاقدة"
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
        <div className="flex flex-col gap-gutter-md">
          <div className="rounded-lg bg-gradient-to-l from-primary to-on-primary-tint p-gutter-lg text-on-primary">
            <div className="flex items-start justify-between gap-gutter-sm">
              <div className="min-w-0">
                <p className="font-label text-label-sm text-on-primary-container">
                  نقابة المهندسين الفرعية بالبحيرة
                </p>
                <h3 className="mt-1 truncate font-headline text-headline-sm text-on-primary">
                  {engineerName}
                </h3>
                <p className="truncate font-body text-label-md text-on-primary-container">
                  {profile?.division || "—"} — {profile?.branch || "دمنهور"}
                </p>
              </div>
              <span className={`shrink-0 rounded-full px-3 py-1 font-label text-label-sm ${subMeta.badgeCls}`}>
                {subMeta.label}
              </span>
            </div>

            <div className="mt-gutter-md grid grid-cols-3 gap-gutter-sm border-t border-on-primary/20 pt-gutter-sm">
              <div>
                <span className="block font-label text-[11px] text-on-primary-container">رقم القيد</span>
                <span dir="ltr" className="tabular-nums font-mono text-label-lg text-on-primary">
                  {profile?.syndicateId || "—"}
                </span>
              </div>
              <div>
                <span className="block font-label text-[11px] text-on-primary-container">سنة القيد</span>
                <span dir="ltr" className="tabular-nums font-mono text-label-lg text-on-primary">
                  {enrollmentYear}
                </span>
              </div>
              <div>
                <span className="block font-label text-[11px] text-on-primary-container">صالح حتى</span>
                <span dir="ltr" className="tabular-nums font-mono text-label-lg text-on-primary">
                  {subMeta.detail}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface p-gutter-lg text-center">
            {cardCertCode ? (
              <>
                <div className="rounded-md border border-outline-variant bg-surface-container-lowest p-3">
                  <QRCodeSVG
                    value={verifyQrValue}
                    size={168}
                    level="M"
                    includeMargin={false}
                    fgColor="#1A1B23"
                    bgColor="#FFFFFF"
                  />
                </div>
                <span className="font-label text-label-sm text-on-surface-variant">
                  كود التحقق الرقمي المعتمد
                </span>
                <div className="flex items-center gap-gutter-sm">
                  <code
                    dir="ltr"
                    className="tabular-nums rounded bg-surface-container px-3 py-1.5 font-mono text-body-md font-bold text-on-surface"
                  >
                    {cardCertCode}
                  </code>
                  <button
                    type="button"
                    onClick={() => handleCopyCode(cardCertCode)}
                    className="inline-flex items-center gap-1 rounded bg-primary-tint px-3 py-1.5 font-label text-label-md text-on-primary-tint hover:bg-primary hover:text-on-primary"
                  >
                    <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                      {copied ? "check" : "content_copy"}
                    </span>
                    <span>{copied ? "تم النسخ" : "نسخ"}</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center gap-gutter-xs py-gutter-md text-on-surface-variant">
                <span className="material-symbols-outlined text-display-lg text-primary" aria-hidden="true">
                  qr_code_2
                </span>
                <p className="font-title text-title-md text-on-surface">
                  لم يُصدر كود QR لعضويتك بعد
                </p>
                <p className="max-w-sm font-body text-label-md text-on-surface-variant">
                  يظهر رمز التحقق تلقائياً فور اعتماد وتجديد الاشتراك أو إصدار أول شهادة نقابية من الإدارة.
                </p>
              </div>
            )}
          </div>
        </div>
      </ModalDialog>
    </AppShell>
  );
}
