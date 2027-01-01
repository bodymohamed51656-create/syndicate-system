import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell";
import AdminBackupRestoreSection from "../components/admin/AdminBackupRestoreSection";
import AdminReviewQueueSection from "../components/admin/AdminReviewQueueSection";
import CountUpNumber from "../components/ui/CountUpNumber";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { seedDatabase, syncOfficialServicesCatalog } from "../data/seedData";
import {
  AUDIT_ENTITY_LABELS,
  recordSystemAuditSafe,
  subscribeSystemAuditLog,
} from "../services/auditService";
import {
  exportBackupJson,
  exportReportExcel,
  parseAndValidateBackupFile,
  restoreBackupPayload,
} from "../services/backupService";
import { subscribeAdminOverviewData } from "../services/dashboardService";
import { purgeInvalidUnverifiedEngineers } from "../services/engineersService";
import { formatAuditTime, todayCairoIso, toMillis } from "../utils/date";
import { ADMIN_ROLE_LABELS, canManageAdminSection } from "../utils/roles";

const ADMIN_STATUS_META = {
  pending_review: {
    label: "بانتظار المراجعة",
    cls: "bg-primary-tint text-on-primary-tint",
    priority: 0,
  },
  needs_info: {
    label: "مطلوب استكمال",
    cls: "bg-tertiary-container text-on-tertiary-container",
    priority: 1,
  },
  awaiting_payment: {
    label: "بانتظار السداد",
    cls: "bg-surface-container-high text-primary",
    priority: 2,
  },
  issued: {
    label: "معتمد وصادر",
    cls: "bg-secondary-container text-on-secondary-container",
    priority: 3,
  },
  rejected: {
    label: "مرفوض",
    cls: "bg-error-container text-on-error-container",
    priority: 4,
  },
  draft: {
    label: "مسودة",
    cls: "bg-surface-container text-on-surface-variant",
    priority: 5,
  },
};

const AUDIT_ACTION_LABELS = {
  created: "إنشاء طلب جديد",
  submitted: "إرسال الطلب للمراجعة",
  resubmitted: "إعادة إرسال بعد الاستكمال",
  approved: "اعتماد الطلب",
  pending_review: "تحويل للمراجعة",
  needs_info: "طلب استكمال بيانات",
  awaiting_payment: "اعتماد مبدئي وبانتظار السداد",
  issued: "إصدار الشهادة والاعتماد النهائي",
  paid: "تأكيد السداد بالخزينة",
  rejected: "رفض الطلب",
};

const BAR_COLORS = [
  { bar: "bg-primary", text: "text-primary" },
  { bar: "bg-secondary", text: "text-secondary" },
  { bar: "bg-primary-container", text: "text-primary" },
  { bar: "bg-secondary", text: "text-secondary" },
];

