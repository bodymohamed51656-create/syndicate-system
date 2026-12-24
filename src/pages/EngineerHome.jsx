import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import AppShell from "../components/AppShell";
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
  awaiting_payment: "bg-surface-container-high text-primary",
  issued: "bg-secondary-container text-on-secondary-container",
  rejected: "bg-error-container text-on-error-container",
};

function getServiceVisuals(srv) {
  const text = `${srv?.id || ""} ${srv?.category || ""} ${srv?.title || ""}`.toLowerCase();

  if (/كارنيه|كارنية|card|بدل فاقد/.test(text)) {
    return {
      icon: "badge",
      iconWrap: "bg-primary-tint text-on-primary-tint",
      chip: "bg-primary-tint text-on-primary-tint",
    };
  }
  if (/طب|روشت|صح|health|medical/.test(text)) {
    return {
      icon: "medical_services",
      iconWrap: "bg-secondary-container text-on-secondary-container",
      chip: "bg-secondary-container text-on-secondary-container",
    };
  }
  if (/اشتراك|تجديد|مالي|رسوم|سداد|renew|sub/.test(text)) {
    return {
      icon: "autorenew",
      iconWrap: "bg-secondary-container text-on-secondary-container",
      chip: "bg-primary-tint text-on-primary-tint",
    };
  }
  if (/شهاد[ةه]|قيد|cert/.test(text)) {
    return {
      icon: "workspace_premium",
      iconWrap: "bg-primary-tint text-on-primary-tint",
      chip: "bg-surface-container text-on-surface-variant",
    };
  }
  if (/إفاد[ةه]|افاد[ةه]|خطاب|وثيق/.test(text)) {
    return {
      icon: "description",
      iconWrap: "bg-primary-tint text-on-primary-tint",
      chip: "bg-surface-container text-on-surface-variant",
    };
  }
  if (/فني|ورش|تصريح|معاين|tech|workshop/.test(text)) {
    return {
      icon: "build",
      iconWrap: "bg-tertiary-container text-on-tertiary-container",
      chip: "bg-tertiary-container text-on-tertiary-container",
    };
  }
  if (/تحديث|بيانات|ملف|عضوي|update|profile/.test(text)) {
    return {
      icon: "manage_accounts",
      iconWrap: "bg-primary-tint text-on-primary-tint",
      chip: "bg-primary-tint text-on-primary-tint",
    };
  }

  return {
    icon: "assignment",
    iconWrap: "bg-primary-tint text-on-primary-tint",
    chip: "bg-surface-container text-on-surface-variant",
  };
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
      detail: hasRealExpiry ? `حتى ${rawExpiry}` : "مفعّل",
      badgeCls: "bg-secondary-container text-on-secondary-container",
      kpiValueCls: "text-secondary",
    };
  }

  return {
    active: false,
    label: hasRealExpiry ? "منتهي" : "غير مفعّل",
    detail: hasRealExpiry ? `انتهى ${rawExpiry}` : "قدّم تجديد",
    badgeCls: "bg-tertiary-container text-on-tertiary-container",
    kpiValueCls: "text-tertiary",
  };
}

function getStepperItems(status) {
  const defs = [
    { key: "sent", label: "تم الإرسال", icon: "send" },
    { key: "review", label: "قيد المراجعة", icon: "schedule" },
    { key: "payment", label: "السداد / الخزينة", icon: "payments" },
    { key: "issued", label: "إصدار الوثيقة", icon: "verified" },
  ];

  let states = ["done", "active", "pending", "pending"];
  let subtitles = ["مكتمل", "جارٍ المراجعة", "في الانتظار", "في الانتظار"];

  if (status === "draft") {
    states = ["active", "pending", "pending", "pending"];
    subtitles = ["مسودة", "في الانتظار", "في الانتظار", "في الانتظار"];
  } else if (status === "needs_info") {
    states = ["done", "warning", "pending", "pending"];
    subtitles = ["مكتمل", "مطلوب استكمال", "في الانتظار", "في الانتظار"];
  } else if (status === "awaiting_payment") {
    states = ["done", "done", "active", "pending"];
    subtitles = ["مكتمل", "مكتمل", "في انتظار السداد", "في الانتظار"];
  } else if (status === "issued") {
    states = ["done", "done", "done", "done"];
    subtitles = ["مكتمل", "مكتمل", "تم السداد", "جاهز للاستلام"];
  } else if (status === "rejected") {
    states = ["done", "error", "pending", "pending"];
    subtitles = ["مكتمل", "مرفوض", "متوقف", "متوقف"];
  }

  return defs.map((step, i) => ({
    ...step,
    state: states[i],
    subtitle: subtitles[i],
    isFinalIssued: status === "issued" && i === 3,
  }));
}

