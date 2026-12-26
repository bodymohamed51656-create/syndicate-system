import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { subscribeMyRequests } from "../services/requestsService";
import { canManageAdminSection } from "../utils/roles";
import NotificationsBell from "./NotificationsBell";
import GlobalSearch from "./GlobalSearch";
import InstallAppButton from "./pwa/InstallAppButton";
import BrandLogo from "./ui/BrandLogo";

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
      { to: "/engineer/profile", label: "ملفي وحسابي", icon: "person" },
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
];

const ENGINEER_FLAT_NAV = ENGINEER_NAV_GROUPS.flatMap((group) => group.items);
const ACTIVE_REQUEST_STATUSES = new Set(["pending_review", "needs_info", "awaiting_payment"]);

export default function AppShell({ title, subtitle, children, headerAction }) {
  const { user, role, adminRole, profile, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = role === "admin";
  const visibleAdminNav = isAdmin
    ? ADMIN_NAV.filter((item) => canManageAdminSection(adminRole, item.section))
    : [];
  const [activeRequestCount, setActiveRequestCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setMobileMenuOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  const displayedActiveCount = isAdmin || !user?.uid ? 0 : activeRequestCount;
  const mobileItems = isAdmin ? visibleAdminNav.slice(0, 4) : ENGINEER_FLAT_NAV.slice(0, 5);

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
        onClick={() => setMobileMenuOpen(false)}
        className={({ isActive }) =>
          `flex items-center justify-between gap-gutter-sm px-gutter-md py-gutter-sm rounded font-label text-label-lg transition-colors duration-state-change ${
            isActive
              ? "bg-primary-tint text-on-primary-tint"
              : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
          }`
        }
      >
        <span className="flex min-w-0 items-center gap-gutter-sm">
          <span className="material-symbols-outlined text-title-lg shrink-0" aria-hidden="true">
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
          className="no-print fixed inset-0 z-30 bg-on-surface/40 lg:hidden"
        />
      )}

      {/* Persistent Sidebar (Desktop + Mobile Drawer) */}
      <aside
        className={`no-print shrink-0 flex-col border-l border-outline-variant bg-surface-container-lowest w-72 ${
          mobileMenuOpen
            ? "fixed inset-y-0 right-0 z-40 flex h-full"
            : "hidden"
        } lg:sticky lg:top-0 lg:flex lg:h-screen`}
      >
        {/* Brand Header */}
        <div className="flex h-[72px] shrink-0 items-center justify-between gap-gutter-sm border-b border-outline-variant px-gutter-lg">
          <div className="flex min-w-0 items-center gap-gutter-sm">
            <BrandLogo className="h-10 w-10 shrink-0" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-title text-title-lg leading-tight text-on-surface">
                البوابة الرقمية
              </span>
              <span className="truncate font-label text-label-md text-secondary">
                {isAdmin ? "لوحة الإدارة المركزية" : "نقابة المهندسين بالبحيرة"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="إغلاق القائمة"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface lg:hidden"
          >
            <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto p-gutter-md" aria-label="القائمة الجانبية">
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

        {/* Member Profile Footer */}
        <div className="flex shrink-0 flex-col gap-gutter-sm border-t border-outline-variant p-gutter-md">
          {isAdmin ? (
            <div className="flex flex-col gap-gutter-xs rounded border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm">
              <span className="font-label text-label-md text-on-surface-variant">
                الحساب الحالي
              </span>
              <span className="truncate font-title text-title-md text-on-surface">
                {accountLabel}
              </span>
            </div>
          ) : (
            <NavLink
              to="/engineer/profile"
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center justify-between gap-2 rounded border px-gutter-md py-gutter-sm transition-colors duration-state-change ${
                  isActive
                    ? "border-primary bg-primary-tint text-on-primary-tint"
                    : "border-outline-variant bg-surface-container-low text-on-surface hover:border-primary"
                }`
              }
            >
              <div className="flex min-w-0 flex-col gap-gutter-xs">
                <span className="font-label text-label-md text-on-surface-variant">
                  ملفي وحسابي
                </span>
                <span className="truncate font-title text-title-md text-on-surface">
                  {accountLabel}
                </span>
              </div>
              <span
                className="material-symbols-outlined shrink-0 text-title-md text-on-surface-variant"
                aria-hidden="true"
              >
                chevron_left
              </span>
            </NavLink>
          )}

          <InstallAppButton variant="sidebar" />

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex w-full items-center justify-center gap-gutter-xs rounded px-gutter-md py-gutter-sm font-label text-label-md text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low hover:text-primary"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              logout
            </span>
            <span>تبديل الحساب / خروج</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header Bar */}
        <header className="no-print sticky top-0 z-20 flex h-[72px] items-center justify-between gap-gutter-md border-b border-outline-variant bg-surface-container-lowest/95 px-gutter-md backdrop-blur sm:px-gutter-xl">
          <div className="flex min-w-0 items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="فتح القائمة الجانبية"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface text-on-surface transition-colors duration-state-change hover:bg-surface-container-low lg:hidden"
            >
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                menu
              </span>
            </button>

            <div className="flex min-w-0 flex-col">
              <h1 className="truncate font-headline text-title-lg text-on-surface sm:text-headline-sm">
                {title}
              </h1>
              {subtitle && (
                <p className="truncate font-label text-label-md text-on-surface-variant">
                  {subtitle}
                </p>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-gutter-sm">
            {headerAction}
            <GlobalSearch />
            {!isAdmin && <NotificationsBell />}
            <button
              type="button"
              onClick={handleLogout}
              aria-label="تسجيل الخروج"
              title="خروج"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-container-lowest text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low hover:text-primary lg:hidden"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                logout
              </span>
            </button>
          </div>
        </header>

        <main
          id="main-content"
          className="mx-auto w-full max-w-7xl flex-1 px-gutter-md py-gutter-lg pb-24 sm:px-gutter-xl lg:pb-gutter-xl"
        >
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        aria-label="التنقل السفلي"
        className="no-print fixed inset-x-0 bottom-0 z-30 border-t border-outline-variant bg-surface-container-lowest lg:hidden"
      >
        <div className={`grid ${isAdmin ? "grid-cols-4" : "grid-cols-5"}`}>
          {mobileItems.map(({ to, label, icon, end, badgeKey }) => {
            const badgeCount = badgeKey === "activeRequests" ? displayedActiveCount : 0;
            return (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `relative flex flex-col items-center justify-center gap-gutter-xs px-1 py-2.5 font-label text-[11px] font-semibold transition-colors duration-state-change ${
                    isActive ? "text-primary" : "text-on-surface-variant"
                  }`
                }
              >
                <span className="relative flex items-center justify-center">
                  <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                    {icon}
                  </span>
                  {badgeCount > 0 && (
                    <span className="tabular-nums absolute -left-2.5 -top-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-primary px-1 text-[9px] font-bold text-on-primary">
                      {badgeCount > 9 ? "9+" : badgeCount}
                    </span>
                  )}
                </span>
                <span className="max-w-full truncate">{label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}