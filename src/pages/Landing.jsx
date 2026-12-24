import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Bot,
  Briefcase,
  Compass,
  Download,
  FilePlus2,
  Menu,
  Newspaper,
  QrCode,
  Search,
  Smartphone,
  Sparkles,
  Tag,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { subscribeServices } from "../services/requestsService";
import { subscribePublishedNews } from "../services/newsService";
import { subscribeActiveOffers } from "../services/offersService";
import { subscribeOpportunities } from "../services/opportunitiesService";
import { subscribeCommittees } from "../services/committeesService";
import { subscribePublishedLibrary } from "../services/libraryService";
import { todayCairoIso } from "../utils/date";
import FontScaleToggle from "../components/ui/FontScaleToggle";
import heroImg from "../assets/hero.png";

const NAV_LINKS = [
  { href: "#top", label: "الرئيسية" },
  { href: "#services", label: "الخدمات واللجان" },
  { href: "#updates", label: "الأخبار والعروض" },
  { href: "#library-education", label: "المكتبة والتعليم" },
  { href: "#contact", label: "الشكاوى والمقترحات" },
];

const QUICK_SEARCH_CHIPS = [
  { label: "الكود المصري للخرسانة", query: "الكود المصري للخرسانة ECP 203" },
  { label: "خصومات المستشفيات", query: "خصومات المستشفيات والمعامل بدمنهور" },
  { label: "وظائف حديثي التخرج", query: "وظائف مهندسين حديثي التخرج" },
  { label: "دليل الرواتب", query: "دليل الرواتب المهنية" },
];

const PORTAL_SERVICES = [
  {
    id: "news",
    title: "الأخبار والفعاليات",
    description: "البيانات الرسمية، مواعيد الجمعيات العمومية، الرحلات، والحفلات النقابية.",
    meta: "تحديث فوري من الإدارة",
    metaClass: "text-[#0037B0]",
    iconBg: "bg-[#EFEFFF] text-[#002682]",
    Icon: Newspaper,
    to: "/engineer/news",
  },
  {
    id: "committees",
    title: "اللجان النقابية المتخصصة",
    description: "لجنة التحول الرقمي، التدريب، الرعاية الصحية، والإسكان واختصاصاتها.",
    meta: "دليل اللجان والاختصاصات",
    metaClass: "text-[#006C4A]",
    iconBg: "bg-[#EFEFFF] text-[#002682]",
    Icon: Users,
    to: "/engineer/committees",
  },
  {
    id: "offers",
    title: "العروض والخصومات",
    description: "دليل الخصومات الطبية والتعليمية والخدمية مع شروط الاستفادة وفترة السريان.",
    meta: "خصومات معتمدة للأعضاء",
    metaClass: "text-[#006C4A]",
    iconBg: "bg-[#82F5C1] text-[#003825]",
    Icon: Tag,
    to: "/engineer/offers",
  },
  {
    id: "jobs",
    title: "الوظائف وفرص التدريب",
    description: "فرص عمل وتدريب معتمدة بالتخصص والمواعيد النهائية وآلية التقديم.",
    meta: "فرص محدثة بالتخصص",
    metaClass: "text-[#0037B0]",
    iconBg: "bg-[#EFEFFF] text-[#002682]",
    Icon: Briefcase,
    to: "/engineer/opportunities",
  },
  {
    id: "library",
    title: "المكتبة الهندسية الرقمية",
    description: "الأكواد الهندسية، الكتب، والمواصفات الفنية المصنفة بضوابط الترخيص.",
    meta: "مكتبة مصنفة حسب التخصص",
    metaClass: "text-[#0037B0]",
    iconBg: "bg-[#EFEFFF] text-[#002682]",
    Icon: BookOpen,
    to: "/engineer/library",
  },
  {
    id: "salaries",
    title: "دليل الرواتب المهنية",
    description: "مؤشرات استرشادية للأجور (متوسط/وسيط/نطاق) حسب التخصص والخبرة والمحافظة.",
    meta: "بيانات استرشادية موثقة",
    metaClass: "text-[#434655]",
    iconBg: "bg-[#82F5C1] text-[#003825]",
    Icon: BarChart3,
    to: "/engineer/salaries",
  },
];

// بيانات عرض مبدئية للمستجدات عند عدم توفر بيانات حيّة في قاعدة البيانات
const NEWS_ITEMS = [
  {
    id: "news-1",
    committee: "لجنة التحول الرقمي",
    date: "2026-12-20",
    title: "فتح باب التسجيل في مسابقة رواد الهندسة الرقمية",
    summary: "دعوة للمهندسين وطلاب كليات الهندسة بالبحيرة لتقديم نماذج أولية للمنظومة الرقمية.",
    cta: "اقرأ كراسة الشروط",
    to: "/engineer/news",
  },
  {
    id: "news-2",
    committee: "لجنة التدريب والتأهيل",
    date: "2026-12-18",
    title: "ورشة عمل متقدمة في نمذجة معلومات البناء BIM",
    summary: "تُعقد بمقر النقابة بدمنهور لمدة 3 أيام للمهندسين المدنيين والمعماريين.",
    cta: "تفاصيل الورشة",
    to: "/engineer/news",
  },
  {
    id: "news-3",
    committee: "لجنة الرحلات والأنشطة",
    date: "2026-12-15",
    title: "رحلة نصف العام العائلية إلى الأقصر وأسوان",
    summary: "حجز مدعوم لأعضاء النقابة وأسرهم عبر البطاقة النقابية السارية.",
    cta: "شروط الحجز",
    to: "/engineer/news",
  },
];