function getStepClasses(state, isFinalIssued) {
  if (isFinalIssued) {
    return {
      card: "bg-secondary-container border-outline-variant",
      circle: "bg-secondary text-on-secondary",
      title: "text-on-secondary-container",
      sub: "text-on-secondary-container",
    };
  }
  switch (state) {
    case "done":
      return {
        card: "bg-surface-container-low border-outline-variant",
        circle: "bg-secondary text-on-secondary",
        title: "text-on-surface",
        sub: "text-secondary",
      };
    case "active":
      return {
        card: "bg-primary-tint border-primary",
        circle: "bg-primary text-on-primary",
        title: "text-on-primary-tint",
        sub: "text-primary",
      };
    case "warning":
      return {
        card: "bg-tertiary-container border-tertiary",
        circle: "bg-tertiary text-on-tertiary",
        title: "text-on-tertiary-container",
        sub: "text-tertiary",
      };
    case "error":
      return {
        card: "bg-error-container border-error",
        circle: "bg-error text-on-error",
        title: "text-on-error-container",
        sub: "text-error",
      };
    default:
      return {
        card: "bg-surface-container-low border-outline-variant",
        circle: "bg-surface-container-high text-on-surface-variant",
        title: "text-on-surface-variant",
        sub: "text-on-surface-variant",
      };
  }
}