export default function AdminHome() {
  const { user, profile, adminRole } = useAuth();
  const toast = useToast();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";
  const adminRoleLabel = ADMIN_ROLE_LABELS[adminRole] || "مستخدم إدارة";
  const canViewMembers = canManageAdminSection(adminRole, "members");
  const canViewRequests = canManageAdminSection(adminRole, "requests");
  const canViewTreasury = canManageAdminSection(adminRole, "treasury");
  const canViewComplaints = canManageAdminSection(adminRole, "complaints");
  const canViewAudit = canManageAdminSection(adminRole, "audit");
  const canBackup = canManageAdminSection(adminRole, "backup");
  const canSeed = canManageAdminSection(adminRole, "seed");

  const [counts, setCounts] = useState({
    engineers: 0,
    bookedTreasury: 0,
    openComplaints: 0,
    news: 0,
    offers: 0,
    opportunities: 0,
    committees: 0,
  });
  const isContentOnlyEditor = !canViewRequests && !canViewMembers && !canViewTreasury && !canViewComplaints;
  const [requests, setRequests] = useState([]);
  const [systemAuditLogs, setSystemAuditLogs] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [seedState, setSeedState] = useState({ loading: false, message: "", error: false });
  const [backupState, setBackupState] = useState({ loading: false, message: "", error: false });
  const [excelLoading, setExcelLoading] = useState(false);
  const [restorePreview, setRestorePreview] = useState(null);
  const [restoreMode, setRestoreMode] = useState("merge");
  const [restoreConfirmText, setRestoreConfirmText] = useState("");
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (!canSeed) return;
    syncOfficialServicesCatalog().catch(() => {});
    purgeInvalidUnverifiedEngineers({
      actorName: adminName,
      actorUid: user?.uid || "",
    })
      .then((res) => {
        if (res?.purgedCount > 0) {
          toast.info(
            `تم حذف ${res.purgedCount} حساباً غير موثّق تلقائياً لعدم مطابقة رقم القيد (7 أرقام).`
          );
        }
      })
      .catch(() => {});
  }, [canSeed, adminName, user?.uid, toast]);

  useEffect(() => {
    const unsubOverview = subscribeAdminOverviewData(
      { canViewMembers, canViewRequests, canViewTreasury, canViewComplaints },
      {
        onEngineersCount: (engineers) => setCounts((c) => ({ ...c, engineers })),
        onRequests: (list) => {
          setRequests(list);
          setLoadingRequests(false);
        },
        onBookedTreasuryCount: (bookedTreasury) => setCounts((c) => ({ ...c, bookedTreasury })),
        onOpenComplaintsCount: (openComplaints) => setCounts((c) => ({ ...c, openComplaints })),
        onNewsCount: (news) => setCounts((c) => ({ ...c, news })),
        onOffersCount: isContentOnlyEditor
          ? (offers) => setCounts((c) => ({ ...c, offers }))
          : undefined,
        onOpportunitiesCount: isContentOnlyEditor
          ? (opportunities) => setCounts((c) => ({ ...c, opportunities }))
          : undefined,
        onCommitteesCount: isContentOnlyEditor
          ? (committees) => setCounts((c) => ({ ...c, committees }))
          : undefined,
      }
    );

    const unsubAudit = canViewAudit
      ? subscribeSystemAuditLog(setSystemAuditLogs, () => setSystemAuditLogs([]), 25)
      : () => {};

    return () => {
      unsubOverview();
      unsubAudit();
    };
  }, [
    canViewMembers,
    canViewRequests,
    canViewTreasury,
    canViewComplaints,
    canViewAudit,
    isContentOnlyEditor,
  ]);

  const isRequestsLoading = canViewRequests && loadingRequests;

  const pendingReviewCount = useMemo(
    () => requests.filter((r) => r.status === "pending_review").length,
    [requests]
  );

  const reviewQueue = useMemo(() => {
    return requests
      .filter(
        (r) =>
          r.status === "pending_review" ||
          r.status === "needs_info" ||
          r.status === "awaiting_payment"
      )
      .sort((a, b) => {
        const pa = ADMIN_STATUS_META[a.status]?.priority ?? 9;
        const pb = ADMIN_STATUS_META[b.status]?.priority ?? 9;
        if (pa !== pb) return pa - pb;
        return toMillis(b.updatedAt || b.createdAt) - toMillis(a.updatedAt || a.createdAt);
      })
      .slice(0, 5);
  }, [requests]);

  const serviceStats = useMemo(() => {
    const submitted = requests.filter((r) => r.status !== "draft");
    if (submitted.length === 0) return [];

    const tally = new Map();
    submitted.forEach((r) => {
      const title = r.serviceTitle || "خدمة نقابية";
      tally.set(title, (tally.get(title) || 0) + 1);
    });

    const total = submitted.length;
    return Array.from(tally.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([title, count], idx) => ({
        title,
        count,
        percent: Math.round((count / total) * 100),
        color: BAR_COLORS[idx % BAR_COLORS.length],
      }));
  }, [requests]);

  const auditEntries = useMemo(() => {
    if (systemAuditLogs.length > 0) {
      return systemAuditLogs.slice(0, 6).map((entry) => ({
        id: entry.id,
        label: entry.action || "عملية إدارية",
        entityLabel: AUDIT_ENTITY_LABELS[entry.entity] || entry.entity || "النظام",
        actor: entry.actorName || "مسؤول النقابة",
        serviceTitle: entry.summary || "",
        refCode: "",
        at: entry.at,
        ms: toMillis(entry.at),
      }));
    }

    const entries = [];
    requests.forEach((r) => {
      if (!r.auditLog) return;
      const list = Array.isArray(r.auditLog) ? r.auditLog : Object.values(r.auditLog);
      list.forEach((entry, idx) => {
        if (!entry || typeof entry !== "object") return;
        const rawAction = String(entry.action || entry.status || "").trim();
        const label =
          AUDIT_ACTION_LABELS[rawAction] ||
          ADMIN_STATUS_META[rawAction]?.label ||
          entry.note ||
          "تحديث حالة طلب";
        const actor = entry.byName || entry.byEmail || entry.by || "مسؤول النقابة";
        const at = entry.at || entry.timestamp || r.updatedAt || r.createdAt;
        entries.push({
          id: `${r.id}-${idx}-${toMillis(at)}`,
          label,
          entityLabel: "الطلبات",
          actor,
          serviceTitle: r.serviceTitle || "",
          refCode: r.referenceCode || r.id.slice(-6).toUpperCase(),
          at,
          ms: toMillis(at),
        });
      });
    });

    return entries.sort((a, b) => b.ms - a.ms).slice(0, 6);
  }, [requests, systemAuditLogs]);

  const handleSeed = async () => {
    setSeedState({ loading: true, message: "", error: false });
    try {
      const res = await seedDatabase(false);
      await recordSystemAuditSafe({
        action: "تهيئة البيانات التجريبية",
        entity: "backup",
        summary: res.message,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setSeedState({ loading: false, message: res.message, error: false });
      if (res.status === "seeded") {
        toast.success(res.message);
      } else {
        toast.info(res.message);
      }
    } catch (err) {
      toast.error(`تعذر التهيئة: ${err.message}`);
      setSeedState({ loading: false, message: `تعذر التهيئة: ${err.message}`, error: true });
    }
  };

  const handleBackup = async () => {
    setBackupState({ loading: true, message: "", error: false });
    try {
      const res = await exportBackupJson();
      await recordSystemAuditSafe({
        action: "تصدير نسخة احتياطية JSON",
        entity: "backup",
        summary: `${res.totalRecords} سجل — ${res.filename}`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      const skippedNote =
        res.skippedCollections?.length > 0
          ? ` (تم تخطي: ${res.skippedCollections.join("، ")} — انشر أحدث database.rules.json)`
          : "";
      const okMsg = `تم تنزيل النسخة الاحتياطية (${res.totalRecords} سجل): ${res.filename}${skippedNote}`;
      toast.success(`تم تصدير النسخة الاحتياطية (${res.totalRecords} سجل)`);
      setBackupState({ loading: false, message: okMsg, error: false });
    } catch (err) {
      toast.error(`تعذر تصدير النسخة الاحتياطية: ${err.message}`);
      setBackupState({
        loading: false,
        message: `تعذر تصدير النسخة الاحتياطية: ${err.message}`,
        error: true,
      });
    }
  };

  const handleExportExcel = async () => {
    setExcelLoading(true);
    setBackupState({ loading: false, message: "", error: false });
    try {
      const res = await exportReportExcel();
      await recordSystemAuditSafe({
        action: "تصدير تقارير Excel (.xlsx)",
        entity: "backup",
        summary: `${res.totalRecords} سجل عبر ${res.sheetsCount} ورقة — ${res.filename}`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      const okMsg = `تم تنزيل ملف Excel (${res.sheetsCount} أوراق عمل / ${res.totalRecords} سجل): ${res.filename}`;
      toast.success(`تم تصدير ملف Excel بنجاح (${res.totalRecords} سجل)`);
      setBackupState({ loading: false, message: okMsg, error: false });
    } catch (err) {
      toast.error(`تعذر تصدير ملف Excel: ${err.message}`);
      setBackupState({
        loading: false,
        message: `تعذر تصدير ملف Excel: ${err.message}`,
        error: true,
      });
    } finally {
      setExcelLoading(false);
    }
  };

  const handleSelectRestoreFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setBackupState({ loading: true, message: "", error: false });
    try {
      const preview = await parseAndValidateBackupFile(file);
      setRestorePreview(preview);
      setRestoreMode("merge");
      setRestoreConfirmText("");
      setBackupState({ loading: false, message: "", error: false });
    } catch (err) {
      setBackupState({
        loading: false,
        message: `تعذر قراءة ملف الاستعادة: ${err.message}`,
        error: true,
      });
    }
  };

  const handleConfirmRestore = async () => {
    if (!restorePreview || restoreConfirmText.trim() !== "استعادة") return;
    setRestoring(true);
    try {
      const res = await restoreBackupPayload(restorePreview.payload, { mode: restoreMode });
      await recordSystemAuditSafe({
        action: `استعادة نسخة احتياطية (${restoreMode === "replace" ? "استبدال" : "دمج"})`,
        entity: "backup",
        summary: `${res.totalRecords} سجل عبر ${res.restoredCollections} جدول`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setRestorePreview(null);
      setRestoreConfirmText("");
      toast.success(`تمت استعادة ${res.totalRecords} سجل بنجاح.`);
      setBackupState({
        loading: false,
        message: `تمت استعادة ${res.totalRecords} سجل عبر ${res.restoredCollections} جدول بنجاح.`,
        error: false,
      });
    } catch (err) {
      setBackupState({
        loading: false,
        message: `تعذر إتمام الاستعادة: ${err.message}`,
        error: true,
      });
    } finally {
      setRestoring(false);
    }
  };

  return (
    <AppShell
      title="نظرة عامة وإدارة المنظومة"
      subtitle="متابعة الطلبات، الخزينة، الشكاوى، ومؤشرات الاستخدام الحية"
      headerAction={
        <div className="no-print flex items-center gap-1.5 sm:gap-gutter-sm">
          <button
            type="button"
            onClick={() => window.print()}
            aria-label="طباعة تقرير إحصائي"
            className="inline-flex h-9 items-center justify-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface-container-lowest px-2.5 font-label text-label-lg text-primary transition-colors duration-state-change hover:bg-primary-tint sm:min-h-10 sm:px-gutter-md"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              print
            </span>
            <span className="hidden sm:inline">تقرير إحصائي</span>
          </button>

          <Link
            to="/admin/news"
            aria-label="إضافة محتوى"
            className="hidden h-9 items-center justify-center gap-gutter-xs rounded-lg bg-primary px-2.5 font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container sm:inline-flex sm:min-h-10 sm:px-gutter-md"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span>إضافة محتوى</span>
          </Link>
        </div>
      }
    >
      <div className="flex flex-col gap-gutter-lg font-body text-on-surface">
        {/* Printable Header */}
        <div className="hidden border-b border-outline-variant pb-gutter-sm print:block">
          <h2 className="font-headline text-title-lg text-on-surface">
            تقرير مؤشرات البوابة الرقمية — نقابة المهندسين بالبحيرة
          </h2>
          <p className="font-label text-label-md text-on-surface-variant">
            تاريخ الطباعة: {todayCairoIso()}
          </p>
        </div>

        {/* Row 1: KPI Summary Row (Role-Aware) */}
        <section
          aria-label="المؤشرات الرئيسية"
          className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 xl:grid-cols-4"
        >
          {isContentOnlyEditor ? (
            <>
              <Link
                to="/admin/news"
                className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg transition-colors duration-state-change hover:border-primary"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-variant">
                    الأخبار والفعاليات
                  </span>
                  <span className="material-symbols-outlined text-primary" aria-hidden="true">
                    newspaper
                  </span>
                </div>
                <CountUpNumber
                  value={counts.news}
                  className="font-headline text-headline-lg text-on-surface"
                />
                <span className="font-label text-label-md text-secondary">
                  إدارة ونشر أخبار النقابة
                </span>
              </Link>

              <Link
                to="/admin/offers"
                className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg transition-colors duration-state-change hover:border-primary"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-variant">
                    العروض والخصومات
                  </span>
                  <span className="material-symbols-outlined text-primary" aria-hidden="true">
                    local_offer
                  </span>
                </div>
                <CountUpNumber
                  value={counts.offers}
                  className="font-headline text-headline-lg text-on-surface"
                />
                <span className="font-label text-label-md text-on-surface-variant">
                  تحديث دليل المزايا والتعاقدات
                </span>
              </Link>

              <Link
                to="/admin/offers"
                className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg transition-colors duration-state-change hover:border-primary"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-variant">
                    الوظائف والتدريب
                  </span>
                  <span className="material-symbols-outlined text-primary" aria-hidden="true">
                    work
                  </span>
                </div>
                <CountUpNumber
                  value={counts.opportunities}
                  className="font-headline text-headline-lg text-on-surface"
                />
                <span className="font-label text-label-md text-on-surface-variant">
                  إعلانات الفرص والدورات الهندسية
                </span>
              </Link>

              <Link
                to="/admin/hub"
                className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg transition-colors duration-state-change hover:border-primary"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-variant">
                    اللجان والمحتوى المعرفي
                  </span>
                  <span className="material-symbols-outlined text-primary" aria-hidden="true">
                    hub
                  </span>
                </div>
                <CountUpNumber
                  value={counts.committees}
                  className="font-headline text-headline-lg text-on-surface"
                />
                <span className="font-label text-label-md text-on-surface-variant">
                  اللجان، المكتبة، التعليمية، والرواتب
                </span>
              </Link>
            </>
          ) : (
            <>
              <Link
                to="/admin/requests"
                className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg transition-colors duration-state-change hover:border-primary"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-variant">
                    بانتظار المراجعة
                  </span>
                  <span className="material-symbols-outlined text-primary" aria-hidden="true">
                    pending_actions
                  </span>
                </div>
                <CountUpNumber
                  value={pendingReviewCount}
                  className="font-headline text-headline-lg text-on-surface"
                />
                <span
                  className={`font-label text-label-md ${
                    pendingReviewCount > 0 ? "text-tertiary" : "text-secondary"
                  }`}
                >
                  {pendingReviewCount > 0 ? "تتطلب مراجعة من الإدارة" : "لا توجد طلبات معلقة"}
                </span>
              </Link>

              <Link
                to="/admin/treasury"
                className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg transition-colors duration-state-change hover:border-primary"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-variant">
                    حجوزات الخزينة
                  </span>
                  <span className="material-symbols-outlined text-primary" aria-hidden="true">
                    schedule
                  </span>
                </div>
                <CountUpNumber
                  value={counts.bookedTreasury}
                  className="font-headline text-headline-lg text-on-surface"
                />
                <span className="font-label text-label-md text-on-surface-variant">
                  مواعيد نشطة بانتظار السداد
                </span>
              </Link>

              <div className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg">
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-variant">
                    المهندسون المسجلون
                  </span>
                  <span className="material-symbols-outlined text-primary" aria-hidden="true">
                    groups
                  </span>
                </div>
                <CountUpNumber
                  value={counts.engineers}
                  className="font-headline text-headline-lg text-on-surface"
                />
                <span className="tabular-nums font-label text-label-md text-secondary">
                  {counts.news} خبر وفعالية منشورة
                </span>
              </div>

              <Link
                to="/admin/complaints"
                className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg transition-colors duration-state-change hover:border-primary"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-md text-on-surface-variant">
                    شكاوى قيد الرد
                  </span>
                  <span className="material-symbols-outlined text-primary" aria-hidden="true">
                    support_agent
                  </span>
                </div>
                <CountUpNumber
                  value={counts.openComplaints}
                  className="font-headline text-headline-lg text-on-surface"
                />
                <span className="font-label text-label-md text-on-surface-variant">
                  {counts.openComplaints > 0 ? "بانتظار الرد والمتابعة" : "جميع الشكاوى مُعالَجة"}
                </span>
              </Link>
            </>
          )}
        </section>

        {/* Row 2: Live Requests Review Queue (Only for roles with requests access) */}
        {canViewRequests && (
          <AdminReviewQueueSection
            adminRoleLabel={adminRoleLabel}
            isRequestsLoading={isRequestsLoading}
            reviewQueue={reviewQueue}
            statusMeta={ADMIN_STATUS_META}
          />
        )}

        {/* Row 3: Live Usage Analytics + Audit Log (or Content Shortcuts for committee_editor) */}
        {canViewRequests || canViewAudit ? (
          <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
            {canViewRequests && (
              <section className="flex flex-col gap-gutter-lg rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <h2 className="font-headline text-headline-sm text-on-surface">
                      تقارير استخدام الخدمات
                    </h2>
                    <p className="font-body text-body-md text-on-surface-variant">
                      توزيع الطلبات المسجّلة فعلياً على أكثر الخدمات طلباً في البوابة.
                    </p>
                  </div>
                </div>

                {serviceStats.length === 0 ? (
                  <p className="rounded border border-outline-variant bg-surface-container-low p-gutter-md font-body text-body-md text-on-surface-variant">
                    تظهر نسب توزيع الخدمات تلقائياً بمجرد بدء المهندسين في تقديم الطلبات.
                  </p>
                ) : (
                  <div className="flex flex-col gap-gutter-md">
                    {serviceStats.map((item) => (
                      <div key={item.title} className="flex flex-col gap-gutter-xs">
                        <div className="flex items-center justify-between gap-gutter-sm font-label text-label-lg">
                          <span className="truncate text-on-surface">{item.title}</span>
                          <span className={`tabular-nums shrink-0 ${item.color.text}`}>
                            {item.percent}% ({item.count})
                          </span>
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-surface-container">
                          <div
                            className={`h-full rounded-full ${item.color.bar}`}
                            style={{ width: `${item.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {canViewAudit && (
              <section
                id="audit"
                className={`flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg ${
                  canViewRequests ? "lg:col-span-5" : "lg:col-span-12"
                }`}
              >
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    سجل العمليات والمساءلة
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    توثيق آلي غير قابل للتعديل لآخر القرارات والتعديلات على مستوى المنظومة.
                  </p>
                </div>

                {auditEntries.length === 0 ? (
                  <p className="rounded border border-outline-variant bg-surface-container-low p-gutter-md font-body text-body-md text-on-surface-variant">
                    لا توجد عمليات موثّقة بعد — يظهر هنا كل قرار اعتماد أو نشر أو تعديل فور تنفيذه.
                  </p>
                ) : (
                  <ul className="flex flex-col gap-gutter-sm">
                    {auditEntries.map((entry) => (
                      <li
                        key={entry.id}
                        className="flex flex-col gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low p-gutter-md"
                      >
                        <div className="flex items-center justify-between gap-gutter-sm">
                          <span className="truncate font-label text-label-lg text-on-surface">
                            {entry.label}
                          </span>
                          <span
                            dir="ltr"
                            className="tabular-nums shrink-0 font-mono text-mono-md text-on-surface-variant"
                          >
                            {formatAuditTime(entry.at)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-gutter-xs font-body text-body-md text-on-surface-variant">
                          {entry.entityLabel && (
                            <span className="rounded-full bg-surface-container px-2 py-0.5 font-label text-[10px] font-bold text-primary">
                              {entry.entityLabel}
                            </span>
                          )}
                          <span className="truncate">
                            {entry.actor}
                            {entry.refCode ? ` • ${entry.refCode}` : ""}
                            {entry.serviceTitle ? ` — ${entry.serviceTitle}` : ""}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            )}
          </div>
        ) : (
          <section className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-sm text-on-surface">
                  اختصارات إدارة المحتوى واللجان
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  وصول مباشر إلى الأقسام المخصّصة لصلاحيتك في نشر الأخبار والعروض والفرص والمحتوى
                  المعرفي.
                </p>
              </div>
              <span className="rounded-full bg-primary-tint px-gutter-md py-gutter-xs font-label text-label-md font-semibold text-on-primary-tint">
                صلاحية: {adminRoleLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-3">
              <Link
                to="/admin/news"
                className="flex flex-col gap-2 rounded-xl border border-outline-variant bg-surface p-gutter-md transition-colors hover:border-primary hover:bg-primary-tint/30"
              >
                <span
                  className="material-symbols-outlined text-headline-sm text-primary"
                  aria-hidden="true"
                >
                  newspaper
                </span>
                <span className="font-headline text-title-md text-on-surface">
                  إدارة الأخبار والفعاليات
                </span>
                <span className="text-xs leading-relaxed text-on-surface-variant">
                  إعداد مسودات الأخبار والفعاليات ونشرها وتحديثها للأعضاء.
                </span>
              </Link>

              <Link
                to="/admin/offers"
                className="flex flex-col gap-2 rounded-xl border border-outline-variant bg-surface p-gutter-md transition-colors hover:border-primary hover:bg-primary-tint/30"
              >
                <span
                  className="material-symbols-outlined text-headline-sm text-primary"
                  aria-hidden="true"
                >
                  local_offer
                </span>
                <span className="font-headline text-title-md text-on-surface">
                  إدارة العروض والوظائف
                </span>
                <span className="text-xs leading-relaxed text-on-surface-variant">
                  تحديث دليل الخصومات وإضافة فرص العمل والتدريب الهندسي.
                </span>
              </Link>

              <Link
                to="/admin/hub"
                className="flex flex-col gap-2 rounded-xl border border-outline-variant bg-surface p-gutter-md transition-colors hover:border-primary hover:bg-primary-tint/30"
              >
                <span
                  className="material-symbols-outlined text-headline-sm text-primary"
                  aria-hidden="true"
                >
                  hub
                </span>
                <span className="font-headline text-title-md text-on-surface">
                  اللجان والمحتوى المعرفي
                </span>
                <span className="text-xs leading-relaxed text-on-surface-variant">
                  تنظيم اللجان النقابية والمكتبة الهندسية والتعليم ودليل الرواتب.
                </span>
              </Link>
            </div>
          </section>
        )}

        {/* Row 4: Admin Maintenance Tools (Backup & Excel & Restore & Seed) */}
        <AdminBackupRestoreSection
          canBackup={canBackup}
          canSeed={canSeed}
          backupState={backupState}
          excelLoading={excelLoading}
          seedState={seedState}
          onBackup={handleBackup}
          onExportExcel={handleExportExcel}
          onSelectRestoreFile={handleSelectRestoreFile}
          onSeed={handleSeed}
          restorePreview={restorePreview}
          restoreMode={restoreMode}
          restoreConfirmText={restoreConfirmText}
          restoring={restoring}
          onCloseRestore={() => setRestorePreview(null)}
          onChangeRestoreMode={setRestoreMode}
          onChangeRestoreConfirmText={setRestoreConfirmText}
          onConfirmRestore={handleConfirmRestore}
        />
      </div>
    </AppShell>
  );
}
