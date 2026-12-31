import { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AccessibilityProvider } from "./context/AccessibilityContext";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { PwaProvider } from "./context/PwaContext";
import { ToastProvider } from "./context/ToastContext";
import { ROUTE_LOADERS } from "./routes/routeLoaders";
import { canManageAdminSection } from "./utils/roles";
import AppShell, { AppShellLayout } from "./components/AppShell";
import EmailVerificationGate from "./components/auth/EmailVerificationGate";
import ErrorBoundary from "./components/ErrorBoundary";
import PwaStatusBanner from "./components/pwa/PwaStatusBanner";
import Landing from "./pages/Landing";

// Lazy-loaded pages & modules for route-level code splitting
const SyndicateAssistant = lazy(ROUTE_LOADERS["/engineer/assistant"]);
const Login = lazy(ROUTE_LOADERS["/login"]);
const VerifyLookup = lazy(ROUTE_LOADERS["/verify"]);
const VerifyCert = lazy(ROUTE_LOADERS["/verify/:certCode"]);
const EngineerHome = lazy(ROUTE_LOADERS["/engineer"]);
const EngineerProfile = lazy(ROUTE_LOADERS["/engineer/profile"]);
const NewRequest = lazy(ROUTE_LOADERS["/engineer/new"]);
const MyRequests = lazy(ROUTE_LOADERS["/engineer/requests"]);
const ComplaintsPage = lazy(ROUTE_LOADERS["/engineer/complaints"]);
const NewsPage = lazy(ROUTE_LOADERS["/engineer/news"]);
const CommitteesPage = lazy(ROUTE_LOADERS["/engineer/committees"]);
const OffersPage = lazy(ROUTE_LOADERS["/engineer/offers"]);
const OpportunitiesPage = lazy(ROUTE_LOADERS["/engineer/opportunities"]);
const LibraryPage = lazy(ROUTE_LOADERS["/engineer/library"]);
const EducationPage = lazy(ROUTE_LOADERS["/engineer/education"]);
const SalaryGuidePage = lazy(ROUTE_LOADERS["/engineer/salaries"]);
const AdminHome = lazy(ROUTE_LOADERS["/admin"]);
const AdminRequests = lazy(ROUTE_LOADERS["/admin/requests"]);
const AdminTreasury = lazy(ROUTE_LOADERS["/admin/treasury"]);
const AdminMembers = lazy(ROUTE_LOADERS["/admin/members"]);
const AdminNews = lazy(ROUTE_LOADERS["/admin/news"]);
const AdminComplaints = lazy(ROUTE_LOADERS["/admin/complaints"]);
const AdminNotifications = lazy(ROUTE_LOADERS["/admin/notifications"]);
const AdminOffersAndJobs = lazy(ROUTE_LOADERS["/admin/offers"]);
const AdminContentHub = lazy(ROUTE_LOADERS["/admin/hub"]);
const AdminRadar = lazy(ROUTE_LOADERS["/admin/radar"]);
const AdminStaff = lazy(ROUTE_LOADERS["/admin/staff"]);

function ScrollToTopOnRoute() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) return;
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);
  return null;
}

function PublicRouteStage({ children }) {
  const { pathname } = useLocation();
  return (
    <div key={pathname} className="page-stage-enter min-h-screen">
      {children}
    </div>
  );
}

function RouteTransitionFallback() {
  return (
    <div className="min-h-screen bg-surface font-body text-on-surface-variant">
      <div className="fixed inset-x-0 top-0 z-50 h-[3px] overflow-hidden bg-primary-tint">
        <div className="route-progress-bar h-full w-full bg-primary" />
      </div>
    </div>
  );
}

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

function RequireRole({ requiredRole, requiredSection, children }) {
  const {
    user,
    role,
    adminRole,
    needsEmailVerification,
    loading,
    authError,
    retryProfileLoad,
    logout,
  } = useAuth();
  const location = useLocation();
  if (loading) return <FullPageLoader />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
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
  if (requiredRole === "engineer" && needsEmailVerification) {
    return <EmailVerificationGate />;
  }
  if (
    requiredRole === "admin" &&
    requiredSection &&
    !canManageAdminSection(adminRole, requiredSection)
  ) {
    return <Navigate to="/admin" replace />;
  }
  return children;
}

function RequireAdminSection({ section, children }) {
  const { adminRole } = useAuth();
  if (section && !canManageAdminSection(adminRole, section)) {
    return <Navigate to="/admin" replace />;
  }
  return children;
}

