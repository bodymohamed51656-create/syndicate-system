import { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  FileCheck2,
  FilePlus2,
  FileText,
  Lock,
  Menu,
  MessageSquare,
  QrCode,
  Search,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  X,
  Zap,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { subscribeServices } from "../services/requestsService";
import { subscribePublishedNews } from "../services/newsService";
import { subscribeActiveOffers } from "../services/offersService";
import { subscribeOpportunities } from "../services/opportunitiesService";
import { subscribeCommittees } from "../services/committeesService";
import { subscribePublishedLibrary } from "../services/libraryService";
import { todayCairoIso } from "../utils/date";
import InstallAppButton from "../components/pwa/InstallAppButton";
import BrandLogo from "../components/ui/BrandLogo";
import heroImg from "../assets/hero-engineering.jpg";

const THREE_CORE_SERVICES = [
  {
    id: "electronic-requests",
    title: "المعاملات والطلبات النقابية الإلكترونية",
    summary:
      "تقديم طلباتك النقابية إلكترونياً من مكانك ومتابعة كل مرحلة بوضوح حتى صدور الوثيقة.",
    Icon: FileText,
    points: [
      "استخراج شهادات القيد والإفادات وتجديد الكارنيه والاشتراك السنوي.",
      "فحص ذكي تلقائي للمستندات ومطابقة البيانات فور الرفع لتجنب المرفوضات.",
      "اعتماد مباشر للخدمات المجانية وحجز مواعيد خزينة منظم للخدمات برسوم.",
    ],
    memberPath: "/engineer/new",
  },
  {
    id: "community-benefits",
    title: "المجتمع النقابي والمزايا والفرص",
    summary:
      "مساحة موحدة لمتابعة أخبار النقابة وأنشطة لجانها والاستفادة من المزايا والفرص المعتمدة.",
    Icon: Users,
    points: [
      "الأخبار والبيانات الرسمية ودليل اللجان النقابية المتخصصة والفعاليات.",
      "دليل العروض والخصومات الطبية والخدمية المعتمدة للأعضاء وأسرهم.",
      "فرص العمل والتدريب الهندسي وبوابة رسمية للشكاوى والمقترحات.",
    ],
    memberPath: "/engineer/news",
  },
  {
    id: "knowledge-education",
    title: "المعرفة والتعليم والدعم الذكي",
    summary:
      "موارد هندسية وتعليمية موثّقة تدعم التطور المهني للمهندس وتخدم أبناءه في مراحلهم الدراسية.",
    Icon: BookOpen,
    points: [
      "المكتبة الهندسية الرقمية للأكواد والمراجع ودليل الرواتب المهنية.",
      "المنصة التعليمية المصنفة لأبناء المهندسين مع اختبارات تدريبية منظمة.",
      "المساعد الذكي للاستفسارات النقابية والهندسية العامة داخل البوابة.",
    ],
    memberPath: "/engineer/library",
  },
];

const SYSTEM_GOALS = [
  {
    id: "ease",
    title: "تيسير الإجراءات وتوفير وقت المهندس",
    description:
      "تقليص الزيارات الورقية وإنجاز الطلبات النقابية ومتابعة حالتها خطوة بخطوة من الهاتف أو الحاسوب.",
    Icon: Zap,
  },
  {
    id: "trust",
    title: "رفع الدقة والموثوقية الرقمية",
    description:
      "مراجعة ذكية تلقائية للمستندات ومطابقة هوية العضو، مع توثيق الشهادات الصادرة برمز تحقق QR قابل للفحص الفوري.",
    Icon: ShieldCheck,
  },
  {
    id: "family",
    title: "خدمة المهندس وأسرته في منصة واحدة",
    description:
      "توحيد المعاملات النقابية، المزايا الطبية، فرص التوظيف والتدريب، والمنصة التعليمية لأبناء المهندسين تحت حساب واحد.",
    Icon: Award,
  },
  {
    id: "transparency",
    title: "شفافية التواصل وسرعة الاستجابة",
    description:
      "توفير قناة رسمية منظمة للشكاوى والمقترحات وإشعارات فورية بكل تحديث يطرأ على طلبات العضو أو قرارات اللجان.",
    Icon: MessageSquare,
  },
];

const WORKFLOW_STEPS = [
  {
    step: "1",
    title: "تسجيل وتوثيق الحساب",
    description:
      "إنشاء حساب ببياناتك النقابية (رقم القيد، البريد الإلكتروني، ورقم الهاتف) بحماية تمنع تكرار البيانات.",
  },
  {
    step: "2",
    title: "اختيار الخدمة ورفع الأوراق",
    description:
      "تحديد الخدمة المطلوبة وإرفاق المستندات ليتم فحصها تلقائياً والتحقق من وضوحها ومطابقة الاسم.",
  },
  {
    step: "3",
    title: "المراجعة والاعتماد المنظّم",
    description:
      "مراجعة سريعة من الإدارة، مع اعتماد مباشر للخدمات المجانية أو حجز موعد خزينة للخدمات برسوم.",
  },
  {
    step: "4",
    title: "الاستلام والتحقق الفوري",
    description:
      "صدور الوثيقة أو تحديث العضوية فوراً برمز QR رسمي يتيح لأي جهة التحقق من صحة الشهادة.",
  },
];

const HERO_HIGHLIGHTS = [
  {
    title: "توثيق فوري",
    subtitle: "شهادات برمز QR",
    Icon: ShieldCheck,
  },
  {
    title: "فحص ذكي",
    subtitle: "مطابقة المستندات آلياً",
    Icon: FileCheck2,
  },
  {
    title: "متابعة مباشرة",
    subtitle: "تتبع حالة كل طلب",
    Icon: Clock,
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

  const dashboardPath = role === "admin" ? "/admin" : "/engineer";

  const navLinks = useMemo(() => {
    const base = [
      { href: "#top", label: "الرئيسية" },
      { href: "#services", label: "الخدمات الرئيسية" },
      { href: "#goals", label: "أهداف المنظومة" },
      { href: "#how-it-works", label: "آلية العمل" },
    ];
    if (user) {
      base.push({ href: "#member-updates", label: "المستجدات الحية" });
    }
    return base;
  }, [user]);

  // لا يتم تحميل أي بيانات من قاعدة البيانات إلا بعد تسجيل الدخول
  useEffect(() => {
    if (!user) return undefined;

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
  }, [user]);

  useEffect(() => {
    if (!hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) {
      target.scrollIntoView({ behavior: "smooth" });
    }
  }, [hash]);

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
            ? "bg-[#82F5C1] text-[#003825]"
            : "bg-[#EFEFFF] text-[#002682]",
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
    if (!user) return [];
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
  }, [user, liveServices, liveCommittees, liveNews, liveOffers, liveJobs, liveLibrary]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const q = String(searchQuery || "").trim();
    if (!q || !user) return;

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
    const nextIdx = (idx + delta + TABS.length) % TABS.length;
    setActiveTab(TABS[nextIdx].key);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8FF] font-['IBM_Plex_Sans_Arabic',sans-serif] text-[#1A1B23] antialiased">
      {/* Top Navigation Shell */}
      <header className="sticky top-0 z-30 w-full border-b border-[#DCDDF0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-3 sm:gap-3 sm:px-6 sm:py-3.5 lg:gap-6 lg:px-8">
          {/* Brand Mark */}
          <a
            href="#top"
            className="flex min-w-0 items-center gap-2 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0] sm:gap-3"
          >
            <BrandLogo className="h-9 w-9 shrink-0 sm:h-11 sm:w-11" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-['Cairo',sans-serif] text-[14px] font-bold leading-tight text-[#1A1B23] sm:text-lg">
                نقابة المهندسين بالبحيرة
              </span>
              <span className="hidden truncate text-xs font-semibold text-[#006C4A] sm:block">
                البوابة الرقمية الموحدة
              </span>
            </div>
          </a>

          {/* Primary Navigation (Desktop) */}
          <nav aria-label="التنقل الرئيسي" className="hidden items-center gap-6 lg:flex">
            {navLinks.map((link, idx) => (
              <a
                key={link.href}
                href={link.href}
                className={`py-1 text-sm font-semibold transition-colors ${
                  idx === 0
                    ? "border-b-2 border-[#0037B0] text-[#0037B0]"
                    : "text-[#3B3E4D] hover:text-[#0037B0]"
                }`}
              >
                {link.label}
              </a>
            ))}
            <Link
              to="/verify"
              className="inline-flex items-center gap-1.5 py-1 text-sm font-semibold text-[#3B3E4D] transition-colors hover:text-[#0037B0]"
            >
              <QrCode className="h-4 w-4 text-[#006C4A]" aria-hidden="true" />
              التحقق من شهادة
            </Link>
          </nav>

          {/* Auth & PWA Actions */}
          <div className="flex shrink-0 items-center gap-2.5">
            <InstallAppButton variant="landing-header" />
            {user ? (
              <Link
                to={dashboardPath}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl bg-[#0037B0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0]"
              >
                لوحة التحكم
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-[#C4C5D7] bg-white px-3.5 py-2 text-sm font-semibold text-[#0037B0] transition-colors hover:bg-[#EFEFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0] sm:px-4"
                >
                  دخول
                </Link>
                <Link
                  to="/login?mode=register"
                  className="hidden min-h-[42px] items-center justify-center rounded-xl bg-[#0037B0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0] sm:inline-flex"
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
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#C4C5D7] bg-white text-[#1A1B23] lg:hidden"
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
          <div className="sheet-enter border-t border-[#DCDDF0] bg-white px-4 py-3 shadow-lg lg:hidden">
            <nav className="flex flex-col gap-1" aria-label="قائمة الجوال">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#3B3E4D] hover:bg-[#EFEFFF] hover:text-[#0037B0]"
                >
                  {link.label}
                </a>
              ))}
              <Link
                to="/verify"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-semibold text-[#3B3E4D] hover:bg-[#EFEFFF] hover:text-[#0037B0]"
              >
                <QrCode className="h-4 w-4 text-[#006C4A]" aria-hidden="true" />
                التحقق من شهادة
              </Link>
              <div className="mt-2 border-t border-[#EFEFFF] pt-2">
                <InstallAppButton variant="sidebar" />
              </div>
              {!user && (
                <Link
                  to="/login?mode=register"
                  onClick={() => setMobileMenuOpen(false)}
                  className="mt-2 inline-flex items-center justify-center rounded-xl bg-[#0037B0] px-4 py-2.5 text-sm font-semibold text-white"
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
        <section className="border-b border-[#DCDDF0] bg-[#FAF8FF] py-10 sm:py-16 lg:py-24">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 sm:gap-10 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
            {/* Right Column (RTL) */}
            <div className="flex flex-col gap-5 sm:gap-6 lg:col-span-7">
              <div className="flex flex-col gap-3 sm:gap-4">
                <h1 className="font-['Cairo',sans-serif] text-[26px] font-extrabold leading-[1.35] text-[#1A1B23] sm:text-[38px] lg:text-[44px] lg:leading-[1.28]">
                  البوابة الرقمية لنقابة المهندسين بالبحيرة
                </h1>
                <p className="max-w-[60ch] text-[15px] leading-[1.85] text-[#3B3E4D] sm:text-[17px] sm:leading-[1.9]">
                  منظومة رقمية موحدة لخدمة مهندسي محافظة البحيرة وأسرهم؛ تجمع المعاملات النقابية
                  الإلكترونية، والتواصل المجتمعي والمزايا المهنية، والمكتبة الهندسية والمنصة
                  التعليمية في تجربة واحدة آمنة ومريحة.
                </p>
              </div>

              {/* Primary Actions */}
              {!user ? (
                <div className="flex flex-col gap-3.5 pt-1 sm:gap-4">
                  <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                    <Link
                      to="/login"
                      className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#0037B0] px-6 py-3 text-[15px] font-semibold text-white shadow-sm transition-colors hover:bg-[#1D4ED8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0] sm:w-auto"
                    >
                      <span>تسجيل الدخول للبوابة</span>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/login?mode=register"
                      className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-[#C4C5D7] bg-white px-6 py-3 text-[15px] font-semibold text-[#0037B0] transition-colors hover:bg-[#EFEFFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0037B0] sm:w-auto"
                    >
                      إنشاء حساب مهندس
                    </Link>
                    <Link
                      to="/verify"
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#DCDDF0] bg-[#F3F2FE] px-5 py-3 text-sm font-semibold text-[#003825] transition-colors hover:bg-[#EFEFFF] sm:min-h-[48px] sm:w-auto"
                    >
                      <QrCode className="h-4 w-4 text-[#006C4A]" aria-hidden="true" />
                      <span>التحقق من شهادة QR</span>
                    </Link>
                  </div>

                  <div className="flex items-start gap-2.5 rounded-xl border border-[#DCDDF0] bg-white px-4 py-3 text-sm leading-[1.75] text-[#3B3E4D]">
                    <Lock className="mt-1 h-4 w-4 shrink-0 text-[#006C4A]" aria-hidden="true" />
                    <span>
                      حفاظاً على خصوصية الأعضاء والمنظومة، لا تظهر تفاصيل الأخبار أو العروض أو
                      الوظائف أو المكتبة إلا بعد تسجيل الدخول بحسابك.
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-4 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to={dashboardPath}
                      className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0037B0] px-6 py-3 text-[15px] font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                    >
                      <span>الانتقال إلى لوحة التحكم</span>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    {role !== "admin" && (
                      <Link
                        to="/engineer/new"
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-[#C4C5D7] bg-white px-5 py-3 text-[15px] font-semibold text-[#0037B0] transition-colors hover:bg-[#EFEFFF]"
                      >
                        <FilePlus2 className="h-4 w-4" aria-hidden="true" />
                        <span>تقديم طلب جديد</span>
                      </Link>
                    )}
                  </div>

                  {/* Authenticated Quick Search */}
                  <form
                    role="search"
                    onSubmit={handleSearchSubmit}
                    className="flex flex-col items-stretch gap-2 rounded-xl border border-[#C4C5D7] bg-white p-2 focus-within:border-[#0037B0] focus-within:ring-2 focus-within:ring-[#EFEFFF] sm:flex-row sm:items-center"
                  >
                    <div className="flex flex-1 items-center gap-2.5 px-2.5">
                      <Search className="h-5 w-5 shrink-0 text-[#3B3E4D]" aria-hidden="true" />
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        aria-label="ابحث في بيانات البوابة"
                        placeholder="ابحث داخل الأخبار، العروض، الوظائف، المكتبة، أو الخدمات..."
                        className="w-full border-0 bg-transparent p-0 text-sm text-[#1A1B23] placeholder:text-[#434655] focus:outline-none focus:ring-0"
                      />
                    </div>
                    <button
                      type="submit"
                      className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#0037B0] px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                    >
                      بحث
                    </button>
                  </form>

                  {searchResult && (
                    <div className="flex items-start justify-between gap-4 rounded-xl border border-[#DCDDF0] bg-[#F3F2FE] p-4">
                      <div className="flex min-w-0 flex-1 items-start gap-2.5">
                        <Sparkles
                          className="mt-0.5 h-5 w-5 shrink-0 text-[#006C4A]"
                          aria-hidden="true"
                        />
                        <div className="flex min-w-0 flex-1 flex-col gap-2">
                          <span className="text-sm font-semibold text-[#1A1B23]">
                            نتائج البحث عن «{searchResult.query}»
                          </span>
                          {searchResult.matches.length > 0 ? (
                            <ul className="space-y-2">
                              {searchResult.matches.map((m, i) => (
                                <li key={`${m.title}-${i}`} className="text-sm text-[#3B3E4D]">
                                  <span className="ml-2 rounded border border-[#DCDDF0] bg-white px-2 py-0.5 text-xs font-semibold text-[#0037B0]">
                                    {m.type}
                                  </span>
                                  <Link
                                    to={m.to}
                                    className="font-semibold text-[#1A1B23] underline decoration-[#C4C5D7] underline-offset-4 hover:text-[#0037B0]"
                                  >
                                    {m.title}
                                  </Link>
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-[#3B3E4D]">
                              لم نجد تطابقاً مباشراً — جرّب كلمة بحث أخرى أو تصفح الأقسام من لوحة
                              التحكم.
                            </p>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSearchResult(null)}
                        aria-label="إغلاق النتائج"
                        className="shrink-0 rounded-lg p-1 text-[#3B3E4D] hover:bg-white"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Left Column (RTL): Clean Visual Frame + Calm Highlights */}
            <div className="flex flex-col gap-4 lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-[#DCDDF0] bg-[#002682] shadow-[0_14px_36px_-18px_rgba(0,38,130,0.22)]">
                <img
                  src={heroImg}
                  alt="منظومة هندسية رقمية تجمع التصميم المعماري والبنية التحتية مع التوثيق والتحول الرقمي لنقابة المهندسين بالبحيرة"
                  className="aspect-[16/9] w-full object-cover object-center"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
                {HERO_HIGHLIGHTS.map(({ title, subtitle, Icon }) => (
                  <div
                    key={title}
                    className="flex flex-row items-center gap-3 rounded-xl border border-[#DCDDF0] bg-white p-3.5 sm:flex-col sm:items-start sm:gap-1.5 sm:p-4"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EFEFFF] text-[#002682] sm:h-9 sm:w-9">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="flex min-w-0 flex-col">
                      <span className="font-['Cairo',sans-serif] text-sm font-bold text-[#1A1B23]">
                        {title}
                      </span>
                      <span className="text-xs leading-relaxed text-[#3B3E4D]">{subtitle}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: The Three Main Services */}
        <section
          id="services"
          className="scroll-mt-16 border-b border-[#DCDDF0] bg-[#F3F2FE] py-12 sm:scroll-mt-20 sm:py-16 lg:py-24"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-7 px-4 sm:gap-10 sm:px-6 lg:px-8">
            <div className="flex max-w-2xl flex-col gap-2.5 sm:gap-3">
              <h2 className="font-['Cairo',sans-serif] text-2xl font-extrabold text-[#1A1B23] lg:text-[34px] lg:leading-[1.35]">
                ماذا تقدم البوابة الرقمية؟
              </h2>
              <p className="text-[15px] leading-[1.85] text-[#3B3E4D] sm:text-base">
                ثلاث خدمات رئيسية متكاملة تغطي المعاملات النقابية، المزايا المجتمعية، والمعرفة
                والتعليم؛ وتُفتح تفاصيلها الكاملة بمجرد تسجيل الدخول.
              </p>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-4 sm:gap-6 lg:grid-cols-3">
              {THREE_CORE_SERVICES.map(({ id, title, summary, Icon, points, memberPath }) => (
                <article
                  key={id}
                  className="flex h-full flex-col justify-between gap-5 rounded-2xl border border-[#DCDDF0] bg-white p-5 shadow-[0_2px_12px_-6px_rgba(0,38,130,0.06)] transition-colors hover:border-[#0037B0] sm:gap-6 sm:p-8"
                >
                  <div className="flex flex-col gap-5">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#EFEFFF] text-[#002682]">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>

                    <div className="flex flex-col gap-2.5">
                      <h3 className="font-['Cairo',sans-serif] text-xl font-bold leading-snug text-[#1A1B23]">
                        {title}
                      </h3>
                      <p className="text-[15px] leading-[1.85] text-[#3B3E4D]">{summary}</p>
                    </div>

                    <ul className="flex flex-col gap-3 border-t border-[#EFEFFF] pt-4">
                      {points.map((point) => (
                        <li
                          key={point}
                          className="flex items-start gap-2.5 text-sm leading-[1.8] text-[#1A1B23]"
                        >
                          <CheckCircle2
                            className="mt-1 h-4 w-4 shrink-0 text-[#006C4A]"
                            aria-hidden="true"
                          />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="border-t border-[#EFEFFF] pt-4">
                    <Link
                      to={user ? memberPath : "/login"}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0037B0] transition-colors hover:text-[#1D4ED8]"
                    >
                      <span>{user ? "الدخول للقسم الآن" : "سجّل الدخول للاستفادة من الخدمة"}</span>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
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
          className="scroll-mt-16 border-b border-[#DCDDF0] bg-[#FAF8FF] py-12 sm:scroll-mt-20 sm:py-16 lg:py-24"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-7 px-4 sm:gap-10 sm:px-6 lg:px-8">
            <div className="flex max-w-2xl flex-col gap-3">
              <h2 className="font-['Cairo',sans-serif] text-2xl font-extrabold text-[#1A1B23] lg:text-[34px] lg:leading-[1.35]">
                أهداف المنظومة الرقمية
              </h2>
              <p className="text-base leading-[1.85] text-[#3B3E4D]">
                رؤية عملية للتحول الرقمي في نقابة المهندسين بالبحيرة تضع وضوح الإجراء وراحة العضو في
                المقدمة.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {SYSTEM_GOALS.map(({ id, title, description, Icon }) => (
                <article
                  key={id}
                  className="flex items-start gap-4 rounded-2xl border border-[#DCDDF0] bg-white p-6 sm:p-7"
                >
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#EFEFFF] text-[#002682]">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="flex flex-col gap-2">
                    <h3 className="font-['Cairo',sans-serif] text-lg font-bold leading-snug text-[#1A1B23]">
                      {title}
                    </h3>
                    <p className="text-[15px] leading-[1.85] text-[#3B3E4D]">{description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: How It Works */}
        <section
          id="how-it-works"
          className="scroll-mt-16 border-b border-[#DCDDF0] bg-[#F3F2FE] py-12 sm:scroll-mt-20 sm:py-16 lg:py-24"
        >
          <div className="mx-auto flex max-w-7xl flex-col gap-7 px-4 sm:gap-10 sm:px-6 lg:px-8">
            <div className="flex max-w-2xl flex-col gap-3">
              <h2 className="font-['Cairo',sans-serif] text-2xl font-extrabold text-[#1A1B23] lg:text-[34px] lg:leading-[1.35]">
                كيف تعمل البوابة؟
              </h2>
              <p className="text-base leading-[1.85] text-[#3B3E4D]">
                أربع خطوات منظّمة تبدأ بإنشاء حسابك النقابي وتنتهي باستلام خدمتك أو شهادتك الموثّقة
                بكل سهولة.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {WORKFLOW_STEPS.map(({ step, title, description }) => (
                <article
                  key={step}
                  className="flex flex-col gap-4 rounded-2xl border border-[#DCDDF0] bg-white p-6"
                >
                  <span className="tabular-nums flex h-10 w-10 items-center justify-center rounded-xl bg-[#0037B0] font-['Cairo',sans-serif] text-base font-bold text-white">
                    {step}
                  </span>
                  <div className="flex flex-col gap-2">
                    <h3 className="font-['Cairo',sans-serif] text-lg font-bold text-[#1A1B23]">
                      {title}
                    </h3>
                    <p className="text-sm leading-[1.85] text-[#3B3E4D]">{description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section 5: Authenticated Live Updates (Hidden Completely When Logged Out) */}
        {user && (
          <section
            id="member-updates"
            className="scroll-mt-20 border-b border-[#DCDDF0] bg-[#FAF8FF] py-16 lg:py-20"
          >
            <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:px-8">
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="flex flex-col gap-2">
                  <h2 className="font-['Cairo',sans-serif] text-2xl font-extrabold text-[#1A1B23] lg:text-[32px]">
                    أحدث المستجدات والفرص للأعضاء
                  </h2>
                  <p className="text-base leading-[1.8] text-[#3B3E4D]">
                    محتوى حيّ ومحدّث يظهر لك بعد تسجيل الدخول لمتابعة أخبار النقابة وعروضها وفرصها.
                  </p>
                </div>
                <Link
                  to={dashboardPath}
                  className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#0037B0] hover:text-[#1D4ED8]"
                >
                  <span>عرض كل الأقسام في لوحة التحكم</span>
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              <div className="flex flex-col gap-6">
                <div
                  role="tablist"
                  aria-label="مستجدات النقابة"
                  className="inline-flex w-fit flex-wrap items-center gap-1 rounded-xl border border-[#DCDDF0] bg-[#EDEDF9] p-1"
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
                            : "text-[#3B3E4D] hover:text-[#1A1B23]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {activeTab === "news" && (
                  <div
                    role="tabpanel"
                    id="panel-news"
                    aria-labelledby="tab-news"
                    className="grid grid-cols-1 gap-5 md:grid-cols-3"
                  >
                    {displayNews.length > 0 ? (
                      displayNews.map((item) => (
                        <Link
                          key={item.id}
                          to={item.to}
                          className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DCDDF0] bg-white p-6 transition-colors hover:border-[#0037B0]"
                        >
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                              <span className="text-[#006C4A]">{item.committee}</span>
                              <span
                                dir="ltr"
                                className="tabular-nums font-['JetBrains_Mono',monospace] text-[#3B3E4D]"
                              >
                                {item.date}
                              </span>
                            </div>
                            <h3 className="font-['Cairo',sans-serif] text-lg font-bold text-[#1A1B23]">
                              {item.title}
                            </h3>
                            <p className="text-sm leading-[1.8] text-[#3B3E4D]">{item.summary}</p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0037B0]">
                            <span>اقرأ التفاصيل</span>
                            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        </Link>
                      ))
                    ) : (
                      <p className="text-sm text-[#3B3E4D]">لا توجد أخبار منشورة حالياً.</p>
                    )}
                  </div>
                )}

                {activeTab === "offers" && (
                  <div
                    role="tabpanel"
                    id="panel-offers"
                    aria-labelledby="tab-offers"
                    className="grid grid-cols-1 gap-5 md:grid-cols-3"
                  >
                    {displayOffers.length > 0 ? (
                      displayOffers.map((item) => (
                        <article
                          key={item.id}
                          className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DCDDF0] bg-white p-6"
                        >
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="font-['Cairo',sans-serif] text-lg font-bold text-[#1A1B23]">
                                {item.title}
                              </h3>
                              <span className="shrink-0 rounded-full bg-[#82F5C1] px-2.5 py-1 text-xs font-semibold text-[#003825]">
                                {item.badge}
                              </span>
                            </div>
                            <p className="text-sm leading-[1.8] text-[#3B3E4D]">{item.summary}</p>
                            <span className="text-xs font-semibold text-[#3B3E4D]">
                              ساري حتى: <span dir="ltr">{item.validUntil}</span>
                            </span>
                          </div>
                          <div className="flex justify-end border-t border-[#EFEFFF] pt-3">
                            <Link
                              to={item.to}
                              className="rounded-lg bg-[#0037B0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                            >
                              استفد من العرض
                            </Link>
                          </div>
                        </article>
                      ))
                    ) : (
                      <p className="text-sm text-[#3B3E4D]">لا توجد عروض نشطة حالياً.</p>
                    )}
                  </div>
                )}

                {activeTab === "jobs" && (
                  <div
                    role="tabpanel"
                    id="panel-jobs"
                    aria-labelledby="tab-jobs"
                    className="grid grid-cols-1 gap-5 md:grid-cols-3"
                  >
                    {displayJobs.length > 0 ? (
                      displayJobs.map((item) => (
                        <article
                          key={item.id}
                          className="flex flex-col justify-between gap-4 rounded-2xl border border-[#DCDDF0] bg-white p-6"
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
                            <p className="text-sm leading-[1.8] text-[#3B3E4D]">{item.summary}</p>
                            <span className="text-xs font-semibold text-[#3B3E4D]">
                              آخر موعد: <span dir="ltr">{item.deadline}</span>
                            </span>
                          </div>
                          <div className="flex justify-end border-t border-[#EFEFFF] pt-3">
                            <Link
                              to={item.to}
                              className="rounded-lg bg-[#0037B0] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                            >
                              التفاصيل والتقديم
                            </Link>
                          </div>
                        </article>
                      ))
                    ) : (
                      <p className="text-sm text-[#3B3E4D]">لا توجد فرص متاحة حالياً.</p>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Section 6: Start Now / Member Gateway + Mobile App (PWA) */}
        <section className="bg-[#FAF8FF] py-12 sm:py-16 lg:py-20">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-stretch gap-5 px-4 sm:gap-6 sm:px-6 lg:grid-cols-12 lg:gap-8 lg:px-8">
            {/* Gateway Card */}
            <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#DCDDF0] bg-white p-5 sm:p-9 lg:col-span-7">
              <div className="flex flex-col gap-3">
                <h2 className="font-['Cairo',sans-serif] text-2xl font-extrabold text-[#1A1B23] sm:text-[28px]">
                  {user
                    ? "مساحتك الرقمية جاهزة للاستخدام"
                    : "سجّل دخولك للوصول الكامل لخدمات البوابة"}
                </h2>
                <p className="max-w-[58ch] text-[15.5px] leading-[1.9] text-[#3B3E4D]">
                  {user
                    ? "يمكنك الانتقال مباشرة إلى لوحة التحكم لمتابعة طلباتك، تصفح العروض والمكتبة، أو إرسال شكوى ومقترح رسمي للإدارة."
                    : "بمجرد تسجيل الدخول بحساب المهندس يمكنك التقديم على الخدمات الإلكترونية، تصفح الأخبار والخصومات الطبية وفرص العمل، والوصول للمكتبة الهندسية ومنصة أبناء المهندسين."}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 pt-2 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                {user ? (
                  <>
                    <Link
                      to={dashboardPath}
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0037B0] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] sm:w-auto"
                    >
                      <span>فتح لوحة التحكم</span>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    {role !== "admin" && (
                      <Link
                        to="/engineer/complaints"
                        className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-[#C4C5D7] bg-white px-5 py-2.5 text-sm font-semibold text-[#0037B0] transition-colors hover:bg-[#EFEFFF] sm:w-auto"
                      >
                        الشكاوى والمقترحات
                      </Link>
                    )}
                  </>
                ) : (
                  <>
                    <Link
                      to="/login"
                      className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#0037B0] px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] sm:w-auto"
                    >
                      <span>تسجيل الدخول</span>
                      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    </Link>
                    <Link
                      to="/login?mode=register"
                      className="inline-flex min-h-[46px] w-full items-center justify-center rounded-xl border border-[#C4C5D7] bg-white px-5 py-2.5 text-sm font-semibold text-[#0037B0] transition-colors hover:bg-[#EFEFFF] sm:w-auto"
                    >
                      إنشاء حساب جديد
                    </Link>
                  </>
                )}
              </div>
            </div>

            {/* Mobile App Strip */}
            <div className="flex flex-col justify-between gap-6 rounded-2xl bg-[#0037B0] p-7 text-white sm:p-9 lg:col-span-5">
              <div className="flex flex-col gap-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
                  <Smartphone className="h-6 w-6" aria-hidden="true" />
                </div>
                <h2 className="font-['Cairo',sans-serif] text-2xl font-bold text-white">
                  تطبيق مهندسي البحيرة للهواتف
                </h2>
                <p className="text-[15px] leading-[1.85] text-[#DCE3FF]">
                  ثبّت البوابة كتطبيق مباشر على هاتفك أو جهازك للوصول السريع لخدماتك ومتابعة
                  التحديثات مع دعم التصفح الأساسي دون اتصال بالإنترنت.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <InstallAppButton variant="landing-card" />
                <span className="rounded-xl border border-white/25 bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-[#EFEFFF]">
                  يدعم Android و iOS والكمبيوتر
                </span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DCDDF0] bg-[#2E3039] text-[#F0F0FB]">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center lg:px-8">
          <div className="flex flex-col gap-1">
            <span className="font-['Cairo',sans-serif] text-base font-bold text-[#F0F0FB] sm:text-lg">
              البوابة الرقمية لنقابة المهندسين بالبحيرة — لجنة التحول الرقمي
            </span>
            <span className="text-xs text-[#C4C5D7] sm:text-sm">
              دمنهور، محافظة البحيرة • منظومة الخدمات الرقمية لمهندسي البحيرة وأسرهم
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs font-semibold">
            <a href="#services" className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              الخدمات الرئيسية
            </a>
            <a href="#goals" className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              أهداف المنظومة
            </a>
            <a href="#how-it-works" className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              آلية العمل
            </a>
            <Link to="/verify" className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              التحقق من شهادة
            </Link>
            <Link to={user ? dashboardPath : "/login"} className="text-[#F0F0FB] hover:text-[#B7C4FF]">
              {user ? "لوحة التحكم" : "تسجيل الدخول"}
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