const OFFER_ITEMS = [
  {
    id: "offer-1",
    title: "مستشفى دمنهور التخصصي",
    badge: "خصم 25%",
    summary: "كشوفات العيادات الخارجية والأشعة للمهندس والزوجة والأبناء.",
    validUntil: "2027/06/30",
    cta: "استفد من العرض",
    to: "/engineer/offers",
  },
  {
    id: "offer-2",
    title: "معامل التحاليل الطبية المعتمدة",
    badge: "خصم 30%",
    summary: "يشمل فروع دمنهور وكفر الدوار وإيتاي البارود بإبراز الكارنيه.",
    validUntil: "2027/12/31",
    cta: "استفد من العرض",
    to: "/engineer/offers",
  },
  {
    id: "offer-3",
    title: "أكاديمية الدلتا للتدريب الهندسي",
    badge: "خصم 35%",
    summary: "دورات التصميم الإنشائي والكهربائي وتأهيل حديثي التخرج.",
    validUntil: "2027/03/31",
    cta: "استفد من العرض",
    to: "/engineer/offers",
  },
];

const JOB_ITEMS = [
  {
    id: "job-1",
    title: "مهندس مدني موقع",
    badge: "دوام كامل",
    badgeClass: "bg-[#EFEFFF] text-[#002682]",
    summary: "شركة النيل للمقاولات • خبرة 3–5 سنوات في مشروعات البنية التحتية بالبحيرة.",
    deadline: "2027/01/15",
    cta: "تقدم للوظيفة",
    to: "/engineer/opportunities",
  },
  {
    id: "job-2",
    title: "مهندس كهرباء تحكم PLC",
    badge: "دوام كامل",
    badgeClass: "bg-[#EFEFFF] text-[#002682]",
    summary: "المنطقة الصناعية بوادي النطرون • خبرة سنتين في خطوط الإنتاج والأتمتة.",
    deadline: "2027/01/20",
    cta: "تقدم للوظيفة",
    to: "/engineer/opportunities",
  },
  {
    id: "job-3",
    title: "برنامج تدريب المكتب الفني",
    badge: "تدريب معتمد",
    badgeClass: "bg-[#82F5C1] text-[#003825]",
    summary: "مكتب دار الهندسة الاستشاري • مخصص لخريجي دفعتي 2025 و2026.",
    deadline: "2027/01/10",
    cta: "سجل في التدريب",
    to: "/engineer/opportunities",
  },
];

const LIBRARY_CODES = [
  {
    code: "ECP 203-2020",
    title: "الكود المصري لتصميم وتنفيذ المنشآت الخرسانية",
  },
  {
    code: "ECP 301-2021",
    title: "دليل السلامة والصحة المهنية في المواقع الإنشائية",
  },
  {
    code: "ECP 102-2019",
    title: "كود أسس تصميم شبكات المياه والصرف الصحي",
  },
];

const TABS = [
  { key: "news", label: "الأخبار والفعاليات" },
  { key: "offers", label: "العروض والخصومات" },
  { key: "jobs", label: "الوظائف والتدريب" },
];

