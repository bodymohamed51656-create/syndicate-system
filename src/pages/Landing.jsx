import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import LandingHero from "../components/landing/LandingHero";
import LandingUpdatesSection from "../components/landing/LandingUpdatesSection";
import InstallAppButton from "../components/pwa/InstallAppButton";
import BrandLogo from "../components/ui/BrandLogo";
import { useAuth } from "../context/AuthContext";
import {
  LANDING_TABS,
  SYSTEM_GOALS,
  THREE_CORE_SERVICES,
  WORKFLOW_STEPS,
} from "../data/landingContent";
import { subscribeCommittees } from "../services/committeesService";
import { subscribePublishedLibrary } from "../services/libraryService";
import { subscribePublishedNews } from "../services/newsService";
import { subscribeActiveOffers } from "../services/offersService";
import { subscribePublishedOpportunities } from "../services/opportunitiesService";
import { subscribeServices } from "../services/requestsService";
import { todayCairoIso } from "../utils/date";
import { lockBackgroundScroll } from "../utils/scrollLock";

export default function Landing() {
  const {
    user,
    role,
    loading: authLoading,
    sessionHintRole,
    needsEmailVerification,
  } = useAuth();
  const { hash } = useLocation();
  const canLoadLiveData = Boolean(user && role && !needsEmailVerification);
  const hasSignedInUi = Boolean(user || (authLoading && sessionHintRole));
  const effectiveRole = role || (authLoading ? sessionHintRole : null);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState("#top");
  const [activeTab, setActiveTab] = useState("news");
  const clickLockUntilRef = useRef(0);
  const mobileMenuRef = useRef(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResult, setSearchResult] = useState(null);
  const [liveServices, setLiveServices] = useState([]);
  const [liveNews, setLiveNews] = useState([]);
  const [liveOffers, setLiveOffers] = useState([]);
  const [liveJobs, setLiveJobs] = useState([]);
  const [liveCommittees, setLiveCommittees] = useState([]);
  const [liveLibrary, setLiveLibrary] = useState([]);

  const dashboardPath = effectiveRole === "admin" ? "/admin" : "/engineer";

  const navLinks = useMemo(() => {
    const base = [
      { href: "#top", label: "الرئيسية" },
      { href: "#services", label: "الخدمات الرئيسية" },
      { href: "#goals", label: "أهداف المنظومة" },
      { href: "#how-it-works", label: "آلية العمل" },
    ];
    if (canLoadLiveData) {
      base.push({ href: "#member-updates", label: "المستجدات الحية" });
    }
    return base;
  }, [canLoadLiveData]);

  // لا يتم تحميل أي بيانات من قاعدة البيانات إلا بعد تسجيل الدخول وتفعيل البريد
  useEffect(() => {
    if (!canLoadLiveData) return undefined;

    const today = todayCairoIso();
    const uServices = subscribeServices(
      (list) => setLiveServices(Array.isArray(list) ? list : []),
      () => setLiveServices([])
    );
    const uNews = subscribePublishedNews(
      (list) => setLiveNews(Array.isArray(list) ? list : []),
      () => setLiveNews([])
    );
    const uOffers = subscribeActiveOffers(
      (list) => setLiveOffers(Array.isArray(list) ? list : []),
      () => setLiveOffers([])
    );
    const uJobs = subscribePublishedOpportunities(
      (list) => {
        const active = (Array.isArray(list) ? list : []).filter(
          (item) => !item.deadline || item.deadline >= today
        );
        setLiveJobs(active);
      },
      () => setLiveJobs([])
    );
    const uCommittees = subscribeCommittees(
      (list) =>
        setLiveCommittees((Array.isArray(list) ? list : []).filter((c) => c.active !== false)),
      () => setLiveCommittees([])
    );
    const uLibrary = subscribePublishedLibrary(
      (list) => setLiveLibrary(Array.isArray(list) ? list : []),
      () => setLiveLibrary([])
    );

    return () => {
      uServices();
      uNews();
      uOffers();
      uJobs();
      uCommittees();
      uLibrary();
    };
  }, [canLoadLiveData]);

  const handleSectionNavClick = useCallback(
    (e, href) => {
      if (!href || !href.startsWith("#")) return;
      e.preventDefault();
      const wasMenuOpen = mobileMenuOpen;
      setMobileMenuOpen(false);
      setActiveSection(href);
      clickLockUntilRef.current = Date.now() + 700;

      const prefersReduced =
        typeof window !== "undefined" &&
        window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
      const behavior = prefersReduced ? "auto" : "smooth";

      const performScroll = () => {
        if (href === "#top") {
          window.scrollTo({ top: 0, behavior });
        } else {
          const target = document.getElementById(href.slice(1));
          if (target) {
            target.scrollIntoView({ behavior, block: "start" });
          }
        }
      };

      // Defer scroll until the mobile menu closes and unlocks background overflow
      if (wasMenuOpen && typeof window !== "undefined") {
        window.requestAnimationFrame(() => window.requestAnimationFrame(performScroll));
      } else {
        performScroll();
      }

      if (typeof window !== "undefined" && window.history?.replaceState) {
        window.history.replaceState(null, "", href === "#top" ? window.location.pathname : href);
      }
    },
    [mobileMenuOpen]
  );

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: "smooth" });
    }
  }, [hash]);

  useEffect(() => {
    if (!mobileMenuOpen) return undefined;
    const unlockScroll = lockBackgroundScroll(mobileMenuRef.current);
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

  // Scroll-spy: update active Navbar tab smoothly as the user scrolls through sections
  useEffect(() => {
    if (typeof window === "undefined") return undefined;

    const sectionLinks = navLinks.filter((l) => l.href !== "#top");
    let rafId = 0;

    const updateActiveFromScroll = () => {
      rafId = 0;
      if (Date.now() < clickLockUntilRef.current) return;

      const scrollY = window.scrollY || window.pageYOffset || 0;
      if (scrollY < 80) {
        setActiveSection("#top");
        return;
      }

      const activationLine = Math.max(120, Math.min(window.innerHeight * 0.3, 220));
      let nextActive = "#top";

      for (const link of sectionLinks) {
        const el = document.getElementById(link.href.slice(1));
        if (!el) continue;
        if (el.getBoundingClientRect().top <= activationLine) {
          nextActive = link.href;
        }
      }

      // If scrolled near the bottom of the page, ensure the final section highlights cleanly
      const docHeight = document.documentElement.scrollHeight;
      if (
        sectionLinks.length > 0 &&
        scrollY + window.innerHeight >= docHeight - 48
      ) {
        const lastLink = sectionLinks[sectionLinks.length - 1];
        const lastEl = document.getElementById(lastLink.href.slice(1));
        if (lastEl && lastEl.getBoundingClientRect().top < window.innerHeight) {
          nextActive = lastLink.href;
        }
      }

      setActiveSection((prev) => (prev === nextActive ? prev : nextActive));
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateActiveFromScroll);
      }
    };

    const releaseClickLock = () => {
      clickLockUntilRef.current = 0;
    };

    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    window.addEventListener("wheel", releaseClickLock, { passive: true });
    window.addEventListener("touchstart", releaseClickLock, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("wheel", releaseClickLock);
      window.removeEventListener("touchstart", releaseClickLock);
    };
  }, [navLinks]);

  const displayNews = useMemo(
    () =>
      liveNews.slice(0, 3).map((item) => ({
        id: item.id,
        committee: item.committeeName || item.category || "أخبار النقابة",
        date: (item.publishedAt || item.createdAt || "").slice(0, 10) || todayCairoIso(),
        title: item.title || "إعلان نقابي",
        summary: item.summary || item.content || "",
        to: "/engineer/news",
      })),
    [liveNews]
  );

  const displayOffers = useMemo(
    () =>
      liveOffers.slice(0, 3).map((item) => ({
        id: item.id,
        title: item.providerName || item.offerTitle || "عرض نقابي",
        badge: item.discountText || "خصم خاص",
        summary: item.offerTitle || item.terms || "",
        validUntil: item.expiresAt || "مستمر",
        to: "/engineer/offers",
      })),
    [liveOffers]
  );

  const displayJobs = useMemo(
    () =>
      liveJobs.slice(0, 3).map((item) => {
        const isTraining = item.type === "training";
        return {
          id: item.id,
          title: item.title || "فرصة هندسية",
          badge: isTraining ? "تدريب معتمد" : "وظيفة",
          badgeClass: isTraining
            ? "bg-secondary-container text-on-secondary-container"
            : "bg-primary-tint text-on-primary-tint",
          summary: [item.organization || item.company, item.specialization || item.track, item.location]
            .filter(Boolean)
            .join(" • "),
          deadline: item.deadline || "مفتوح",
          to: "/engineer/opportunities",
        };
      }),
    [liveJobs]
  );

  const searchIndex = useMemo(() => {
    if (!canLoadLiveData) return [];
    const items = [];
    liveServices.forEach((s) =>
      items.push({
        type: "خدمة إلكترونية",
        title: s.title,
        text: `${s.title} ${s.description || ""} ${s.category || ""}`,
        to: `/engineer/new?service=${encodeURIComponent(s.id)}`,
      })
    );
    liveCommittees.forEach((c) =>
      items.push({
        type: "لجنة نقابية",
        title: c.name,
        text: `${c.name} ${c.description || ""}`,
        to: "/engineer/committees",
      })
    );
    liveNews.forEach((n) =>
      items.push({
        type: "خبر / فعالية",
        title: n.title || "إعلان نقابي",
        text: `${n.title || ""} ${n.committeeName || ""} ${n.summary || ""}`,
        to: "/engineer/news",
      })
    );
    liveOffers.forEach((o) =>
      items.push({
        type: "عرض / خصم",
        title: `${o.providerName || o.offerTitle} (${o.discountText || "خصم"})`,
        text: `${o.providerName || ""} ${o.offerTitle || ""} ${o.terms || ""}`,
        to: "/engineer/offers",
      })
    );
    liveJobs.forEach((j) =>
      items.push({
        type: "وظيفة / تدريب",
        title: j.title || "فرصة هندسية",
        text: `${j.title || ""} ${j.organization || ""} ${j.specialization || ""}`,
        to: "/engineer/opportunities",
      })
    );
    liveLibrary.forEach((c) =>
      items.push({
        type: "مكتبة هندسية",
        title: `${c.codeNumber || c.division || "مرجع"} — ${c.title || ""}`,
        text: `${c.codeNumber || ""} ${c.title || ""} ${c.division || ""}`,
        to: "/engineer/library",
      })
    );
    return items;
  }, [canLoadLiveData, liveServices, liveCommittees, liveNews, liveOffers, liveJobs, liveLibrary]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = String(searchQuery || "").trim();
    if (!q || !canLoadLiveData) return;

    const tokens = q
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 1);

    const matches = searchIndex
      .map((item) => {
        const hay = item.text.toLowerCase();
        const score = tokens.reduce((acc, tok) => acc + (hay.includes(tok) ? 1 : 0), 0);
        return { ...item, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 4);

    setSearchResult({ query: q, matches });
  };

  const handleTabKeyDown = (e, idx) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = e.key === "ArrowLeft" ? 1 : -1;
    const nextIdx = (idx + delta + LANDING_TABS.length) % LANDING_TABS.length;
    setActiveTab(LANDING_TABS[nextIdx].key);
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface font-body text-on-surface antialiased">
      {/* Top Navigation Shell */}
      <header className="sticky top-0 z-30 w-full border-b border-border-subtle bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-3 sm:gap-3 sm:px-6 sm:py-3.5 lg:gap-6 lg:px-8">
          <a
            href="#top"
            onClick={(e) => handleSectionNavClick(e, "#top")}
            className="flex min-h-[40px] min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-3"
          >
            <BrandLogo className="h-9 w-9 shrink-0 sm:h-11 sm:w-11" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-headline text-[14px] font-bold leading-tight text-on-surface sm:text-lg">
                نقابة المهندسين بالبحيرة
              </span>
              <span className="hidden truncate text-xs font-semibold text-secondary sm:block">
                البوابة الرقمية الموحدة
              </span>
            </div>
          </a>

          {/* Primary Navigation (Desktop) */}
          <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-6 lg:flex">
            {navLinks.map((link) => {
              const isActive = activeSection === link.href;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => handleSectionNavClick(e, link.href)}
                  aria-current={isActive ? "location" : undefined}
                  className={`border-b-2 py-1 text-sm font-semibold transition-colors duration-200 ${
                    isActive
                      ? "border-primary text-primary"
                      : "border-transparent text-ink-secondary hover:text-primary"
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
            <Link
              to="/verify"
              className="inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-ink-secondary transition-colors hover:text-primary"
            >
              <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
                qr_code_2
              </span>
              التحقق من شهادة
            </Link>
          </nav>

          {/* Auth & PWA Actions */}
          <div className="flex shrink-0 items-center gap-2.5">
            <InstallAppButton variant="landing-header" />
            {hasSignedInUi ? (
              <Link
                to={dashboardPath}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                لوحة التحكم
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-outline-variant bg-white px-3.5 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:px-4"
                >
                  دخول
                </Link>
                <Link
                  to="/login?mode=register"
                  className="hidden min-h-[42px] items-center justify-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:inline-flex"
                >
                  إنشاء حساب
                </Link>
              </>
            )}

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="القائمة"
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-outline-variant bg-white text-on-surface lg:hidden"
            >
              <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                {mobileMenuOpen ? "close" : "menu"}
              </span>
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu (overlays page without pushing main content down) */}
        {mobileMenuOpen && (
          <div
            ref={mobileMenuRef}
            className="sheet-enter absolute inset-x-0 top-full z-30 max-h-[calc(100dvh-64px)] overflow-y-auto overscroll-contain border-t border-border-subtle bg-white px-4 py-3 shadow-lg lg:hidden"
          >
            <nav className="flex flex-col gap-1" aria-label="قائمة الجوال">
              {navLinks.map((link) => {
                const isActive = activeSection === link.href;
                return (
                  <a
                    key={link.href}
                    href={link.href}
                    onClick={(e) => handleSectionNavClick(e, link.href)}
                    aria-current={isActive ? "location" : undefined}
                    className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors ${
                      isActive
                        ? "bg-primary-tint font-bold text-primary"
                        : "text-ink-secondary hover:bg-primary-tint hover:text-primary"
                    }`}
                  >
                    {link.label}
                  </a>
                );
              })}
              <Link
                to="/verify"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-ink-secondary hover:bg-primary-tint hover:text-primary"
              >
                <span className="material-symbols-outlined text-[18px] text-secondary" aria-hidden="true">
                  qr_code_2
                </span>
                التحقق من شهادة
              </Link>
              <div className="mt-2 border-t border-primary-tint pt-2">
                <InstallAppButton variant="sidebar" />
              </div>
              {!hasSignedInUi && (
                <Link
                  to="/login?mode=register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-2 inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary"
                >
                  إنشاء حساب مهندس
                </Link>
              )}
            </nav>
          </div>
        )}
      </header>

      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
          className="fixed inset-0 z-20 touch-none bg-on-surface/35 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <main id="top" className="flex-1">
        {/* Section 1: Hero */}
        <LandingHero
          user={hasSignedInUi}
          role={effectiveRole}
          dashboardPath={dashboardPath}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onSearchSubmit={handleSearchSubmit}
          searchResult={searchResult}
          onClearSearchResult={() => setSearchResult(null)}
        />

        {/* Section 2: The Three Main Services */}
        <section
          id="services"
          className="scroll-mt-16 border-b border-border-subtle bg-surface-container-low py-12 sm:scroll-mt-20 sm:py-16 lg:py-24"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-7 px-4 sm:gap-10 sm:px-6 lg:px-8">
            <div className="flex max-w-2xl flex-col gap-2.5 sm:gap-3">
              <h2 className="font-headline text-2xl font-extrabold text-on-surface lg:text-[34px] lg:leading-[1.35]">
                ماذا تقدم البوابة الرقمية؟
              </h2>
              <p className="text-[15px] leading-[1.85] text-ink-secondary sm:text-base">
                ثلاث خدمات رئيسية متكاملة تغطي المعاملات النقابية، المزايا المجتمعية، والمعرفة
                والتعليم؛ وتُفتح تفاصيلها الكاملة بمجرد تسجيل الدخول.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-6 lg:grid-cols-3">
              {THREE_CORE_SERVICES.map(({ id, title, summary, icon, points, memberPath }) => (
                <article
                  key={id}
                  className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-border-subtle bg-white p-5 shadow-[0_2px_12px_-6px_rgba(var(--theme-primary-dark-rgb),0.06)] transition-colors hover:border-primary sm:gap-6 sm:p-8"
                >
                  <div className="flex flex-col gap-5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-tint text-on-primary-tint">
                      <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                        {icon}
                      </span>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <h3 className="font-headline text-xl font-bold leading-snug text-on-surface">
                        {title}
                      </h3>
                      <p className="text-[15px] leading-[1.85] text-ink-secondary">{summary}</p>
                    </div>

                    <ul className="flex flex-col gap-3 border-t border-primary-tint pt-4">
                      {points.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2.5 text-sm leading-[1.8] text-on-surface"
                        >
                          <span
                            className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-secondary"
                            aria-hidden="true"
                          >
                            check_circle
                          </span>
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border-t border-primary-tint pt-3">
                    <Link
                      to={hasSignedInUi ? memberPath : "/login"}
                      className="inline-flex min-h-[40px] items-center gap-1.5 py-2 text-sm font-semibold text-primary transition-colors hover:text-primary-container"
                    >
                      <span>{hasSignedInUi ? "الدخول للقسم الآن" : "سجّل الدخول للاستفادة من الخدمة"}</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_back
                      </span>
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 3: System Goals */}
        <section
          id="goals"
          className="scroll-mt-16 border-b border-border-subtle bg-surface py-12 sm:scroll-mt-20 sm:py-16 lg:py-24"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-7 px-4 sm:gap-10 sm:px-6 lg:px-8">
            <div className="flex max-w-2xl flex-col gap-3">
              <h2 className="font-headline text-2xl font-extrabold text-on-surface lg:text-[34px] lg:leading-[1.35]">
                أهداف المنظومة الرقمية
              </h2>
              <p className="text-base leading-[1.85] text-ink-secondary">
                رؤية عملية للتحول الرقمي في نقابة المهندسين بالبحيرة تضع وضوح الإجراء وراحة العضو في
                المقدمة.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {SYSTEM_GOALS.map(({ id, title, description, icon }) => (
                <article
                  key={id}
                  className="flex items-start gap-4 rounded-2xl border border-border-subtle bg-white p-6 sm:p-7"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-on-primary-tint">
                    <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                      {icon}
                    </span>
                  </div>
                  <div className="flex flex-col gap-2">
                    <h3 className="font-headline text-lg font-bold leading-snug text-on-surface">
                      {title}
                    </h3>
                    <p className="text-[15px] leading-[1.85] text-ink-secondary">{description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-16 border-b border-border-subtle bg-surface-container-low py-12 sm:scroll-mt-20 sm:py-16 lg:py-24"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-7 px-4 sm:gap-10 sm:px-6 lg:px-8">
            <div className="flex max-w-2xl flex-col gap-3">
              <h2 className="font-headline text-2xl font-extrabold text-on-surface lg:text-[34px] lg:leading-[1.35]">
                كيف تعمل البوابة؟
              </h2>
              <p className="text-base leading-[1.85] text-ink-secondary">
                أربع خطوات منظّمة تبدأ بإنشاء حسابك النقابي وتنتهي باستلام خدمتك أو شهادتك الموثّقة
                بكل سهولة.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map(({ step, title, description }) => (
                <article
                  key={step}
                  className="flex flex-col gap-4 rounded-2xl border border-border-subtle bg-white p-6"
                >
                  <span className="tabular-nums flex h-10 w-10 items-center justify-center rounded-xl bg-primary font-headline text-base font-bold text-on-primary">
                    {step}
                  </span>
                  <div className="flex flex-col gap-2">
                    <h3 className="font-headline text-lg font-bold text-on-surface">{title}</h3>
                    <p className="text-sm leading-[1.85] text-ink-secondary">{description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 5: Authenticated Live Updates */}
        {canLoadLiveData && (
          <LandingUpdatesSection
            dashboardPath={dashboardPath}
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onTabKeyDown={handleTabKeyDown}
            displayNews={displayNews}
            displayOffers={displayOffers}
            displayJobs={displayJobs}
          />
        )}

        {/* Section 6: Start Now / Member Gateway + Mobile App (PWA) */}
        <section className="bg-surface py-12 sm:py-16 lg:py-20">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-5 px-4 sm:gap-6 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8">
            <div className="flex flex-col justify-between gap-6 rounded-2xl border border-border-subtle bg-white p-5 sm:p-9 lg:col-span-7">
              <div className="flex flex-col gap-3">
                <h2 className="font-headline text-2xl font-extrabold text-on-surface sm:text-[28px]">
                  {hasSignedInUi
                    ? "مساحتك الرقمية جاهزة للاستخدام"
                    : "سجّل دخولك للوصول الكامل لخدمات البوابة"}
                </h2>
                <p className="max-w-[58ch] text-[15.5px] leading-[1.9] text-ink-secondary">
                  {hasSignedInUi
                    ? "يمكنك الانتقال مباشرة إلى لوحة التحكم لمتابعة طلباتك، تصفح العروض والمكتبة، أو إرسال شكوى ومقترح رسمي للإدارة."
                    : "بمجرد تسجيل الدخول بحساب المهندس يمكنك التقديم على الخدمات الإلكترونية، تصفح الأخبار والخصومات الطبية وفرص العمل، والوصول للمكتبة الهندسية ومنصة أبناء المهندسين."}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 pt-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                {hasSignedInUi ? (
                  <>
                    <Link
                      to={dashboardPath}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container sm:w-auto"
                    >
                      <span>فتح لوحة التحكم</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_back
                      </span>
                    </Link>
                    {effectiveRole !== "admin" && (
                      <Link
                        to="/engineer/complaints"
                        className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-outline-variant bg-white px-5 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary-tint sm:w-auto"
                      >
                        الشكاوى والمقترحات
                      </Link>
                    )}
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container sm:w-auto"
                    >
                      <span>تسجيل الدخول</span>
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                        arrow_back
                      </span>
                    </Link>
                    <Link
                      to="/login?mode=register"
                      className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-outline-variant bg-white px-5 py-2.5 text-sm font-semibold text-primary transition-colors hover:bg-primary-tint sm:w-auto"
                    >
                      إنشاء حساب جديد
                    </Link>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-col justify-between gap-6 rounded-2xl bg-primary p-7 text-on-primary sm:p-9 lg:col-span-5">
              <div className="flex flex-col gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-container text-on-primary">
                  <span className="material-symbols-outlined text-[24px]" aria-hidden="true">
                    smartphone
                  </span>
                </div>
                <h2 className="font-headline text-2xl font-bold text-on-primary">
                  تطبيق مهندسي البحيرة للهواتف
                </h2>
                <p className="text-[15px] leading-[1.85] text-primary-soft">
                  ثبّت البوابة كتطبيق مباشر على هاتفك أو جهازك للوصول السريع لخدماتك ومتابعة
                  التحديثات مع دعم التصفح الأساسي دون اتصال بالإنترنت.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <InstallAppButton variant="landing-card" />
                <span className="rounded-xl border border-white/25 bg-primary-container px-3.5 py-2 text-xs font-semibold text-primary-tint">
                  يدعم Android و iOS والكمبيوتر
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border-subtle bg-inverse-surface text-inverse-on-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="flex flex-col gap-1">
            <span className="font-headline text-base font-bold text-inverse-on-surface sm:text-lg">
              البوابة الرقمية لنقابة المهندسين بالبحيرة — لجنة التحول الرقمي
            </span>
            <span className="text-xs text-outline-variant sm:text-sm">
              دمنهور، محافظة البحيرة • منظومة الخدمات الرقمية لمهندسي البحيرة وأسرهم
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-semibold">
            <a href="#services" className="inline-flex min-h-[40px] items-center py-1 text-inverse-on-surface hover:text-inverse-primary">
              الخدمات الرئيسية
            </a>
            <a href="#goals" className="inline-flex min-h-[40px] items-center py-1 text-inverse-on-surface hover:text-inverse-primary">
              أهداف المنظومة
            </a>
            <a href="#how-it-works" className="inline-flex min-h-[40px] items-center py-1 text-inverse-on-surface hover:text-inverse-primary">
              آلية العمل
            </a>
            <Link to="/verify" className="inline-flex min-h-[40px] items-center py-1 text-inverse-on-surface hover:text-inverse-primary">
              التحقق من شهادة
            </Link>
            <Link
              to={hasSignedInUi ? dashboardPath : "/login"}
              className="inline-flex min-h-[40px] items-center py-1 text-inverse-on-surface hover:text-inverse-primary"
            >
              {hasSignedInUi ? "لوحة التحكم" : "تسجيل الدخول"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}