import { Suspense, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { NavLink, Outlet, useLocation, useNavigate, useOutletContext } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { PersistentShellContext } from "../context/PersistentShellContext";
import { prefetchRoute } from "../routes/routeLoaders";
import { subscribeMyRequests } from "../services/requestsService";
import { canManageAdminSection } from "../utils/roles";
import { lockBackgroundScroll } from "../utils/scrollLock";
import NotificationsBell from "./NotificationsBell";
import GlobalSearch from "./GlobalSearch";
import InstallAppButton from "./pwa/InstallAppButton";
import BrandLogo from "./ui/BrandLogo";
import IconTooltip from "./ui/IconTooltip";

const ENGINEER_NAV_GROUPS = [
  {
    label: "الخدمات",
    items: [
      { to: "/engineer", label: "الرئيسية", icon: "grid_view", end: true },
      { to: "/engineer/new", label: "طلب جديد", icon: "post_add" },
      { to: "/engineer/assistant", label: "نقيبي الذكي", icon: "smart_toy" },
    ],
  },
  {
    label: "المتابعة",
    items: [
      { to: "/engineer/requests", label: "طلباتي", icon: "assignment", badgeKey: "activeRequests" },
      { to: "/engineer/complaints", label: "الشكاوى والمقترحات", icon: "chat_bubble_outline" },
    ],
  },
  {
    label: "المجتمع والفرص",
    items: [
      { to: "/engineer/news", label: "الأخبار والفعاليات", icon: "newspaper" },
      { to: "/engineer/committees", label: "اللجان النقابية", icon: "groups" },
      { to: "/engineer/offers", label: "العروض والخصومات", icon: "local_offer" },
      { to: "/engineer/opportunities", label: "الوظائف والتدريب", icon: "work" },
      { to: "/engineer/library", label: "المكتبة الهندسية", icon: "menu_book" },
      { to: "/engineer/education", label: "الخدمات التعليمية", icon: "school" },
      { to: "/engineer/salaries", label: "دليل الرواتب", icon: "bar_chart" },
    ],
  },
];

const ADMIN_NAV = [
  { to: "/admin", label: "قائمة عملي", icon: "grid_view", section: "overview", end: true },
  { to: "/admin/requests", label: "الطلبات", icon: "assignment", section: "requests" },
  { to: "/admin/treasury", label: "الخزينة", icon: "schedule", section: "treasury" },
  { to: "/admin/members", label: "الأعضاء والشهادات", icon: "groups", section: "members" },
  { to: "/admin/news", label: "الأخبار والفعاليات", icon: "newspaper", section: "news" },
  { to: "/admin/complaints", label: "الشكاوى والمقترحات", icon: "chat_bubble_outline", section: "complaints" },
  { to: "/admin/notifications", label: "الإشعارات", icon: "notifications", section: "notifications" },
  { to: "/admin/offers", label: "العروض والوظائف", icon: "local_offer", section: "offers" },
  { to: "/admin/hub", label: "اللجان والمحتوى المعرفي", icon: "hub", section: "committees" },
  { to: "/admin/radar", label: "الرادار والتقارير", icon: "bar_chart", section: "radar" },
  { to: "/admin/staff", label: "الموظفون والصلاحيات", icon: "admin_panel_settings", section: "staff" },
];

const ACTIVE_REQUEST_STATUSES = new Set(["pending_review", "needs_info", "awaiting_payment"]);

function InlineRouteLoadingBar() {
  return (
    <div className="relative min-h-[40vh]">
      <div className="fixed inset-x-0 top-14 z-40 h-[2.5px] overflow-hidden bg-primary-tint sm:top-[72px] lg:right-72">
        <div className="route-progress-bar h-full w-full bg-primary" />
      </div>
    </div>
  );
}

function ShellFrame({
  titleContent,
  actionContent,
  titleSlotRef,
  actionSlotRef,
  children,
}) {
  const { user, role, adminRole, profile, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isAdmin = role === "admin";
  const showGlobalSearch = pathname === "/engineer" || pathname === "/admin";
  const visibleAdminNav = isAdmin
    ? ADMIN_NAV.filter((item) => canManageAdminSection(adminRole, item.section))
    : [];
  const [activeRequestCount, setActiveRequestCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const drawerNavRef = useRef(null);

  useEffect(() => {
    if (isAdmin || !user?.uid) {
      return undefined;
    }

    const unsub = subscribeMyRequests(
      user.uid,
      (list) => {
        const count = list.filter((req) => ACTIVE_REQUEST_STATUSES.has(req.status)).length;
        setActiveRequestCount(count);
      },
      () => setActiveRequestCount(0)
    );

    return () => unsub();
  }, [isAdmin, user?.uid]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const unlockScroll = lockBackgroundScroll(drawerNavRef.current);
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    const handleResize = () => {
      if (window.innerWidth >= 1024) setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleResize);
    return () => {
      unlockScroll();
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleResize);
    };
  }, [mobileMenuOpen]);

  const displayedActiveCount = isAdmin || !user?.uid ? 0 : activeRequestCount;

  const handleLogout = async () => {
    setMobileMenuOpen(false);
    navigate("/", { replace: true });
    await logout();
  };

  const renderNavLink = ({ to, label, icon, end, badgeKey }) => {
    const badgeCount = badgeKey === "activeRequests" ? displayedActiveCount : 0;

    return (
      <NavLink
        key={to}
        to={to}
        end={end}
        onMouseEnter={() => prefetchRoute(to)}
        onFocus={() => prefetchRoute(to)}
        onTouchStart={() => prefetchRoute(to)}
        onClick={() => setMobileMenuOpen(false)}
        className={({ isActive }) =>
          `flex items-center justify-between gap-gutter-sm rounded-lg px-gutter-md py-gutter-sm font-label text-label-lg transition-all duration-200 ${
            isActive
              ? "bg-primary-tint font-bold text-on-primary-tint shadow-[inset_0_0_0_1px_rgba(var(--theme-primary-rgb),0.14)]"
              : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
          }`
        }
      >
        <span className="flex min-w-0 items-center gap-gutter-sm">
          <span className="material-symbols-outlined shrink-0 text-title-lg" aria-hidden="true">
            {icon}
          </span>
          <span className="truncate">{label}</span>
        </span>

        {badgeCount > 0 && (
          <span className="tabular-nums flex h-5 min-w-[20px] shrink-0 items-center justify-center rounded-full bg-primary px-1.5 font-label text-[10px] font-bold text-on-primary">
            {badgeCount > 9 ? "9+" : badgeCount}
          </span>
        )}
      </NavLink>
    );
  };

  const accountLabel =
    profile?.fullName ||
    user?.displayName ||
    user?.email ||
    (isAdmin ? "مسؤول النقابة" : "مهندس");

  return (
    <div className="flex min-h-screen bg-surface font-body text-on-surface antialiased">
      <a
        href="#main-content"
        className="no-print sr-only focus:not-sr-only focus:fixed focus:right-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:font-label focus:text-label-lg focus:text-on-primary"
      >
        تخطي إلى المحتوى الرئيسي
      </a>

      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
          className="no-print fixed inset-0 z-30 touch-none bg-on-surface/45 backdrop-blur-[2px] lg:hidden"
        />
      )}

      {/* Persistent Sidebar (Desktop + Smooth Mobile Drawer) */}
      <aside
        className={`no-print w-[min(86vw,312px)] shrink-0 flex-col border-l border-outline-variant/80 bg-surface-container-lowest lg:w-72 ${
          mobileMenuOpen ? "drawer-enter-rtl fixed inset-y-0 right-0 z-40 flex h-[100dvh] shadow-2xl" : "hidden"
        } lg:sticky lg:top-0 lg:flex lg:h-screen lg:shadow-none`}
      >
        {/* Brand Header */}
        <div className="flex h-16 shrink-0 items-center justify-between gap-gutter-sm border-b border-outline-variant/80 px-4 sm:h-[72px] sm:px-gutter-lg">
          <div className="flex min-w-0 items-center gap-gutter-sm">
            <BrandLogo className="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-title text-title-md leading-tight text-on-surface sm:text-title-lg">
                البوابة الرقمية
              </span>
              <span className="truncate font-label text-label-sm text-secondary sm:text-label-md">
                {isAdmin ? "لوحة الإدارة المركزية" : "نقابة المهندسين بالبحيرة"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="إغلاق القائمة"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface lg:hidden"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav
          ref={drawerNavRef}
          className="flex-1 overflow-y-auto overscroll-contain p-gutter-md"
          aria-label="القائمة الجانبية"
        >
          {isAdmin ? (
            <div className="flex flex-col gap-gutter-xs">{visibleAdminNav.map(renderNavLink)}</div>
          ) : (
            <div className="flex flex-col gap-gutter-lg">
              {ENGINEER_NAV_GROUPS.map((group) => (
                <div key={group.label} className="flex flex-col gap-gutter-xs">
                  <span className="px-gutter-md font-label text-label-md text-on-surface-variant">
                    {group.label}
                  </span>
                  <div className="flex flex-col gap-gutter-xs">
                    {group.items.map(renderNavLink)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </nav>

        {/* Mobile-Only Drawer Account Footer (keeps mobile top bar spacious & touch-friendly) */}
        <div className="pb-safe flex shrink-0 flex-col gap-2.5 border-t border-outline-variant/80 bg-surface-container-low/60 p-4 sm:hidden">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate font-title text-sm font-bold text-on-surface">
                {accountLabel}
              </p>
              <p className="truncate font-label text-xs text-on-surface-variant">
                {isAdmin ? "حساب إدارة النقابة" : profile?.division || "عضو نقابة المهندسين"}
              </p>
            </div>
            {!isAdmin && (
              <NavLink
                to="/engineer/profile"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg bg-primary-tint px-3 py-1.5 font-label text-xs font-bold text-on-primary-tint"
              >
                <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                  person
                </span>
                <span>ملفي</span>
              </NavLink>
            )}
          </div>
          <InstallAppButton variant="sidebar" />
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-error/25 bg-error-container/50 px-3 py-2 font-label text-sm font-semibold text-on-error-container transition-colors active:bg-error-container"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              logout
            </span>
            <span>تسجيل الخروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header Bar (Compact & Uncrowded on Mobile, Full Utility Bar on >= sm) */}
        <header className="no-print sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-outline-variant/80 bg-surface-container-lowest/95 px-3 backdrop-blur-md sm:h-[72px] sm:gap-gutter-md sm:px-gutter-xl">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-gutter-sm">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح القائمة الجانبية"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface active:bg-surface-container lg:hidden"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                menu
              </span>
            </button>

            <div ref={titleSlotRef} className="min-w-0 flex-1">
              {titleContent}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <div ref={actionSlotRef} className="flex shrink-0 items-center">
              {actionContent}
            </div>

            {/* Portal Utility Icons (Ghost, Borderless) */}
            <div className="flex items-center gap-0.5">
              {showGlobalSearch && <GlobalSearch />}
              <span className="hidden sm:inline-flex">
                <InstallAppButton variant="navbar-icon" />
              </span>
              {!isAdmin && <NotificationsBell />}
            </div>

            {/* Clean Hairline Divider between Portal Tools & Account Controls */}
            <span
              aria-hidden="true"
              className="mx-0.5 hidden h-5 w-px shrink-0 bg-outline-variant/80 sm:block"
            />

            {/* Account Controls (Distinct Circular Profile + Calm Logout) */}
            <div className="flex items-center gap-1">
              {!isAdmin && (
                <IconTooltip label="ملفي وحسابي" align="center">
                  <NavLink
                    to="/engineer/profile"
                    onMouseEnter={() => prefetchRoute("/engineer/profile")}
                    onFocus={() => prefetchRoute("/engineer/profile")}
                    onTouchStart={() => prefetchRoute("/engineer/profile")}
                    aria-label={`ملفي وحسابي — ${accountLabel}`}
                    className={({ isActive }) =>
                      `inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all duration-150 ${
                        isActive
                          ? "bg-primary text-on-primary ring-2 ring-primary/25"
                          : "bg-primary-tint text-on-primary-tint ring-1 ring-primary/15 hover:bg-primary hover:text-on-primary"
                      }`
                    }
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      person
                    </span>
                  </NavLink>
                </IconTooltip>
              )}
              <span className="hidden sm:inline-flex">
                <IconTooltip label="تسجيل الخروج" align="left">
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="تسجيل الخروج"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors duration-150 hover:bg-error-container/75 hover:text-error"
                  >
                    <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                      logout
                    </span>
                  </button>
                </IconTooltip>
              </span>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-3.5 py-4 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:px-gutter-xl sm:py-gutter-lg lg:pb-gutter-xl"
        >
          {children}
        </main>
      </div>
    </div>
  );
}

/**
 * Persistent layout route that keeps the sidebar, navbar, notifications bell,
 * and active-request badge mounted across route changes while only the page
 * body and title smoothly animate.
 */
export function AppShellLayout() {
  const [titleSlotEl, setTitleSlotEl] = useState(null);
  const [actionSlotEl, setActionSlotEl] = useState(null);
  const slotsValue = useMemo(
    () => ({ titleSlotEl, actionSlotEl }),
    [titleSlotEl, actionSlotEl]
  );

  return (
    <PersistentShellContext.Provider value={slotsValue}>
      <ShellFrame titleSlotRef={setTitleSlotEl} actionSlotRef={setActionSlotEl}>
        <Suspense fallback={<InlineRouteLoadingBar />}>
          <Outlet context={slotsValue} />
        </Suspense>
      </ShellFrame>
    </PersistentShellContext.Provider>
  );
}

export default function AppShell({ title, subtitle, children, headerAction }) {
  const { pathname } = useLocation();
  const outletSlots = useOutletContext();
  const contextSlots = useContext(PersistentShellContext);
  const persistent = outletSlots || contextSlots;

  const headerTitleNode = (
    <div key={pathname} className="page-header-enter flex min-w-0 flex-col">
      <h1 className="truncate font-headline text-[16px] font-bold leading-snug text-on-surface sm:text-headline-sm">
        {title}
      </h1>
      {subtitle && (
        <p className="hidden truncate font-label text-label-md text-on-surface-variant sm:block">
          {subtitle}
        </p>
      )}
    </div>
  );

  if (persistent) {
    return (
      <>
        {persistent.titleSlotEl && createPortal(headerTitleNode, persistent.titleSlotEl)}
        {persistent.actionSlotEl && headerAction
          ? createPortal(headerAction, persistent.actionSlotEl)
          : null}
        <div key={pathname} className="page-stage-enter">
          {children}
        </div>
      </>
    );
  }

  return (
    <ShellFrame titleContent={headerTitleNode} actionContent={headerAction}>
      <div key={pathname} className="page-stage-enter">
        {children}
      </div>
    </ShellFrame>
  );
}