export default function EngineerHome() {
  const { user, profile } = useAuth();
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

  const spotlightRequest = useMemo(() => {
    const priorityOrder = {
      needs_info: 0,
      awaiting_payment: 1,
      pending_review: 2,
    };

    const activeList = requests
      .filter((r) => ACTIVE_STATUSES.has(r.status))
      .sort((a, b) => {
        const diff = (priorityOrder[a.status] ?? 9) - (priorityOrder[b.status] ?? 9);
        if (diff !== 0) return diff;
        return (b.updatedAt || b.createdAt || "").localeCompare(a.updatedAt || a.createdAt || "");
      });

    if (activeList.length > 0) return activeList[0];
    return requests.find((r) => r.status !== "draft") || null;
  }, [requests]);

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
    const q = searchQuery.trim().toLowerCase();
    return services.filter((srv) => {
      const catOk = selectedCategory === "all" || srv.category === selectedCategory;
      const textOk =
        !q ||
        (srv.title || "").toLowerCase().includes(q) ||
        (srv.description || "").toLowerCase().includes(q) ||
        (srv.category || "").toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [services, searchQuery, selectedCategory]);

  const engineerName = profile?.fullName || user?.displayName || "مهندس";
  const enrollmentYear = profile?.gradYear || "—";

  const verifyPath = cardCertCode ? `/verify/${encodeURIComponent(cardCertCode)}` : "/verify";
  const verifyQrValue = cardCertCode
    ? `${window.location.origin}/verify/${encodeURIComponent(cardCertCode)}`
    : "";

  const handleCopyCode = async () => {
    if (!cardCertCode) return;
    try {
      await navigator.clipboard.writeText(cardCertCode);
      setCopied(true);
      showToast(`تم نسخ كود التحقق الرقمي ${cardCertCode} بنجاح.`);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <AppShell
      title="الرئيسية"
      subtitle={`بوابة المهندس — ${profile?.division || "العضوية"} / ${profile?.branch || "الخدمات الإلكترونية"}`}
      headerAction={
        <Link
          to="/engineer/new"
          className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-10 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-primary-container"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            post_add
          </span>
          <span className="hidden sm:inline">تقديم طلب جديد</span>
        </Link>
      }
    >
      <div className="flex flex-col gap-gutter-lg font-body text-on-surface">
        {/* Toast Feedback Banner */}
        {toastMsg && (
          <div
            role="status"
            className="rounded-md bg-secondary-container text-on-secondary-container border border-outline-variant px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-md"
          >
            <div className="flex items-center gap-gutter-sm min-w-0">
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                check_circle
              </span>
              <span className="font-label text-label-lg truncate">{toastMsg}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMsg("")}
              aria-label="إغلاق الإشعار"
              className="shrink-0"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                close
              </span>
            </button>
          </div>
        )}

        {/* Row 1: Digital Syndicate Card (7) + KPIs & Action Card (5) */}
        <section
          aria-label="بطاقة العضوية والمؤشرات"
          className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-stretch"
        >
          {/* Digital Syndicate ID Card */}
          <article className="lg:col-span-7 p-gutter-lg sm:p-gutter-xl rounded-lg bg-primary text-on-primary flex flex-col justify-between gap-gutter-lg">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <span className="font-label text-label-md text-on-primary-container">
                    بطاقة العضوية الرقمية المعتمدة
                  </span>
                  <span
                    className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-sm ${subMeta.badgeCls}`}
                  >
                    {subMeta.label}
                  </span>
                </div>
                <h2 className="font-headline text-headline-md text-on-primary truncate">
                  {engineerName}
                </h2>
                <p className="font-body text-body-md text-on-primary-container truncate">
                  {profile?.division || "—"} — {profile?.branch || "—"}
                </p>
              </div>

              {/* Compact White QR Block */}
              <div className="p-gutter-sm sm:p-gutter-md rounded-md bg-surface-container-lowest text-on-surface flex items-center gap-gutter-md shrink-0">
                <div className="w-[76px] h-[76px] rounded bg-surface-container-lowest flex items-center justify-center shrink-0">
                  {cardCertCode ? (
                    <QRCodeSVG
                      value={verifyQrValue}
                      size={72}
                      level="M"
                      includeMargin={false}
                      fgColor="#1A1B23"
                      bgColor="#FFFFFF"
                    />
                  ) : (
                    <div className="w-full h-full rounded bg-surface-container flex flex-col items-center justify-center text-on-surface-variant p-1 text-center">
                      <span className="material-symbols-outlined text-headline-md text-primary" aria-hidden="true">
                        qr_code_2
                      </span>
                      <span className="text-[10px] font-semibold leading-tight mt-0.5">
                        بعد الإصدار
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <span className="font-label text-label-md text-on-surface-variant">
                    كود التحقق الرقمي
                  </span>
                  <span
                    dir="ltr"
                    className="font-mono text-mono-md text-on-surface tabular-nums text-right truncate"
                  >
                    {cardCertCode || "—"}
                  </span>
                  <div className="flex items-center gap-gutter-xs">
                    {cardCertCode && (
                      <button
                        type="button"
                        onClick={handleCopyCode}
                        className="px-gutter-sm py-gutter-xs rounded bg-primary-tint text-on-primary-tint font-label text-label-md hover:opacity-90 transition-opacity"
                      >
                        {copied ? "تم" : "نسخ"}
                      </button>
                    )}
                    <Link
                      to={verifyPath}
                      className="px-gutter-sm py-gutter-xs rounded bg-surface-container text-on-surface font-label text-label-md hover:bg-surface-container-high transition-colors duration-state-change whitespace-nowrap"
                    >
                      التحقق العام
                    </Link>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-gutter-md border-t border-primary-container grid grid-cols-3 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <span className="font-label text-label-md text-on-primary-container">رقم القيد</span>
                <span
                  dir="ltr"
                  className="font-title text-title-lg text-on-primary tabular-nums text-right truncate"
                >
                  {profile?.syndicateId || "—"}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <span className="font-label text-label-md text-on-primary-container">سنة القيد</span>
                <span
                  dir="ltr"
                  className="font-title text-title-lg text-on-primary tabular-nums text-right truncate"
                >
                  {enrollmentYear}
                </span>
              </div>
              <div className="flex flex-col gap-gutter-xs min-w-0">
                <span className="font-label text-label-md text-on-primary-container">ساري حتى</span>
                <span
                  dir="ltr"
                  className="font-title text-title-lg text-on-primary tabular-nums text-right truncate"
                >
                  {profile?.subscriptionExpiry || "—"}
                </span>
              </div>
            </div>
          </article>

          {/* Right Column: 3 KPIs + Contextual Treasury/Requests Card */}
          <div className="lg:col-span-5 flex flex-col justify-between gap-gutter-md">
            <div className="grid grid-cols-3 gap-gutter-sm">
              <Link
                to="/engineer/requests"
                className="p-gutter-md rounded-md bg-surface-container-lowest border border-outline-variant hover:border-primary flex flex-col gap-gutter-xs transition-colors duration-state-change"
              >
                <span className="font-label text-label-md text-on-surface-variant">طلبات نشطة</span>
                <span className="font-headline text-headline-md text-primary tabular-nums">
                  {metrics.activeCount}
                </span>
              </Link>

              <Link
                to="/engineer/requests"
                className="p-gutter-md rounded-md bg-surface-container-lowest border border-outline-variant hover:border-primary flex flex-col gap-gutter-xs transition-colors duration-state-change"
              >
                <span className="font-label text-label-md text-on-surface-variant">شهادات صادرة</span>
                <span className="font-headline text-headline-md text-on-surface tabular-nums">
                  {metrics.issuedCount}
                </span>
              </Link>

              <Link
                to={subMeta.active ? "/engineer/requests" : "/engineer/new"}
                className="p-gutter-md rounded-md bg-surface-container-lowest border border-outline-variant hover:border-primary flex flex-col gap-gutter-xs transition-colors duration-state-change"
              >
                <span className="font-label text-label-md text-on-surface-variant">حالة القيد</span>
                <span className={`font-title text-title-lg ${subMeta.kpiValueCls}`}>
                  {subMeta.label}
                </span>
              </Link>
            </div>

            {upcomingSlot ? (
              <article className="flex-1 p-gutter-lg rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-11 h-11 rounded bg-primary-tint text-on-primary-tint flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      confirmation_number
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <h3 className="font-title text-title-md text-on-surface">
                      موعد الخزينة القادم
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant truncate">
                      دور{" "}
                      <span dir="ltr" className="font-mono text-mono-md text-primary tabular-nums">
                        {upcomingSlot.ticketCode}
                      </span>{" "}
                      • <span dir="ltr" className="tabular-nums">{upcomingSlot.date}</span> —{" "}
                      {upcomingSlot.timeSlot}
                    </p>
                  </div>
                </div>
                <Link
                  to="/engineer/requests"
                  aria-label="عرض تفاصيل الموعد"
                  className="w-10 h-10 rounded bg-surface-container-low text-primary flex items-center justify-center shrink-0 hover:bg-primary-tint transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    arrow_back
                  </span>
                </Link>
              </article>
            ) : metrics.needsActionCount > 0 ? (
              <article className="flex-1 p-gutter-lg rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-11 h-11 rounded bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      priority_high
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <h3 className="font-title text-title-md text-on-surface">
                      لديك {metrics.needsActionCount} طلب يحتاج إجراءً
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      استكمل المستندات المطلوبة أو احجز موعد الخزينة لاستلام رقم الدور.
                    </p>
                  </div>
                </div>
                <Link
                  to="/engineer/requests"
                  aria-label="الانتقال إلى طلباتي"
                  className="w-10 h-10 rounded bg-tertiary-container text-on-tertiary-container flex items-center justify-center shrink-0 hover:opacity-90 transition-opacity"
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    arrow_back
                  </span>
                </Link>
              </article>
            ) : (
              <article className="flex-1 p-gutter-lg rounded-md bg-surface-container-lowest border border-outline-variant flex items-center justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-11 h-11 rounded bg-primary-tint text-on-primary-tint flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                      receipt_long
                    </span>
                  </div>
                  <div className="flex flex-col gap-gutter-xs min-w-0">
                    <h3 className="font-title text-title-md text-on-surface">
                      متابعة الطلبات ومواعيد الخزينة
                    </h3>
                    <p className="font-body text-body-md text-on-surface-variant">
                      {requests.length > 0
                        ? "كل طلباتك مستقرة حالياً — استعرض السجل والشهادات الصادرة."
                        : "اختر أي خدمة بالأسفل لبدء أول طلب إلكتروني."}
                    </p>
                  </div>
                </div>
                <Link
                  to="/engineer/requests"
                  aria-label="استعراض السجل"
                  className="w-10 h-10 rounded bg-surface-container-low text-primary flex items-center justify-center shrink-0 hover:bg-primary-tint transition-colors duration-state-change"
                >
                  <span className="material-symbols-outlined" aria-hidden="true">
                    arrow_back
                  </span>
                </Link>
              </article>
            )}
          </div>
        </section>

        {/* Row 2: Active Request Clean 4-Step Tracker */}
        {spotlightRequest && (() => {
          const st =
            REQUEST_STATUS_META[spotlightRequest.status] || REQUEST_STATUS_META.pending_review;
          const badgeCls =
            STATUS_BADGE_STYLES[spotlightRequest.status] || "bg-surface-container text-on-surface-variant";
          const actionLink =
            spotlightRequest.status === "needs_info"
              ? `/engineer/new?edit=${spotlightRequest.id}`
              : "/engineer/requests";
          const actionText =
            spotlightRequest.status === "needs_info"
              ? "استكمال وإعادة الإرسال"
              : spotlightRequest.status === "awaiting_payment"
              ? "حجز موعد الخزينة"
              : "تفاصيل الطلب";
          const steps = getStepperItems(spotlightRequest.status);

          return (
            <section
              id="active-request"
              className="p-gutter-lg rounded-lg bg-surface-container-lowest border border-outline-variant flex flex-col gap-gutter-lg"
            >
              <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs min-w-0">
                  <div className="flex flex-wrap items-center gap-gutter-sm">
                    <span className="font-label text-label-md text-on-surface-variant">
                      آخر طلب قيد المتابعة
                    </span>
                    <span
                      dir="ltr"
                      className="font-mono text-mono-md px-gutter-sm py-gutter-xs rounded bg-surface-container text-on-surface tabular-nums"
                    >
                      {spotlightRequest.referenceCode ||
                        spotlightRequest.id.slice(-6).toUpperCase()}
                    </span>
                    <span className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${badgeCls}`}>
                      {st.label}
                    </span>
                  </div>
                  <h2 className="font-headline text-headline-sm text-on-surface truncate">
                    {spotlightRequest.serviceTitle}
                  </h2>
                </div>

                <Link
                  to={actionLink}
                  className={
                    spotlightRequest.status === "needs_info"
                      ? "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-tertiary text-on-tertiary font-label text-label-lg hover:opacity-90 transition-opacity shrink-0"
                      : spotlightRequest.status === "awaiting_payment"
                      ? "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change shrink-0"
                      : "inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-surface-container-lowest text-primary border border-outline-variant font-label text-label-lg hover:bg-primary-tint transition-colors duration-state-change shrink-0"
                  }
                >
                  <span>{actionText}</span>
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_back
                  </span>
                </Link>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-gutter-md">
                {steps.map((step) => {
                  const cls = getStepClasses(step.state, step.isFinalIssued);
                  return (
                    <div
                      key={step.key}
                      className={`p-gutter-md rounded border flex items-center gap-gutter-sm ${cls.card}`}
                    >
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${cls.circle}`}
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          {step.icon}
                        </span>
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className={`font-label text-label-lg truncate ${cls.title}`}>
                          {step.label}
                        </span>
                        <span className={`font-label text-label-md truncate ${cls.sub}`}>
                          {step.subtitle}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })()}

        {/* Row 3: Available Syndicate Services Catalog */}
        <section id="services-catalog" className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-on-surface">
                الخدمات النقابية المتاحة
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                اختر الخدمة لبدء التقديم الإلكتروني مع التحقق الآلي من المستندات المطلوبة.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-sm">
              <div className="flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-surface-container-lowest border border-outline-variant focus-within:border-primary">
                <span className="material-symbols-outlined text-on-surface-variant text-title-md shrink-0" aria-hidden="true">
                  search
                </span>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="ابحث عن خدمة..."
                  aria-label="ابحث عن خدمة"
                  className="w-full sm:w-44 border-0 bg-transparent text-on-surface placeholder:text-on-surface-variant font-body text-body-md focus:outline-none focus:ring-0 p-gutter-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="مسح البحث"
                    className="text-on-surface-variant hover:text-on-surface shrink-0"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      close
                    </span>
                  </button>
                )}
              </div>

              {categories.length > 2 && (
                <div className="flex flex-wrap items-center gap-gutter-xs" role="group" aria-label="تصفية الخدمات">
                  {categories.map((cat) => {
                    const active = selectedCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSelectedCategory(cat)}
                        className={
                          active
                            ? "px-gutter-md py-gutter-xs rounded-full bg-primary text-on-primary font-label text-label-md transition-colors duration-state-change"
                            : "px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant text-on-surface-variant font-label text-label-md hover:border-primary transition-colors duration-state-change"
                        }
                      >
                        {cat === "all" ? `الكل (${services.length})` : cat}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {loadingServices ? (
            <div className="rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-xl flex flex-col items-center justify-center gap-gutter-sm text-on-surface-variant">
              <span className="material-symbols-outlined text-headline-md text-primary animate-spin" aria-hidden="true">
                progress_activity
              </span>
              <p className="font-label text-label-md">جارٍ تحميل الخدمات النقابية...</p>
            </div>
          ) : filteredServices.length === 0 ? (
            <div className="rounded-lg bg-surface-container-lowest border border-outline-variant p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <span className="material-symbols-outlined text-headline-md text-outline" aria-hidden="true">
                post_add
              </span>
              <p className="font-title text-title-md text-on-surface">
                لا توجد خدمات مطابقة لبحثك
              </p>
              {(searchQuery || selectedCategory !== "all") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategory("all");
                  }}
                  className="px-gutter-md py-gutter-xs rounded bg-surface-container-low border border-outline-variant font-label text-label-md text-on-surface hover:border-primary transition-colors duration-state-change"
                >
                  عرض جميع الخدمات
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-gutter-lg items-stretch">
              {filteredServices.map((srv) => {
                const { icon, iconWrap, chip } = getServiceVisuals(srv);
                const isFree = Number(srv.fee || 0) <= 0;

                return (
                  <Link
                    key={srv.id}
                    to={`/engineer/new?service=${encodeURIComponent(srv.id)}`}
                    className="group h-full p-gutter-lg rounded-md bg-surface-container-lowest border border-outline-variant flex flex-col justify-between gap-gutter-md hover:border-primary transition-colors duration-state-change"
                  >
                    <div className="flex flex-col gap-gutter-md">
                      <header className="flex items-center justify-between gap-gutter-sm">
                        <div className={`w-10 h-10 rounded flex items-center justify-center shrink-0 ${iconWrap}`}>
                          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                            {icon}
                          </span>
                        </div>
                        {srv.category && (
                          <span className={`px-gutter-sm py-gutter-xs rounded-full font-label text-label-md ${chip}`}>
                            {srv.category}
                          </span>
                        )}
                      </header>

                      <div className="flex flex-col gap-gutter-xs">
                        <h3 className="font-title text-title-lg text-on-surface group-hover:text-primary transition-colors duration-state-change">
                          {srv.title}
                        </h3>
                        <p className="line-clamp-2 font-body text-body-md text-on-surface-variant">
                          {srv.description}
                        </p>
                      </div>
                    </div>

                    <footer className="pt-gutter-sm border-t border-outline-variant flex items-center justify-between gap-gutter-sm">
                      {isFree ? (
                        <span className="font-label text-label-lg text-secondary">مجانية</span>
                      ) : (
                        <span className="font-label text-label-lg text-on-surface tabular-nums">
                          {Number(srv.fee)} جنيه
                        </span>
                      )}

                      <span className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-primary group-hover:underline">
                        <span>تقديم</span>
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          arrow_back
                        </span>
                      </span>
                    </footer>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}