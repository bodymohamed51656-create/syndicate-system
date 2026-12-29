export const ROUTE_LOADERS = {
  "/login": () => import("../pages/Login"),
  "/verify": () => import("../pages/VerifyLookup"),
  "/verify/:certCode": () => import("../pages/VerifyCert"),
  "/engineer": () => import("../pages/EngineerHome"),
  "/engineer/profile": () => import("../pages/EngineerProfile"),
  "/engineer/new": () => import("../pages/NewRequest"),
  "/engineer/requests": () => import("../pages/MyRequests"),
  "/engineer/assistant": () => import("../components/SyndicateAssistant"),
  "/engineer/complaints": () => import("../pages/ComplaintsPage"),
  "/engineer/news": () => import("../pages/NewsPage"),
  "/engineer/committees": () => import("../pages/CommitteesPage"),
  "/engineer/offers": () => import("../pages/OffersPage"),
  "/engineer/opportunities": () => import("../pages/OpportunitiesPage"),
  "/engineer/library": () => import("../pages/LibraryPage"),
  "/engineer/education": () => import("../pages/EducationPage"),
  "/engineer/salaries": () => import("../pages/SalaryGuidePage"),
  "/admin": () => import("../pages/AdminHome"),
  "/admin/requests": () => import("../pages/AdminRequests"),
  "/admin/treasury": () => import("../pages/AdminTreasury"),
  "/admin/members": () => import("../pages/AdminMembers"),
  "/admin/news": () => import("../pages/AdminNews"),
  "/admin/complaints": () => import("../pages/AdminComplaints"),
  "/admin/notifications": () => import("../pages/AdminNotifications"),
  "/admin/offers": () => import("../pages/AdminOffersAndJobs"),
  "/admin/hub": () => import("../pages/AdminContentHub"),
  "/admin/radar": () => import("../pages/AdminRadar"),
  "/admin/staff": () => import("../pages/AdminStaff"),
};

const prefetched = new Set();

/**
 * Warms up a lazy route chunk before navigation so route transitions happen
 * without flashing the Suspense loader.
 */
export function prefetchRoute(path) {
  if (!path || typeof path !== "string") return;
  const cleanPath = path.split(/[?#]/)[0];
  if (prefetched.has(cleanPath)) return;
  const loader = ROUTE_LOADERS[cleanPath];
  if (!loader) return;
  prefetched.add(cleanPath);
  loader().catch(() => {
    prefetched.delete(cleanPath);
  });
}
