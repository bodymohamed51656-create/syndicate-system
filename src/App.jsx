import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Link, Navigate, Route, Routes } from "react-router-dom";
import { onValue, ref } from "firebase/database";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { db } from "./config/firebase";
import { seedDatabase } from "./data/seedData";
import {
  AUDIT_ENTITY_LABELS,
  recordSystemAuditSafe,
  subscribeSystemAuditLog,
} from "./services/auditService";
import {
  exportBackupJson,
  parseAndValidateBackupFile,
  restoreBackupPayload,
} from "./services/backupService";
import { formatAuditTime, formatDateShort, todayCairoIso, toMillis } from "./utils/date";
import { ADMIN_ROLE_LABELS } from "./utils/roles";
import AppShell from "./components/AppShell";
import ModalDialog from "./components/ui/ModalDialog";
import SyndicateAssistant from "./components/SyndicateAssistant";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import EngineerHome from "./pages/EngineerHome";
import NewRequest from "./pages/NewRequest";
import MyRequests from "./pages/MyRequests";
import ComplaintsPage from "./pages/ComplaintsPage";
import NewsPage from "./pages/NewsPage";
import CommitteesPage from "./pages/CommitteesPage";
import OffersPage from "./pages/OffersPage";
import OpportunitiesPage from "./pages/OpportunitiesPage";
import LibraryPage from "./pages/LibraryPage";
import EducationPage from "./pages/EducationPage";
import SalaryGuidePage from "./pages/SalaryGuidePage";
import AdminRequests from "./pages/AdminRequests";
import AdminTreasury from "./pages/AdminTreasury";
import AdminMembers from "./pages/AdminMembers";
import AdminNews from "./pages/AdminNews";
import AdminComplaints from "./pages/AdminComplaints";
import AdminNotifications from "./pages/AdminNotifications";
import AdminOffersAndJobs from "./pages/AdminOffersAndJobs";
import AdminContentHub from "./pages/AdminContentHub";
import AdminRadar from "./pages/AdminRadar";
import VerifyLookup from "./pages/VerifyLookup";
import VerifyCert from "./pages/VerifyCert";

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

function FullPageLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface font-body text-on-surface-variant">
      <span
        className="material-symbols-outlined animate-spin text-headline-md text-primary"
        aria-hidden="true"
      >
        progress_activity
      </span>
      <p className="mt-gutter-sm font-label text-label-lg">
        جارٍ التحقق من الجلسة والصلاحيات...
      </p>
    </div>
  );
}

function AuthErrorScreen({ message, onRetry, onLogout }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-gutter-md font-body">
      <div className="w-full max-w-md rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-error-container text-on-error-container">
          <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
            wifi_off
          </span>
        </div>
        <h1 className="mt-gutter-md font-headline text-title-lg text-on-surface">
          تعذر التحقق من الصلاحيات
        </h1>
        <p className="mt-gutter-xs font-body text-body-md leading-relaxed text-on-surface-variant">
          {message}
        </p>
        <div className="mt-gutter-lg flex flex-wrap justify-center gap-gutter-sm">
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex min-h-10 items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              refresh
            </span>
            <span>إعادة المحاولة</span>
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex min-h-10 items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              logout
            </span>
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </div>
    </div>
  );
}

function RequireRole({ requiredRole, children }) {
  const { user, role, loading, authError, retryProfileLoad, logout } = useAuth();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace />;
  if (authError || !role) {
    return (
      <AuthErrorScreen
        message={authError || "تعذر تحديد صلاحيات الحساب. يرجى إعادة المحاولة."}
        onRetry={retryProfileLoad}
        onLogout={logout}
      />
    );
  }
  if (role !== requiredRole) {
    return <Navigate to={role === "admin" ? "/admin" : "/engineer"} replace />;
  }
  return children;
}