export default function App() {
  return (
    <AccessibilityProvider>
      <PwaProvider>
        <ToastProvider>
          <AuthProvider>
          <BrowserRouter>
          <ScrollToTopOnRoute />
          <ErrorBoundary>
            <Suspense fallback={<RouteTransitionFallback />}>
              <Routes>
              {/* Public */}
              <Route path="/" element={<PublicRouteStage><Landing /></PublicRouteStage>} />
              <Route path="/login" element={<PublicRouteStage><Login /></PublicRouteStage>} />
              <Route path="/verify" element={<PublicRouteStage><VerifyLookup /></PublicRouteStage>} />
              <Route path="/verify/:certCode" element={<PublicRouteStage><VerifyCert /></PublicRouteStage>} />

              {/* Engineer (Persistent AppShellLayout) */}
              <Route
                element={
                  <RequireRole requiredRole="engineer">
                    <AppShellLayout />
                  </RequireRole>
                }
              >
                <Route path="/engineer" element={<EngineerHome />} />
                <Route path="/engineer/profile" element={<EngineerProfile />} />
                <Route path="/engineer/new" element={<NewRequest />} />
                <Route path="/engineer/requests" element={<MyRequests />} />
                <Route
                  path="/engineer/assistant"
                  element={
                    <AppShell
                      title="نقيبي الذكي"
                      subtitle="المساعد الرقمي الرسمي لبوابة نقابة المهندسين بالبحيرة"
                    >
                      <SyndicateAssistant />
                    </AppShell>
                  }
                />
                <Route path="/engineer/complaints" element={<ComplaintsPage />} />
                <Route path="/engineer/news" element={<NewsPage />} />
                <Route path="/engineer/committees" element={<CommitteesPage />} />
                <Route path="/engineer/offers" element={<OffersPage />} />
                <Route path="/engineer/opportunities" element={<OpportunitiesPage />} />
                <Route path="/engineer/library" element={<LibraryPage />} />
                <Route path="/engineer/education" element={<EducationPage />} />
                <Route path="/engineer/salaries" element={<SalaryGuidePage />} />
              </Route>

              {/* Admin (Persistent AppShellLayout) */}
              <Route
                element={
                  <RequireRole requiredRole="admin" requiredSection="overview">
                    <AppShellLayout />
                  </RequireRole>
                }
              >
                <Route path="/admin" element={<AdminHome />} />
                <Route
                  path="/admin/requests"
                  element={
                    <RequireAdminSection section="requests">
                      <AdminRequests />
                    </RequireAdminSection>
                  }
                />
                <Route
                  path="/admin/treasury"
                  element={
                    <RequireAdminSection section="treasury">
                      <AdminTreasury />
                    </RequireAdminSection>
                  }
                />
                <Route
                  path="/admin/members"
                  element={
                    <RequireAdminSection section="members">
                      <AdminMembers />
                    </RequireAdminSection>
                  }
                />
                <Route
                  path="/admin/news"
                  element={
                    <RequireAdminSection section="news">
                      <AdminNews />
                    </RequireAdminSection>
                  }
                />
                <Route
                  path="/admin/complaints"
                  element={
                    <RequireAdminSection section="complaints">
                      <AdminComplaints />
                    </RequireAdminSection>
                  }
                />
                <Route
                  path="/admin/notifications"
                  element={
                    <RequireAdminSection section="notifications">
                      <AdminNotifications />
                    </RequireAdminSection>
                  }
                />
                <Route
                  path="/admin/offers"
                  element={
                    <RequireAdminSection section="offers">
                      <AdminOffersAndJobs />
                    </RequireAdminSection>
                  }
                />
                <Route
                  path="/admin/hub"
                  element={
                    <RequireAdminSection section="committees">
                      <AdminContentHub />
                    </RequireAdminSection>
                  }
                />
                <Route
                  path="/admin/radar"
                  element={
                    <RequireAdminSection section="radar">
                      <AdminRadar />
                    </RequireAdminSection>
                  }
                />
                <Route
                  path="/admin/staff"
                  element={
                    <RequireAdminSection section="staff">
                      <AdminStaff />
                    </RequireAdminSection>
                  }
                />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <PwaStatusBanner />
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
    </ToastProvider>
    </PwaProvider>
    </AccessibilityProvider>
  );
}