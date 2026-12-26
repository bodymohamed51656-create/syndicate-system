import { Suspense, lazy } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { PwaProvider } from "./context/PwaContext";
import { canManageAdminSection } from "./utils/roles";
import ErrorBoundary from "./components/ErrorBoundary";
import PwaStatusBanner from "./components/pwa/PwaStatusBanner";
import Landing from "./pages/Landing";

// Lazy-loaded pages & modules for route-level code splitting
const AppShell = lazy(() => import("./components/AppShell"));
const SyndicateAssistant = lazy(() => import("./components/SyndicateAssistant"));
const Login = lazy(() => import("./pages/Login"));
const VerifyLookup = lazy(() => import("./pages/VerifyLookup"));
const VerifyCert = lazy(() => import("./pages/VerifyCert"));
const EngineerHome = lazy(() => import("./pages/EngineerHome"));
const EngineerProfile = lazy(() => import("./pages/EngineerProfile"));
const NewRequest = lazy(() => import("./pages/NewRequest"));
const MyRequests = lazy(() => import("./pages/MyRequests"));
const ComplaintsPage = lazy(() => import("./pages/ComplaintsPage"));
const NewsPage = lazy(() => import("./pages/NewsPage"));
const CommitteesPage = lazy(() => import("./pages/CommitteesPage"));
const OffersPage = lazy(() => import("./pages/OffersPage"));
const OpportunitiesPage = lazy(() => import("./pages/OpportunitiesPage"));
const LibraryPage = lazy(() => import("./pages/LibraryPage"));
const EducationPage = lazy(() => import("./pages/EducationPage"));
const SalaryGuidePage = lazy(() => import("./pages/SalaryGuidePage"));
const AdminHome = lazy(() => import("./pages/AdminHome"));
const AdminRequests = lazy(() => import("./pages/AdminRequests"));
const AdminTreasury = lazy(() => import("./pages/AdminTreasury"));
const AdminMembers = lazy(() => import("./pages/AdminMembers"));
const AdminNews = lazy(() => import("./pages/AdminNews"));
const AdminComplaints = lazy(() => import("./pages/AdminComplaints"));
const AdminNotifications = lazy(() => import("./pages/AdminNotifications"));
const AdminOffersAndJobs = lazy(() => import("./pages/AdminOffersAndJobs"));
const AdminContentHub = lazy(() => import("./pages/AdminContentHub"));
const AdminRadar = lazy(() => import("./pages/AdminRadar"));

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
  const { user, role, adminRole, loading, authError, retryProfileLoad, logout } = useAuth();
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
  if (
    requiredRole === "admin" &&
    requiredSection &&
    !canManageAdminSection(adminRole, requiredSection)
  ) {
    return <Navigate to="/admin" replace />;
  }
  return children;
}

export default function App() {
  return (
    <PwaProvider>
      <AuthProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <Suspense fallback={<FullPageLoader />}>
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
                path="/engineer/profile"
                element={
                  <RequireRole requiredRole="engineer">
                    <EngineerProfile />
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
                  <RequireRole requiredRole="admin" requiredSection="overview">
                    <AdminHome />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/requests"
                element={
                  <RequireRole requiredRole="admin" requiredSection="requests">
                    <AdminRequests />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/treasury"
                element={
                  <RequireRole requiredRole="admin" requiredSection="treasury">
                    <AdminTreasury />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/members"
                element={
                  <RequireRole requiredRole="admin" requiredSection="members">
                    <AdminMembers />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/news"
                element={
                  <RequireRole requiredRole="admin" requiredSection="news">
                    <AdminNews />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/complaints"
                element={
                  <RequireRole requiredRole="admin" requiredSection="complaints">
                    <AdminComplaints />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/notifications"
                element={
                  <RequireRole requiredRole="admin" requiredSection="notifications">
                    <AdminNotifications />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/offers"
                element={
                  <RequireRole requiredRole="admin" requiredSection="offers">
                    <AdminOffersAndJobs />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/hub"
                element={
                  <RequireRole requiredRole="admin" requiredSection="committees">
                    <AdminContentHub />
                  </RequireRole>
                }
              />
              <Route
                path="/admin/radar"
                element={
                  <RequireRole requiredRole="admin" requiredSection="radar">
                    <AdminRadar />
                  </RequireRole>
                }
              />

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <PwaStatusBanner />
        </ErrorBoundary>
      </BrowserRouter>
    </AuthProvider>
    </PwaProvider>
  );
}