function AdminHome() {
  const { user, profile, adminRole } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";
  const adminRoleLabel = ADMIN_ROLE_LABELS[adminRole] || ADMIN_ROLE_LABELS.super_admin;

  const [counts, setCounts] = useState({
    engineers: 0,
    bookedTreasury: 0,
    openComplaints: 0,
    news: 0,
  });
  const [requests, setRequests] = useState([]);
  const [systemAuditLogs, setSystemAuditLogs] = useState([]);
  const [loadingRequests, setLoadingRequests] = useState(true);
  const [seedState, setSeedState] = useState({ loading: false, message: "", error: false });
  const [backupState, setBackupState] = useState({ loading: false, message: "", error: false });
  const [restorePreview, setRestorePreview] = useState(null);
  const [restoreMode, setRestoreMode] = useState("merge");
  const [restoreConfirmText, setRestoreConfirmText] = useState("");
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    const u1 = onValue(ref(db, "engineers"), (s) =>
      setCounts((c) => ({ ...c, engineers: s.exists() ? Object.keys(s.val()).length : 0 }))
    );
    const u2 = onValue(
      ref(db, "requests"),
      (s) => {
        if (!s.exists()) {
          setRequests([]);
          setLoadingRequests(false);
          return;
        }
        const raw = s.val() || {};
        const list = Object.entries(raw)
          .filter(([, val]) => val && typeof val === "object")
          .map(([id, val]) => ({ id, ...val }));
        setRequests(list);
        setLoadingRequests(false);
      },
      () => {
        setRequests([]);
        setLoadingRequests(false);
      }
    );
    const u3 = onValue(ref(db, "treasurySlots"), (s) => {
      if (!s.exists()) {
        setCounts((c) => ({ ...c, bookedTreasury: 0 }));
        return;
      }
      const booked = Object.values(s.val()).filter((t) => t?.status === "booked").length;
      setCounts((c) => ({ ...c, bookedTreasury: booked }));
    });
    const u4 = onValue(ref(db, "complaints"), (s) => {
      if (!s.exists()) {
        setCounts((c) => ({ ...c, openComplaints: 0 }));
        return;
      }
      const open = Object.values(s.val()).filter((item) => item?.status !== "resolved").length;
      setCounts((c) => ({ ...c, openComplaints: open }));
    });
    const u5 = onValue(ref(db, "news"), (s) =>
      setCounts((c) => ({ ...c, news: s.exists() ? Object.keys(s.val()).length : 0 }))
    );
    const u6 = subscribeSystemAuditLog(setSystemAuditLogs, () => setSystemAuditLogs([]), 25);
    return () => {
      u1();
      u2();
      u3();
      u4();
      u5();
      u6();
    };
  }, []);

  const pendingReviewCount = useMemo(
    () => requests.filter((r) => r.status === "pending_review").length,
    [requests]
  );

  const reviewQueue = useMemo(() => {
    return requests
      .filter((r) =>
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
    } catch (err) {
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
      setBackupState({
        loading: false,
        message: `تم تنزيل النسخة الاحتياطية (${res.totalRecords} سجل): ${res.filename}`,
        error: false,
      });
    } catch (err) {
      setBackupState({
        loading: false,
        message: `تعذر تصدير النسخة الاحتياطية: ${err.message}`,
        error: true,
      });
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
        <div className="no-print flex items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-10 items-center justify-center gap-gutter-xs rounded border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-lg text-primary transition-colors duration-state-change hover:bg-primary-tint sm:px-gutter-md"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              print
            </span>
            <span className="hidden sm:inline">تقرير إحصائي</span>
          </button>

          <Link
            to="/admin/news"
            className="inline-flex min-h-10 items-center justify-center gap-gutter-xs rounded bg-primary px-gutter-sm font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container sm:px-gutter-md"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span className="hidden sm:inline">إضافة محتوى</span>
          </Link>
        </div>
      }
    >
      <div className="flex flex-col gap-gutter-lg font-body text-on-surface">
        {/* Printable Header */}
        <div className="hidden border-b border-outline-variant pb-gutter-sm print:block">
          <h2 className="font-headline text-title-lg text-on-surface">
            تقرير مؤشرات منظومة نقيبي الذكي — نقابة المهندسين بالبحيرة
          </h2>
          <p className="font-label text-label-md text-on-surface-variant">
            تاريخ الطباعة: {todayCairoIso()}
          </p>
        </div>

        {/* Row 1: KPI Summary Row (4 cards matching Stitch) */}
        <section
          aria-label="المؤشرات الرئيسية"
          className="grid grid-cols-1 items-stretch gap-gutter-md sm:grid-cols-2 xl:grid-cols-4"
        >
          <Link
            to="/admin/requests"
            className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg transition-colors duration-state-change hover:border-primary"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                بانتظار المراجعة
              </span>
              <span
                className="material-symbols-outlined text-primary"
                aria-hidden="true"
              >
                pending_actions
              </span>
            </div>
            <span className="tabular-nums font-headline text-headline-lg text-on-surface">
              {pendingReviewCount}
            </span>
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
              <span
                className="material-symbols-outlined text-secondary"
                aria-hidden="true"
              >
                schedule
              </span>
            </div>
            <span className="tabular-nums font-headline text-headline-lg text-on-surface">
              {counts.bookedTreasury}
            </span>
            <span className="font-label text-label-md text-on-surface-variant">
              مواعيد نشطة بانتظار السداد
            </span>
          </Link>

          <div className="flex h-full flex-col justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-lg">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                المهندسون المسجلون
              </span>
              <span
                className="material-symbols-outlined text-primary"
                aria-hidden="true"
              >
                groups
              </span>
            </div>
            <span className="tabular-nums font-headline text-headline-lg text-on-surface">
              {counts.engineers}
            </span>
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
              <span
                className="material-symbols-outlined text-primary"
                aria-hidden="true"
              >
                support_agent
              </span>
            </div>
            <span className="tabular-nums font-headline text-headline-lg text-on-surface">
              {counts.openComplaints}
            </span>
            <span className="font-label text-label-md text-on-surface-variant">
              {counts.openComplaints > 0 ? "بانتظار الرد والمتابعة" : "جميع الشكاوى مُعالَجة"}
            </span>
          </Link>
        </section>

        {/* Row 2: Live Requests Review Queue Table */}
        <section
          id="approvals"
          className="flex flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest"
        >
          <div className="flex flex-col justify-between gap-gutter-md border-b border-outline-variant p-gutter-lg sm:flex-row sm:items-center">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-sm text-on-surface">
                دورة مراجعة الطلبات النشطة
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                أحدث الطلبات الواردة من المهندسين بانتظار المراجعة أو استكمال البيانات أو السداد.
              </p>
            </div>
            <div className="no-print flex flex-wrap items-center gap-gutter-sm">
              <span className="rounded-full bg-surface-container px-gutter-md py-gutter-xs font-label text-label-md text-on-surface-variant">
                صلاحية: {adminRoleLabel}
              </span>
              <Link
                to="/admin/requests"
                className="inline-flex items-center gap-gutter-xs font-label text-label-lg text-primary hover:underline"
              >
                <span>عرض الكل</span>
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  arrow_back
                </span>
              </Link>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-right">
              <thead>
                <tr className="border-b border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant">
                  <th className="px-gutter-lg py-gutter-md font-semibold">الطلب / الخدمة</th>
                  <th className="px-gutter-md py-gutter-md font-semibold">المهندس</th>
                  <th className="px-gutter-md py-gutter-md font-semibold">الشعبة</th>
                  <th className="px-gutter-md py-gutter-md font-semibold">التاريخ</th>
                  <th className="px-gutter-md py-gutter-md font-semibold">الحالة</th>
                  <th className="no-print px-gutter-lg py-gutter-md font-semibold">الإجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant font-body text-body-md">
                {loadingRequests ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-lg py-gutter-xl text-center">
                      <span className="inline-flex items-center gap-gutter-sm font-label text-label-md text-on-surface-variant">
                        <span
                          className="material-symbols-outlined animate-spin text-title-md text-primary"
                          aria-hidden="true"
                        >
                          progress_activity
                        </span>
                        جارٍ تحميل الطلبات...
                      </span>
                    </td>
                  </tr>
                ) : reviewQueue.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-gutter-lg py-gutter-xl text-center">
                      <p className="font-body text-body-md text-on-surface-variant">
                        لا توجد طلبات نشطة بانتظار المراجعة حالياً.
                      </p>
                    </td>
                  </tr>
                ) : (
                  reviewQueue.map((req) => {
                    const meta =
                      ADMIN_STATUS_META[req.status] || ADMIN_STATUS_META.pending_review;
                    const refCode = req.referenceCode || req.id.slice(-6).toUpperCase();
                    return (
                      <tr key={req.id}>
                        <td className="px-gutter-lg py-gutter-md">
                          <div className="flex flex-col gap-gutter-xs">
                            <span className="font-semibold text-on-surface">
                              {req.serviceTitle || "خدمة نقابية"}
                            </span>
                            <span
                              dir="ltr"
                              className="tabular-nums w-fit font-mono text-mono-md text-on-surface-variant"
                            >
                              {refCode}
                            </span>
                          </div>
                        </td>
                        <td className="px-gutter-md py-gutter-md text-on-surface-variant">
                          {req.engineerName || "—"}
                        </td>
                        <td className="px-gutter-md py-gutter-md text-on-surface-variant">
                          {req.division || "—"}
                        </td>
                        <td
                          dir="ltr"
                          className="tabular-nums px-gutter-md py-gutter-md text-right font-mono text-mono-md text-on-surface-variant"
                        >
                          {formatDateShort(req.updatedAt || req.createdAt)}
                        </td>
                        <td className="px-gutter-md py-gutter-md">
                          <span
                            className={`whitespace-nowrap rounded-full px-gutter-sm py-gutter-xs font-label text-label-md ${meta.cls}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="no-print px-gutter-lg py-gutter-md">
                          <Link
                            to={
                              req.status === "awaiting_payment"
                                ? "/admin/treasury"
                                : "/admin/requests"
                            }
                            className="inline-flex whitespace-nowrap rounded bg-primary px-gutter-md py-gutter-xs font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-primary-container"
                          >
                            {req.status === "awaiting_payment" ? "الخزينة" : "مراجعة"}
                          </Link>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Row 3: Live Usage Analytics (7) + Audit Log (5) */}
        <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
          {/* Service Usage Analytics */}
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
              <span className="rounded bg-surface-container px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface-variant">
                مجهول الهوية
              </span>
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

          {/* Audit Log & Accountability */}
          <section
            id="audit"
            className="flex flex-col gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg lg:col-span-5"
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
        </div>

        {/* Row 4: Admin Maintenance Tools (Backup & Restore & Seed) */}
        <section className="no-print grid grid-cols-1 gap-gutter-md md:grid-cols-2">
          {/* Backup & Restore Tool */}
          <div className="flex flex-col justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-on-surface">
                النسخ الاحتياطي والاستعادة (JSON)
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                تنزيل نسخة منظّمة من جميع الجداول التشغيلية أو استعادتها بأمان مع معاينة قبل التنفيذ (جدول الصلاحيات مستثنى للحماية).
              </p>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <div className="flex flex-wrap items-center gap-gutter-sm">
                <button
                  type="button"
                  onClick={handleBackup}
                  disabled={backupState.loading}
                  className="inline-flex min-h-10 w-fit items-center justify-center gap-gutter-xs rounded-md bg-inverse-surface px-gutter-md py-gutter-sm font-label text-label-lg text-inverse-on-surface transition-opacity hover:opacity-90 disabled:opacity-60"
                >
                  <span
                    className={`material-symbols-outlined text-title-md ${
                      backupState.loading ? "animate-spin" : ""
                    }`}
                    aria-hidden="true"
                  >
                    {backupState.loading ? "progress_activity" : "download"}
                  </span>
                  <span>تصدير نسخة احتياطية</span>
                </button>

                <label className="inline-flex min-h-10 w-fit cursor-pointer items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    upload
                  </span>
                  <span>استعادة من ملف JSON</span>
                  <input
                    type="file"
                    accept="application/json,.json"
                    onChange={handleSelectRestoreFile}
                    disabled={backupState.loading}
                    className="sr-only"
                  />
                </label>
              </div>
              {backupState.message && (
                <p
                  className={`flex items-center gap-gutter-xs rounded-sm px-gutter-sm py-gutter-xs font-label text-label-md ${
                    backupState.error
                      ? "bg-error-container text-on-error-container"
                      : "bg-secondary-container text-on-secondary-container"
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                    {backupState.error ? "error" : "check_circle"}
                  </span>
                  <span>{backupState.message}</span>
                </p>
              )}
            </div>
          </div>

          {/* Seed Tool */}
          <div className="flex flex-col justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-title text-title-md text-on-surface">
                أداة الأدمن: تهيئة البيانات التجريبية
              </h2>
              <p className="font-body text-body-md text-on-surface-variant">
                تضيف الخدمات والبيانات التجريبية بدون مسح حسابات المهندسين المسجلين.
              </p>
            </div>
            <div className="flex flex-col gap-gutter-sm">
              <button
                type="button"
                onClick={handleSeed}
                disabled={seedState.loading}
                className="inline-flex min-h-10 w-fit items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint disabled:opacity-60"
              >
                <span
                  className={`material-symbols-outlined text-title-md ${
                    seedState.loading ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                >
                  {seedState.loading ? "progress_activity" : "database"}
                </span>
                <span>تهيئة البيانات التجريبية</span>
              </button>
              {seedState.message && (
                <p
                  className={`flex items-center gap-gutter-xs rounded-sm px-gutter-sm py-gutter-xs font-label text-label-md ${
                    seedState.error
                      ? "bg-error-container text-on-error-container"
                      : "bg-secondary-container text-on-secondary-container"
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                    {seedState.error ? "error" : "check_circle"}
                  </span>
                  <span>{seedState.message}</span>
                </p>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Backup Restore Confirmation Modal */}
      <ModalDialog
        open={Boolean(restorePreview)}
        onClose={() => !restoring && setRestorePreview(null)}
        title="معاينة وتأكيد استعادة النسخة الاحتياطية"
        subtitle={
          restorePreview
            ? `${restorePreview.project} • ${String(restorePreview.exportedAt || "").slice(0, 16)}`
            : ""
        }
        size="lg"
      >
        {restorePreview && (
          <div className="flex flex-col gap-gutter-md font-body text-body-md text-on-surface">
            <div className="rounded-lg border border-tertiary/30 bg-tertiary-container p-gutter-md font-label text-label-md text-on-tertiary-container">
              سيتم استعادة <strong className="tabular-nums">{restorePreview.totalRecords}</strong>{" "}
              سجل عبر <strong className="tabular-nums">{Object.keys(restorePreview.counts).length}</strong>{" "}
              جدول. يتم تجاهل جدول صلاحيات المديرين (<code>admins</code>) تلقائياً لمنع تغيير الصلاحيات.
            </div>

            {restorePreview.skippedCollections?.length > 0 && (
              <p className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface-variant">
                جداول تم تجاهلها: {restorePreview.skippedCollections.join("، ")}
              </p>
            )}

            <div className="max-h-52 overflow-y-auto rounded-lg border border-outline-variant">
              <table className="w-full border-collapse text-right font-label text-label-md">
                <thead className="bg-surface-container-low text-on-surface-variant">
                  <tr>
                    <th className="px-gutter-md py-gutter-xs font-semibold">الجدول</th>
                    <th className="px-gutter-md py-gutter-xs font-semibold">عدد السجلات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {Object.entries(restorePreview.counts).map(([key, count]) => (
                    <tr key={key}>
                      <td dir="ltr" className="px-gutter-md py-gutter-xs text-right font-mono">
                        {key}
                      </td>
                      <td className="tabular-nums px-gutter-md py-gutter-xs font-bold text-primary">
                        {count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-gutter-sm sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-gutter-sm rounded-lg border p-gutter-md transition-colors ${
                  restoreMode === "merge"
                    ? "border-primary bg-primary-tint/50"
                    : "border-outline-variant bg-surface-container-low/40"
                }`}
              >
                <input
                  type="radio"
                  name="restore-mode"
                  value="merge"
                  checked={restoreMode === "merge"}
                  onChange={() => setRestoreMode("merge")}
                  className="mt-1 accent-primary"
                />
                <span>
                  <strong className="block font-title text-label-lg">دمج آمن (موصى به)</strong>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    يحدّث السجلات المطابقة ويضيف الجديدة دون حذف البيانات غير الموجودة في الملف.
                  </span>
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-gutter-sm rounded-lg border p-gutter-md transition-colors ${
                  restoreMode === "replace"
                    ? "border-error bg-error-container/50"
                    : "border-outline-variant bg-surface-container-low/40"
                }`}
              >
                <input
                  type="radio"
                  name="restore-mode"
                  value="replace"
                  checked={restoreMode === "replace"}
                  onChange={() => setRestoreMode("replace")}
                  className="mt-1 accent-error"
                />
                <span>
                  <strong className="block font-title text-label-lg">استبدال كامل للجداول</strong>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    يستبدل محتوى كل جدول موجود في الملف بالكامل (قد يحذف السجلات الأحدث).
                  </span>
                </span>
              </label>
            </div>

            <div>
              <label
                htmlFor="restore-confirm-input"
                className="mb-1 block font-label text-label-lg text-on-surface"
              >
                للتأكيد، اكتب كلمة <strong>استعادة</strong> في الخانة التالية:
              </label>
              <input
                id="restore-confirm-input"
                type="text"
                value={restoreConfirmText}
                onChange={(e) => setRestoreConfirmText(e.target.value)}
                placeholder="استعادة"
                className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-gutter-sm">
              <button
                type="button"
                disabled={restoring}
                onClick={() => setRestorePreview(null)}
                className="inline-flex min-h-10 items-center rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface hover:bg-surface-container-low"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={restoring || restoreConfirmText.trim() !== "استعادة"}
                onClick={handleConfirmRestore}
                className={`inline-flex min-h-10 items-center gap-gutter-xs rounded-md px-gutter-md font-label text-label-lg text-on-primary transition-opacity disabled:opacity-50 ${
                  restoreMode === "replace" ? "bg-error" : "bg-primary hover:bg-primary-container"
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-md ${
                    restoring ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                >
                  {restoring ? "progress_activity" : "restore"}
                </span>
                <span>تأكيد الاستعادة الآن</span>
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          {/* Public */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/verify" element={<VerifyLookup />} />
          <Route path="/verify/:certCode" element={<VerifyCert />} />

          {/* Engineer */}
          <Route
            path="/engineer"
            element={
              <RequireRole requiredRole="engineer">
                <EngineerHome />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/new"
            element={
              <RequireRole requiredRole="engineer">
                <NewRequest />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/requests"
            element={
              <RequireRole requiredRole="engineer">
                <MyRequests />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/assistant"
            element={
              <RequireRole requiredRole="engineer">
                <AppShell
                  title="نقيبي الذكي"
                  subtitle="المساعد الرقمي الرسمي لبوابة نقابة المهندسين بالبحيرة"
                >
                  <SyndicateAssistant />
                </AppShell>
              </RequireRole>
            }
          />
          <Route
            path="/engineer/complaints"
            element={
              <RequireRole requiredRole="engineer">
                <ComplaintsPage />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/news"
            element={
              <RequireRole requiredRole="engineer">
                <NewsPage />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/committees"
            element={
              <RequireRole requiredRole="engineer">
                <CommitteesPage />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/offers"
            element={
              <RequireRole requiredRole="engineer">
                <OffersPage />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/opportunities"
            element={
              <RequireRole requiredRole="engineer">
                <OpportunitiesPage />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/library"
            element={
              <RequireRole requiredRole="engineer">
                <LibraryPage />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/education"
            element={
              <RequireRole requiredRole="engineer">
                <EducationPage />
              </RequireRole>
            }
          />
          <Route
            path="/engineer/salaries"
            element={
              <RequireRole requiredRole="engineer">
                <SalaryGuidePage />
              </RequireRole>
            }
          />

          {/* Admin */}
          <Route
            path="/admin"
            element={
              <RequireRole requiredRole="admin">
                <AdminHome />
              </RequireRole>
            }
          />
          <Route
            path="/admin/requests"
            element={
              <RequireRole requiredRole="admin">
                <AdminRequests />
              </RequireRole>
            }
          />
          <Route
            path="/admin/treasury"
            element={
              <RequireRole requiredRole="admin">
                <AdminTreasury />
              </RequireRole>
            }
          />
          <Route
            path="/admin/members"
            element={
              <RequireRole requiredRole="admin">
                <AdminMembers />
              </RequireRole>
            }
          />
          <Route
            path="/admin/news"
            element={
              <RequireRole requiredRole="admin">
                <AdminNews />
              </RequireRole>
            }
          />
          <Route
            path="/admin/complaints"
            element={
              <RequireRole requiredRole="admin">
                <AdminComplaints />
              </RequireRole>
            }
          />
          <Route
            path="/admin/notifications"
            element={
              <RequireRole requiredRole="admin">
                <AdminNotifications />
              </RequireRole>
            }
          />
          <Route
            path="/admin/offers"
            element={
              <RequireRole requiredRole="admin">
                <AdminOffersAndJobs />
              </RequireRole>
            }
          />
          <Route
            path="/admin/hub"
            element={
              <RequireRole requiredRole="admin">
                <AdminContentHub />
              </RequireRole>
            }
          />
          <Route
            path="/admin/radar"
            element={
              <RequireRole requiredRole="admin">
                <AdminRadar />
              </RequireRole>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}