export default function Landing() {
  const { user, role } = useAuth();
  const { hash } = useLocation();
  const navigate = useNavigate();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("news");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResult, setSearchResult] = useState(null);
  const [liveServices, setLiveServices] = useState([]);
  const [liveNews, setLiveNews] = useState([]);
  const [liveOffers, setLiveOffers] = useState([]);
  const [liveJobs, setLiveJobs] = useState([]);
  const [liveCommittees, setLiveCommittees] = useState([]);
  const [liveLibrary, setLiveLibrary] = useState([]);

  // فورم الشكاوى والمقترحات (يحوّل المستخدم لصفحة الشكاوى الفعلية في البوابة)
  const [ticketType, setTicketType] = useState("استفسار نقابي");
  const [ticketSubject, setTicketSubject] = useState("");
  const [ticketDetails, setTicketDetails] = useState("");

  const dashboardPath = role === "admin" ? "/admin" : "/engineer";

  useEffect(() => {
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
    const uJobs = subscribeOpportunities(
      (list) => {
        const active = (Array.isArray(list) ? list : []).filter(
          (item) =>
            ["published", "active", "open"].includes(item.status || "published") &&
            (!item.deadline || item.deadline >= today)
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
  }, []);

  const displayNews = useMemo(() => {
    if (liveNews.length === 0) return NEWS_ITEMS;
    return liveNews.slice(0, 3).map((item) => ({
      id: item.id,
      committee: item.committeeName || item.category || "أخبار النقابة",
      date: (item.publishedAt || item.createdAt || "").slice(0, 10) || todayCairoIso(),
      title: item.title || "إعلان نقابي",
      summary: item.summary || item.content || "",
      cta: "اقرأ التفاصيل",
      to: "/engineer/news",
    }));
  }, [liveNews]);

  const displayOffers = useMemo(() => {
    if (liveOffers.length === 0) return OFFER_ITEMS;
    return liveOffers.slice(0, 3).map((item) => ({
      id: item.id,
      title: item.providerName || item.offerTitle || "عرض نقابي",
      badge: item.discountText || "خصم خاص",
      summary: item.offerTitle || item.terms || "",
      validUntil: item.expiresAt || "مستمر",
      cta: "استفد من العرض",
      to: "/engineer/offers",
    }));
  }, [liveOffers]);

  const displayJobs = useMemo(() => {
    if (liveJobs.length === 0) return JOB_ITEMS;
    return liveJobs.slice(0, 3).map((item) => {
      const isTraining = item.type === "training";
      return {
        id: item.id,
        title: item.title || "فرصة هندسية",
        badge: isTraining ? "تدريب معتمد" : "وظيفة",
        badgeClass: isTraining
          ? "bg-[#82F5C1] text-[#003825]"
          : "bg-[#EFEFFF] text-[#002682]",
        summary: [item.organization || item.company, item.specialization || item.track, item.location]
          .filter(Boolean)
          .join(" • "),
        deadline: item.deadline || "مفتوح",
        cta: isTraining ? "سجل في التدريب" : "تقدم للوظيفة",
        to: "/engineer/opportunities",
      };
    });
  }, [liveJobs]);

  const displayLibrary = useMemo(() => {
    if (liveLibrary.length === 0) return LIBRARY_CODES;
    return liveLibrary.slice(0, 3).map((item) => ({
      id: item.id,
      code: item.codeNumber || item.division || "مرجع",
      title: item.title || "مرجع هندسي",
    }));
  }, [liveLibrary]);

  // التمرير السلس عند الدخول برابط يحتوي على #section (مثلاً من صفحة Login)
  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: "smooth" });
    }
  }, [hash]);

  const searchIndex = useMemo(() => {
    const items = [];
    PORTAL_SERVICES.forEach((s) =>
      items.push({
        type: "خدمة بوابة",
        title: s.title,
        text: `${s.title} ${s.description}`,
        to: s.to || null,
        href: s.href || null,
      })
    );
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
    displayNews.forEach((n) =>
      items.push({
        type: "خبر / فعالية",
        title: n.title,
        text: `${n.title} ${n.committee} ${n.summary}`,
        to: n.to,
      })
    );
    displayOffers.forEach((o) =>
      items.push({
        type: "عرض / خصم",
        title: `${o.title} (${o.badge})`,
        text: `${o.title} ${o.summary} خصومات مستشفيات معامل تدريب`,
        to: o.to,
      })
    );
    displayJobs.forEach((j) =>
      items.push({
        type: "وظيفة / تدريب",
        title: j.title,
        text: `${j.title} ${j.summary} وظائف حديثي التخرج`,
        to: j.to,
      })
    );
    displayLibrary.forEach((c) =>
      items.push({
        type: "مكتبة هندسية",
        title: `${c.code} — ${c.title}`,
        text: `${c.code} ${c.title}`,
        to: "/engineer/library",
      })
    );
    return items;
  }, [liveServices, liveCommittees, displayNews, displayOffers, displayJobs, displayLibrary]);

  const runSmartSearch = (rawQuery) => {
    const q = String(rawQuery || "").trim();
    if (!q) return;
    setSearchQuery(q);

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

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    runSmartSearch(searchQuery);
  };

  const handleComplaintSubmit = (e) => {
    e.preventDefault();
    try {
      sessionStorage.setItem(
        "syndicate_draft_complaint",
        JSON.stringify({
          type: ticketType,
          subject: ticketSubject.trim(),
          details: ticketDetails.trim(),
        })
      );
    } catch {
      // تجاهل خطأ التخزين إن كان المتصفح يمنعه
    }
    // إذا كان المستخدم غير مسجّل، سيحوّله ProtectedRoute إلى /login ثم يعيده إلى صفحة الشكاوى
    navigate("/engineer/complaints");
  };

  const handleTabKeyDown = (e, idx) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const delta = e.key === "ArrowLeft" ? 1 : -1; // في RTL السهم الأيسر ينتقل للتالي
    const nextIdx = (idx + delta + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIdx].key);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8FF] font-['IBM_Plex_Sans_Arabic',sans-serif] text-[#1A1B23] antialiased">
      {/* Top Navigation Shell */}
      <header className="sticky top-0 z-30 w-full border-b border-[#C4C5D7] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:gap-6 lg:px-8">
          {/* Brand Mark */}
          <a
            href="#top"
            className="flex min-w-0 items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0] sm:gap-3.5"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0037B0] text-white sm:h-11 sm:w-11">
              <Compass className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-['Cairo',sans-serif] text-base font-bold leading-tight text-[#1A1B23] sm:text-lg">
                نقابة المهندسين بالبحيرة
              </span>
              <span className="hidden truncate text-xs font-semibold text-[#006C4A] sm:block">
                نقيبي الذكي • البوابة الرقمية الموحدة
              </span>
            </div>
          </a>

          {/* Primary Navigation (Desktop) */}
          <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-5 lg:flex">
            {NAV_LINKS.map((link, idx) => (
              <a
                key={link.href}
                href={link.href}
                className={`py-1 text-sm font-semibold transition-colors ${
                  idx === 0
                    ? "border-b-2 border-[#0037B0] text-[#0037B0]"
                    : "text-[#434655] hover:text-[#0037B0]"
                }`}
              >
                {link.label}
              </a>
            ))}
            <Link
              to="/verify"
              className="inline-flex items-center gap-1 py-1 text-sm font-semibold text-[#434655] transition-colors hover:text-[#0037B0]"
            >
              <QrCode className="h-4 w-4" aria-hidden="true" />
              التحقق من شهادة
            </Link>
          </nav>

          {/* Auth Actions */}
          <div className="flex shrink-0 items-center gap-2">
            <FontScaleToggle />
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#0037B0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0]"
              >
                لوحة التحكم
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-[#C4C5D7] bg-white px-3 py-2 text-sm font-semibold text-[#0037B0] transition-colors hover:bg-[#EFEFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0] sm:px-4"
                >
                  دخول
                </Link>
                <Link
                  to="/login?mode=register"
                  className="hidden min-h-[40px] items-center justify-center rounded-lg bg-[#0037B0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0] sm:inline-flex"
                >
                  إنشاء حساب
                </Link>
              </>
            )}

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="القائمة"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#C4C5D7] bg-white text-[#1A1B23] lg:hidden"
            >
              {mobileMenuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Drawer Menu */}
        {mobileMenuOpen && (
          <div className="border-t border-[#C4C5D7] bg-white px-4 py-3 lg:hidden">
            <nav className="flex flex-col gap-1" aria-label="قائمة الجوال">
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#434655] hover:bg-[#EFEFFF] hover:text-[#0037B0]"
                >
                  {link.label}
                </a>
              ))}
              <Link
                to="/verify"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-[#434655] hover:bg-[#EFEFFF] hover:text-[#0037B0]"
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                التحقق من شهادة
              </Link>
              {!user && (
                <Link
                  to="/login?mode=register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-2 inline-flex items-center justify-center rounded-lg bg-[#0037B0] px-4 py-2.5 text-sm font-semibold text-white"
                >
                  إنشاء حساب مهندس
                </Link>
              )}
            </nav>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* Section 1: Hero */}
        <section className="border-b border-[#C4C5D7] bg-[#FAF8FF] py-14 lg:py-[72px]">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            {/* Right Column (RTL) */}
            <div className="flex flex-col gap-6 lg:col-span-7">
              <div className="inline-flex w-fit items-center gap-2 rounded-full bg-[#82F5C1] px-4 py-1 text-[#003825]">
                <BadgeCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold">
                  المنظومة الرقمية المتكاملة لمهندسي البحيرة وأسرهم
                </span>
              </div>

              <div className="flex flex-col gap-4">
                <h1 className="font-['Cairo',sans-serif] text-[30px] font-extrabold leading-[40px] text-[#1A1B23] lg:text-[44px] lg:leading-[56px]">
                  من فكرة رقمية… إلى واقع هندسي يخدم كل مهندس
                </h1>
                <p className="max-w-prose text-base leading-[26px] text-[#434655]">
                  منصة موحدة تجمع أخبار نقابة المهندسين بالبحيرة، اللجان المتخصصة، الخصومات
                  الطبية والتجارية، فرص العمل والتدريب، والمكتبة الهندسية الرقمية في مكان واحد.
                </p>
              </div>

              {/* Smart Search Bar */}
              <div className="flex flex-col gap-4">
                <form
                  role="search"
                  onSubmit={handleSearchSubmit}
                  className="flex flex-col items-stretch gap-2 rounded-xl border border-[#C4C5D7] bg-white p-2 focus-within:border-[#0037B0] focus-within:ring-2 focus-within:ring-[#EFEFFF] sm:flex-row sm:items-center"
                >
                  <div className="flex flex-1 items-center gap-2 px-2">
                    <Search className="h-5 w-5 shrink-0 text-[#434655]" aria-hidden="true" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="ابحث في خدمات النقابة"
                      placeholder="ابحث عن كود هندسي، خصم طبي، وظيفة، أو خدمة نقابية..."
                      className="w-full border-0 bg-transparent p-0 text-sm text-[#1A1B23] placeholder:text-[#434655] focus:outline-none focus:ring-0"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      aria-label="تنفيذ البحث"
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-[#0037B0] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] sm:flex-initial"
                    >
                      بحث
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        user
                          ? navigate("/engineer")
                          : runSmartSearch("تجديد الكارنيه وشهادة القيد")
                      }
                      className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#006C4A] px-4 py-2 text-sm font-semibold text-white transition-opacity hover:opacity-90 sm:flex-initial"
                    >
                      <Bot className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>المساعد الذكي</span>
                    </button>
                  </div>
                </form>

                {/* Quick Chips */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-[#434655]">عمليات بحث شائعة:</span>
                  {QUICK_SEARCH_CHIPS.map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => runSmartSearch(chip.query)}
                      className="rounded-full bg-[#EDEDF9] px-3.5 py-1 text-xs font-semibold text-[#434655] transition-colors hover:bg-[#EFEFFF] hover:text-[#002682]"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                {/* Live Search Result Box */}
                {searchResult && (
                  <div className="flex items-start justify-between gap-4 rounded-xl border border-[#C4C5D7] bg-[#F3F2FE] p-4">
                    <div className="flex min-w-0 flex-1 items-start gap-2.5">
                      <Sparkles
                        className="mt-0.5 h-5 w-5 shrink-0 text-[#006C4A]"
                        aria-hidden="true"
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-2">
                        <span className="text-sm font-semibold text-[#1A1B23]">
                          نتائج البحث السريع عن «{searchResult.query}»
                        </span>
                        {searchResult.matches.length > 0 ? (
                          <ul className="space-y-1.5">
                            {searchResult.matches.map((m, i) => (
                              <li key={`${m.title}-${i}`} className="text-sm text-[#434655]">
                                <span className="ml-1.5 rounded bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#0037B0] border border-[#C4C5D7]">
                                  {m.type}
                                </span>
                                {m.to ? (
                                  <Link
                                    to={m.to}
                                    className="font-semibold text-[#1A1B23] underline decoration-[#C4C5D7] underline-offset-4 hover:text-[#0037B0]"
                                  >
                                    {m.title}
                                  </Link>
                                ) : (
                                  <a
                                    href={m.href || "#services"}
                                    className="font-semibold text-[#1A1B23] underline decoration-[#C4C5D7] underline-offset-4 hover:text-[#0037B0]"
                                  >
                                    {m.title}
                                  </a>
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-sm text-[#434655]">
                            لم نجد تطابقاً مباشراً في الأقسام الظاهرة — جرّب كلمة أقصر أو{" "}
                            <Link to="/login" className="font-semibold text-[#0037B0] underline">
                              سجّل الدخول لاستخدام المساعد الذكي داخل البوابة
                            </Link>
                            .
                          </p>
                        )}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSearchResult(null)}
                      aria-label="إغلاق النتيجة"
                      className="shrink-0 rounded p-1 text-[#434655] hover:bg-white/70 hover:text-[#1A1B23]"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Left Column (RTL): Visual + Stats */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-[#C4C5D7] bg-white">
                <img
                  src={heroImg}
                  alt="بوابة نقابة المهندسين الفرعية بالبحيرة الرقمية"
                  className="h-72 w-full object-cover"
                />
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-4">
                <div className="flex flex-col gap-1 rounded-xl border border-[#C4C5D7] bg-white p-3.5 sm:p-4">
                  <span className="tabular-nums font-['Cairo',sans-serif] text-xl font-bold text-[#0037B0] sm:text-2xl">
                    18,500+
                  </span>
                  <span className="text-xs font-semibold text-[#434655]">مهندس بالمحافظة</span>
                </div>
                <div className="flex flex-col gap-1 rounded-xl border border-[#C4C5D7] bg-white p-3.5 sm:p-4">
                  <span className="tabular-nums font-['Cairo',sans-serif] text-xl font-bold text-[#006C4A] sm:text-2xl">
                    12
                  </span>
                  <span className="text-xs font-semibold text-[#434655]">لجنة نقابية نشطة</span>
                </div>
                <div className="flex flex-col gap-1 rounded-xl border border-[#C4C5D7] bg-white p-3.5 sm:p-4">
                  <span className="tabular-nums font-['Cairo',sans-serif] text-xl font-bold text-[#0037B0] sm:text-2xl">
                    45+
                  </span>
                  <span className="text-xs font-semibold text-[#434655]">جهة خصومات معتمدة</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Core Syndicate Services Bento Grid */}
        <section
          id="services"
          className="scroll-mt-20 border-b border-[#C4C5D7] bg-[#F3F2FE] py-16 lg:py-[72px]"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="flex flex-col gap-1">
                <h2 className="font-['Cairo',sans-serif] text-2xl font-bold text-[#1A1B23] lg:text-[32px] lg:leading-[44px]">
                  خدمات البوابة الرقمية
                </h2>
                <p className="max-w-prose text-base text-[#434655]">
                  وصول مباشر إلى كافة الأقسام والخدمات المصممة لمهندسي البحيرة وأسرهم.
                </p>
              </div>
              <span className="w-fit rounded-full border border-[#C4C5D7] bg-white px-4 py-1 text-xs font-semibold text-[#006C4A]">
                متوافقة مع الهواتف ولوحة التحكم المركزية
              </span>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {PORTAL_SERVICES.map(({ id, title, description, meta, metaClass, iconBg, Icon, to, href }) => {
                const cardClass =
                  "group flex h-full flex-col justify-between gap-4 rounded-xl border border-[#C4C5D7] bg-white p-6 transition-colors hover:border-[#0037B0]";

                const inner = (
                  <>
                    <div className="flex flex-col gap-4">
                      <div className="flex items-center justify-between gap-2">
                        <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${iconBg}`}>
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <ArrowLeft
                          className="h-5 w-5 text-[#434655] transition-transform group-hover:-translate-x-0.5 group-hover:text-[#0037B0]"
                          aria-hidden="true"
                        />
                      </div>
                      <div className="flex flex-col gap-1">
                        <h3 className="font-['Cairo',sans-serif] text-lg font-bold text-[#1A1B23]">
                          {title}
                        </h3>
                        <p className="text-sm leading-[22px] text-[#434655]">{description}</p>
                      </div>
                    </div>
                    <span className={`text-xs font-semibold ${metaClass}`}>{meta}</span>
                  </>
                );

                return to ? (
                  <Link key={id} to={to} className={cardClass}>
                    {inner}
                  </Link>
                ) : (
                  <a key={id} href={href} className={cardClass}>
                    {inner}
                  </a>
                );
              })}
            </div>

            {/* Live Electronic Requests from Firebase (appears when readable) */}
            {liveServices.length > 0 && (
              <div className="mt-4 flex flex-col gap-4 rounded-2xl border border-[#C4C5D7] bg-white p-5 sm:p-6">
                <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                  <div>
                    <h3 className="font-['Cairo',sans-serif] text-lg font-bold text-[#1A1B23]">
                      خدمات التقديم الإلكتروني الفوري
                    </h3>
                    <p className="text-xs text-[#434655]">
                      اختر الخدمة لبدء التقديم — إذا لم تكن مسجّلاً سيتم توجيهك لتسجيل الدخول أولاً ثم العودة للخدمة مباشرة.
                    </p>
                  </div>
                  <Link
                    to="/engineer/new"
                    className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#0037B0] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8]"
                  >
                    <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                    تقديم طلب جديد
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {liveServices.map((srv) => {
                    const isFree = Number(srv.fee || 0) <= 0;
                    return (
                      <Link
                        key={srv.id}
                        to={`/engineer/new?service=${encodeURIComponent(srv.id)}`}
                        className="group flex flex-col justify-between gap-3 rounded-xl border border-[#C4C5D7] bg-[#FAF8FF] p-4 transition-colors hover:border-[#0037B0] hover:bg-white"
                      >
                        <div>
                          <p className="font-['Cairo',sans-serif] text-sm font-bold text-[#1A1B23] group-hover:text-[#0037B0]">
                            {srv.title}
                          </p>
                          <p className="mt-1 line-clamp-2 text-xs text-[#434655]">
                            {srv.description}
                          </p>
                        </div>
                        <div className="flex items-center justify-between border-t border-[#E0E1F4] pt-2.5 text-xs font-semibold">
                          <span className={isFree ? "text-[#006C4A]" : "tabular-nums text-[#1A1B23]"}>
                            {isFree ? "مجانية" : `${Number(srv.fee)} جنيه`}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[#0037B0]">
                            ابدأ الطلب
                            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Section 3: Tabbed Updates Feed */}
        <section
          id="updates"
          className="scroll-mt-20 border-b border-[#C4C5D7] bg-[#FAF8FF] py-16 lg:py-[72px]"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col gap-1">
              <h2 className="font-['Cairo',sans-serif] text-2xl font-bold text-[#1A1B23] lg:text-[32px] lg:leading-[44px]">
                أحدث المستجدات والفرص
              </h2>
              <p className="text-base text-[#434655]">
                تصفح أخبار النقابة، العروض السارية، والوظائف المعتمدة مباشرة.
              </p>
            </div>

            <div className="flex flex-col gap-6">
              {/* Tabs */}
              <div
                role="tablist"
                aria-label="مستجدات النقابة"
                className="inline-flex w-fit flex-wrap items-center gap-1 rounded-xl border border-[#C4C5D7] bg-[#EDEDF9] p-1"
              >
                {TABS.map((tab, idx) => {
                  const selected = activeTab === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      id={`tab-${tab.key}`}
                      aria-selected={selected}
                      aria-controls={`panel-${tab.key}`}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => setActiveTab(tab.key)}
                      onKeyDown={(e) => handleTabKeyDown(e, idx)}
                      className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                        selected
                          ? "bg-white text-[#0037B0] shadow-sm"
                          : "text-[#434655] hover:text-[#1A1B23]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Panel: News */}
              {activeTab === "news" && (
                <div
                  role="tabpanel"
                  id="panel-news"
                  aria-labelledby="tab-news"
                  className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-3 lg:gap-6"
                >
                  {displayNews.map((item) => (
                    <Link
                      key={item.id}
                      to={item.to}
                      className="flex h-full flex-col justify-between gap-4 rounded-xl border border-[#C4C5D7] bg-white p-6 transition-colors hover:border-[#0037B0]"
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#006C4A]">
                            {item.committee}
                          </span>
                          <span
                            dir="ltr"
                            className="tabular-nums font-['JetBrains_Mono',monospace] text-[13px] font-medium text-[#434655]"
                          >
                            {item.date}
                          </span>
                        </div>
                        <h3 className="font-['Cairo',sans-serif] text-lg font-bold text-[#1A1B23]">
                          {item.title}
                        </h3>
                        <p className="text-sm leading-[22px] text-[#434655]">{item.summary}</p>
                      </div>
                      <span className="text-xs font-semibold text-[#0037B0]">{item.cta} ←</span>
                    </Link>
                  ))}
                </div>
              )}

              {/* Panel: Offers */}
              {activeTab === "offers" && (
                <div
                  role="tabpanel"
                  id="panel-offers"
                  aria-labelledby="tab-offers"
                  className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-3 lg:gap-6"
                >
                  {displayOffers.map((item) => (
                    <article
                      key={item.id}
                      className="flex h-full flex-col justify-between gap-4 rounded-xl border border-[#C4C5D7] bg-white p-6"
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-['Cairo',sans-serif] text-lg font-bold text-[#1A1B23]">
                            {item.title}
                          </h3>
                          <span className="tabular-nums shrink-0 rounded-full bg-[#82F5C1] px-2.5 py-1 text-xs font-semibold text-[#003825]">
                            {item.badge}
                          </span>
                        </div>
                        <p className="text-sm leading-[22px] text-[#434655]">{item.summary}</p>
                        <span className="text-xs font-semibold text-[#434655]">
                          ساري حتى: <span dir="ltr">{item.validUntil}</span>
                        </span>
                      </div>
                      <div className="flex items-center justify-end border-t border-[#C4C5D7] pt-3">
                        <Link
                          to={item.to}
                          className="rounded-lg bg-[#0037B0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                        >
                          {item.cta}
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {/* Panel: Jobs */}
              {activeTab === "jobs" && (
                <div
                  role="tabpanel"
                  id="panel-jobs"
                  aria-labelledby="tab-jobs"
                  className="grid grid-cols-1 items-stretch gap-5 md:grid-cols-3 lg:gap-6"
                >
                  {displayJobs.map((item) => (
                    <article
                      key={item.id}
                      className="flex h-full flex-col justify-between gap-4 rounded-xl border border-[#C4C5D7] bg-white p-6"
                    >
                      <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-['Cairo',sans-serif] text-lg font-bold text-[#1A1B23]">
                            {item.title}
                          </h3>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${item.badgeClass}`}
                          >
                            {item.badge}
                          </span>
                        </div>
                        <p className="text-sm leading-[22px] text-[#434655]">{item.summary}</p>
                        <span className="text-xs font-semibold text-[#434655]">
                          آخر موعد: <span dir="ltr">{item.deadline}</span>
                        </span>
                      </div>
                      <div className="flex items-center justify-end border-t border-[#C4C5D7] pt-3">
                        <Link
                          to={item.to}
                          className="rounded-lg bg-[#0037B0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                        >
                          {item.cta}
                        </Link>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Section 4: Children's Education + Engineering E-Library */}
        <section
          id="library-education"
          className="scroll-mt-20 border-b border-[#C4C5D7] bg-[#F3F2FE] py-16 lg:py-[72px]"
        >
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            {/* Children's Educational Services */}
            <div className="flex flex-col gap-6 rounded-2xl border border-[#C4C5D7] bg-white p-6 sm:p-8 lg:col-span-6">
              <div className="relative overflow-hidden rounded-xl border border-[#C4C5D7]">
                <img
                  src={heroImg}
                  alt="منصة أبناء المهندسين التعليمية"
                  className="h-56 w-full object-cover"
                />
                <div className="absolute inset-0 flex flex-col items-start justify-end bg-gradient-to-t from-[#003825]/90 via-[#006C4A]/45 to-transparent p-5 text-white">
                  <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold backdrop-blur-sm">
                    <BookOpen className="h-3.5 w-3.5 text-[#82F5C1]" aria-hidden="true" />
                    <span>تعليم آمن لأبناء المهندسين</span>
                  </div>
                  <p className="font-['Cairo',sans-serif] text-base font-bold">
                    محتوى دراسي مصنف + مساعد شرح واختبارات ذكية
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#006C4A]">
                  الخدمات التعليمية لأبناء المهندسين
                </span>
                <h2 className="font-['Cairo',sans-serif] text-2xl font-bold text-[#1A1B23]">
                  منصة تعليمية منظمة حسب المرحلة الدراسية
                </h2>
                <p className="text-sm leading-[22px] text-[#434655]">
                  محتوى دراسي مصنف للمراحل الابتدائية والإعدادية والثانوية، مع اختبارات تدريبية
                  وأدوات ذكاء اصطناعي لشرح الدروس بضوابط حماية بيانات الأطفال.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {["المرحلة الابتدائية", "المرحلة الإعدادية", "المرحلة الثانوية"].map((stage) => (
                  <span
                    key={stage}
                    className="rounded-full bg-[#EDEDF9] px-3.5 py-1 text-xs font-semibold text-[#1A1B23]"
                  >
                    {stage}
                  </span>
                ))}
              </div>

              <div>
                <Link
                  to="/engineer/education"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#0037B0] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                >
                  استكشف المنصة التعليمية
                </Link>
              </div>
            </div>

            {/* Engineering E-Library */}
            <div className="flex flex-col gap-6 rounded-2xl border border-[#C4C5D7] bg-white p-6 sm:p-8 lg:col-span-6">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-semibold text-[#0037B0]">
                  المكتبة الإلكترونية المصنفة
                </span>
                <h2 className="font-['Cairo',sans-serif] text-2xl font-bold text-[#1A1B23]">
                  الأكواد المصرية والمراجع الهندسية
                </h2>
                <p className="text-sm leading-[22px] text-[#434655]">
                  مراجع وأدلة فنية مرخصة ومسموح بتحميلها للأعضاء مع مراعاة حقوق النشر.
                </p>
              </div>

              <div className="flex flex-col gap-3">
                {displayLibrary.map((item) => (
                  <div
                    key={item.id || item.code}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-[#C4C5D7] bg-[#F3F2FE] p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-col gap-1">
                      <span
                        dir="ltr"
                        className="w-fit font-['JetBrains_Mono',monospace] text-[13px] font-medium text-[#0037B0]"
                      >
                        {item.code}
                      </span>
                      <h3 className="text-sm font-semibold text-[#1A1B23]">{item.title}</h3>
                    </div>
                    <Link
                      to="/engineer/library"
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#C4C5D7] bg-white px-3.5 py-2 text-xs font-semibold text-[#0037B0] transition-colors hover:bg-[#EFEFFF]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>استعراض</span>
                    </Link>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3">
                <Link
                  to="/engineer/library"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#C4C5D7] bg-white px-6 py-2.5 text-sm font-semibold text-[#0037B0] transition-colors hover:bg-[#EFEFFF]"
                >
                  تصفح كافة الأقسام الهندسية
                </Link>
                <Link
                  to="/engineer/salaries"
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[#C4C5D7] bg-[#F3F2FE] px-5 py-2.5 text-sm font-semibold text-[#006C4A] transition-colors hover:bg-[#82F5C1]/30"
                >
                  <BarChart3 className="h-4 w-4" aria-hidden="true" />
                  <span>دليل الرواتب</span>
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* Section 5: Complaints & Suggestions + Mobile App */}
        <section id="contact" className="scroll-mt-20 bg-[#FAF8FF] py-16 lg:py-[72px]">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-start gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
            {/* Complaints / Suggestions Form */}
            <div className="flex flex-col gap-6 rounded-2xl border border-[#C4C5D7] bg-white p-6 sm:p-8 lg:col-span-7">
              <div className="flex flex-col gap-1">
                <h2 className="font-['Cairo',sans-serif] text-2xl font-bold text-[#1A1B23]">
                  التواصل والشكاوى والمقترحات
                </h2>
                <p className="text-sm text-[#434655]">
                  اكتب تفاصيل رسالتك ثم انتقل إلى بوابة الشكاوى لإرسالها رسمياً ومتابعة حالة الرد.
                </p>
              </div>

              <form onSubmit={handleComplaintSubmit} className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ticket-type" className="text-sm font-semibold text-[#1A1B23]">
                    نوع الرسالة
                  </label>
                  <select
                    id="ticket-type"
                    value={ticketType}
                    onChange={(e) => setTicketType(e.target.value)}
                    className="rounded-lg border border-[#C4C5D7] bg-[#FAF8FF] px-3 py-2 text-sm text-[#1A1B23] outline-none focus:border-[#0037B0] focus:ring-2 focus:ring-[#EFEFFF]"
                  >
                    <option>استفسار نقابي</option>
                    <option>مقترح تطوير رقمي</option>
                    <option>شكوى خدمة</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="ticket-subject" className="text-sm font-semibold text-[#1A1B23]">
                    الموضوع
                  </label>
                  <input
                    id="ticket-subject"
                    type="text"
                    required
                    value={ticketSubject}
                    onChange={(e) => setTicketSubject(e.target.value)}
                    placeholder="مثال: تحديث بيانات بطاقة العضوية"
                    className="rounded-lg border border-[#C4C5D7] bg-[#FAF8FF] px-3 py-2 text-sm text-[#1A1B23] outline-none focus:border-[#0037B0] focus:ring-2 focus:ring-[#EFEFFF]"
                  />
                </div>

                <div className="flex flex-col gap-1.5 md:col-span-2">
                  <label htmlFor="ticket-details" className="text-sm font-semibold text-[#1A1B23]">
                    التفاصيل
                  </label>
                  <textarea
                    id="ticket-details"
                    rows={3}
                    required
                    value={ticketDetails}
                    onChange={(e) => setTicketDetails(e.target.value)}
                    placeholder="اكتب تفاصيل رسالتك بوضوح..."
                    className="rounded-lg border border-[#C4C5D7] bg-[#FAF8FF] px-3 py-2 text-sm text-[#1A1B23] outline-none focus:border-[#0037B0] focus:ring-2 focus:ring-[#EFEFFF]"
                  />
                </div>

                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center md:col-span-2">
                  <span className="text-xs font-semibold text-[#434655]">
                    {user
                      ? "سيتم فتح صفحة الشكاوى لاستكمال الإرسال الرسمي."
                      : "يتطلب الإرسال تسجيل الدخول بحساب المهندس."}
                  </span>
                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-lg bg-[#0037B0] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                  >
                    المتابعة لإرسال الرسالة
                  </button>
                </div>
              </form>
            </div>

            {/* Mobile App Strip */}
            <div className="flex flex-col justify-between gap-6 rounded-2xl bg-[#0037B0] p-6 text-white sm:p-8 lg:col-span-5">
              <div className="flex flex-col gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-[#1D4ED8] text-white">
                  <Smartphone className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-['Cairo',sans-serif] text-2xl font-bold text-white">
                  تطبيق مهندسي البحيرة للهواتف
                </h2>
                <p className="text-sm leading-[22px] text-[#CAD3FF]">
                  استقبل إشعارات فورية بالحفلات والرحلات والمسابقات، وتصفح العروض والمكتبة الرقمية
                  من هاتفك بتكامل مباشر مع قاعدة البيانات.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-white px-4 py-2 text-xs font-semibold text-[#0037B0]">
                  متاح لنظامي Android و iOS
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#C4C5D7] bg-[#2E3039] text-[#F0F0FB]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="flex flex-col gap-1">
            <span className="font-['Cairo',sans-serif] text-base font-bold text-[#F0F0FB] sm:text-lg">
              نقابة المهندسين الفرعية بالبحيرة — لجنة التحول الرقمي
            </span>
            <span className="text-xs text-[#C4C5D7] sm:text-sm">
              دمنهور، محافظة البحيرة • نموذج أولي لمسابقة «رواد الهندسة الرقمية»
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
            <a href="#services" className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              الخدمات
            </a>
            <a href="#updates" className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              العروض والوظائف
            </a>
            <a href="#library-education" className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              المكتبة
            </a>
            <Link to="/verify" className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              التحقق من شهادة
            </Link>
            <a href="#contact" className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              تواصل معنا
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}