import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { get, ref } from "firebase/database";
import ModalDialog from "./ui/ModalDialog";
import { useAuth } from "../context/AuthContext";
import { db } from "../config/firebase";
import { todayCairoIso } from "../utils/date";
import { canManageAdminSection } from "../utils/roles";

function normalizeArabic(text = "") {
  return String(text)
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

const ENGINEER_SHORTCUTS = [
  { id: "page-home", group: "صفحات البوابة", icon: "grid_view", title: "الرئيسية — بوابة المهندس", subtitle: "الملخص السريع وحالة الاشتراك", to: "/engineer" },
  { id: "page-new", group: "صفحات البوابة", icon: "post_add", title: "تقديم طلب جديد", subtitle: "الشهادات، الكارنيه، التجديد، والإفادات", to: "/engineer/new" },
  { id: "page-assistant", group: "صفحات البوابة", icon: "smart_toy", title: "نقيبي الذكي", subtitle: "المساعد الهندسي والخدمي الذكي", to: "/engineer/assistant" },
  { id: "page-requests", group: "صفحات البوابة", icon: "assignment", title: "طلباتي", subtitle: "متابعة الطلبات ومواعيد الخزينة", to: "/engineer/requests" },
  { id: "page-profile", group: "صفحات البوابة", icon: "person", title: "ملفي وحسابي", subtitle: "البيانات النقابية، أرشيف الشهادات، وتغيير كلمة المرور", to: "/engineer/profile" },
  { id: "page-complaints", group: "صفحات البوابة", icon: "chat_bubble_outline", title: "الشكاوى والمقترحات", subtitle: "إرسال شكوى أو مقترح ومتابعة الرد", to: "/engineer/complaints" },
  { id: "page-salaries", group: "صفحات البوابة", icon: "bar_chart", title: "دليل الرواتب المهنية", subtitle: "متوسطات الرواتب حسب التخصص والخبرة", to: "/engineer/salaries" },
];

const ADMIN_SHORTCUTS = [
  { id: "adm-home", group: "صفحات الإدارة", icon: "grid_view", title: "قائمة عملي", subtitle: "لوحة المتابعة والإحصاءات والنسخ الاحتياطي", to: "/admin", section: "overview" },
  { id: "adm-requests", group: "صفحات الإدارة", icon: "assignment", title: "إدارة الطلبات", subtitle: "مراجعة الطلبات واعتمادها", to: "/admin/requests", section: "requests" },
  { id: "adm-treasury", group: "صفحات الإدارة", icon: "schedule", title: "الخزينة والمواعيد", subtitle: "تأكيد السداد وإصدار الشهادات", to: "/admin/treasury", section: "treasury" },
  { id: "adm-members", group: "صفحات الإدارة", icon: "groups", title: "الأعضاء والشهادات", subtitle: "سجل المهندسين والتحقق من العضوية", to: "/admin/members", section: "members" },
  { id: "adm-news", group: "صفحات الإدارة", icon: "newspaper", title: "الأخبار والفعاليات", subtitle: "نشر وإدارة الأخبار والرحلات", to: "/admin/news", section: "news" },
  { id: "adm-complaints", group: "صفحات الإدارة", icon: "chat_bubble_outline", title: "الشكاوى والمقترحات", subtitle: "الرد على تذاكر المهندسين", to: "/admin/complaints", section: "complaints" },
  { id: "adm-notifications", group: "صفحات الإدارة", icon: "notifications", title: "إرسال الإشعارات", subtitle: "تنبيهات جماعية أو مخصصة للأعضاء", to: "/admin/notifications", section: "notifications" },
  { id: "adm-offers", group: "صفحات الإدارة", icon: "local_offer", title: "العروض والوظائف", subtitle: "إدارة الخصومات وفرص العمل والتدريب", to: "/admin/offers", section: "offers" },
  { id: "adm-hub", group: "صفحات الإدارة", icon: "hub", title: "اللجان والمحتوى المعرفي", subtitle: "اللجان والمكتبة والتعليم والرواتب", to: "/admin/hub", section: "committees" },
  { id: "adm-radar", group: "صفحات الإدارة", icon: "bar_chart", title: "الرادار والتقارير", subtitle: "تحليلات الذكاء الاصطناعي ومؤشرات الأداء", to: "/admin/radar", section: "radar" },
];

function resolveSearchTarget(isAdmin, adminRole, engineerPath, adminPath, adminSection) {
  if (!isAdmin) return engineerPath;
  if (!adminSection || canManageAdminSection(adminRole, adminSection)) {
    return adminPath;
  }
  return "/admin";
}

function buildSearchItems(raw, { isAdmin = false, adminRole = null } = {}) {
  const today = todayCairoIso();
  const items = [];

  if (isAdmin) {
    ADMIN_SHORTCUTS.forEach((shortcut) => {
      if (canManageAdminSection(adminRole, shortcut.section)) {
        items.push(shortcut);
      }
    });
  } else {
    items.push(...ENGINEER_SHORTCUTS);
  }

  if (raw.services) {
    Object.entries(raw.services).forEach(([id, s]) => {
      if (!s || s.active === false) return;
      items.push({
        id: `srv-${id}`,
        group: "الخدمات الإلكترونية",
        icon: "post_add",
        title: s.title || id,
        subtitle: s.description || s.category || "",
        to: resolveSearchTarget(
          isAdmin,
          adminRole,
          `/engineer/new?service=${encodeURIComponent(id)}`,
          "/admin/requests",
          "requests"
        ),
      });
    });
  }

  if (raw.committees) {
    Object.values(raw.committees).forEach((c) => {
      if (!c || c.active === false) return;
      items.push({
        id: `cm-${c.id || c.name}`,
        group: "اللجان النقابية",
        icon: c.icon || "groups",
        title: c.name,
        subtitle: c.description || "",
        to: resolveSearchTarget(isAdmin, adminRole, "/engineer/committees", "/admin/hub", "committees"),
      });
    });
  }

  if (raw.news) {
    Object.entries(raw.news).forEach(([id, n]) => {
      if (!n || n.status !== "published" || (n.expiresAt && n.expiresAt < today)) return;
      items.push({
        id: `news-${id}`,
        group: "الأخبار والفعاليات",
        icon: "newspaper",
        title: n.title,
        subtitle: n.summary || n.committeeName || "",
        to: resolveSearchTarget(isAdmin, adminRole, "/engineer/news", "/admin/news", "news"),
      });
    });
  }

  if (raw.offers) {
    Object.entries(raw.offers).forEach(([id, o]) => {
      if (!o || o.status !== "active" || (o.expiresAt && o.expiresAt < today)) return;
      items.push({
        id: `offer-${id}`,
        group: "العروض والخصومات",
        icon: "local_offer",
        title: `${o.providerName || ""} — ${o.offerTitle || ""}`,
        subtitle: o.discountText || "",
        to: resolveSearchTarget(isAdmin, adminRole, "/engineer/offers", "/admin/offers", "offers"),
      });
    });
  }

  if (raw.opportunities) {
    Object.entries(raw.opportunities).forEach(([id, j]) => {
      if (!j || j.status !== "published" || (j.deadline && j.deadline < today)) return;
      items.push({
        id: `job-${id}`,
        group: "الوظائف والتدريب",
        icon: "work",
        title: j.title,
        subtitle: `${j.organization || ""} • ${j.specialization || ""}`,
        to: resolveSearchTarget(isAdmin, adminRole, "/engineer/opportunities", "/admin/offers", "offers"),
      });
    });
  }

  if (raw.libraryItems) {
    Object.entries(raw.libraryItems).forEach(([id, l]) => {
      if (!l || l.status !== "published") return;
      items.push({
        id: `lib-${id}`,
        group: "المكتبة الهندسية",
        icon: "menu_book",
        title: l.codeNumber ? `${l.codeNumber} — ${l.title}` : l.title,
        subtitle: l.division || l.summary || "",
        to: resolveSearchTarget(isAdmin, adminRole, "/engineer/library", "/admin/hub", "committees"),
      });
    });
  }

  if (raw.educationItems) {
    Object.entries(raw.educationItems).forEach(([id, e]) => {
      if (!e || e.status !== "published") return;
      items.push({
        id: `edu-${id}`,
        group: "الخدمات التعليمية",
        icon: "school",
        title: e.title,
        subtitle: `${e.stage || ""} • ${e.grade || ""} • ${e.subject || ""}`,
        to: resolveSearchTarget(isAdmin, adminRole, "/engineer/education", "/admin/hub", "committees"),
      });
    });
  }

  return items;
}

export default function GlobalSearch() {
  const { role, adminRole } = useAuth();
  const isAdmin = role === "admin";
  const navigate = useNavigate();
  const inputRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [queryText, setQueryText] = useState("");
  const [rawData, setRawData] = useState(null);
  const [loaded, setLoaded] = useState(false);

  const loading = open && !loaded;

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open || loaded) return undefined;
    let mounted = true;
    const collections = [
      "services",
      "committees",
      "news",
      "offers",
      "opportunities",
      "libraryItems",
      "educationItems",
    ];
    Promise.all(
      collections.map((key) =>
        get(ref(db, key))
          .then((snap) => [key, snap.exists() ? snap.val() : {}])
          .catch(() => [key, {}])
      )
    ).then((entries) => {
      if (!mounted) return;
      setRawData(Object.fromEntries(entries));
      setLoaded(true);
    });
    return () => {
      mounted = false;
    };
  }, [open, loaded]);

  const index = useMemo(
    () => buildSearchItems(rawData || {}, { isAdmin, adminRole }),
    [rawData, isAdmin, adminRole]
  );

  const handleOpen = () => {
    setOpen(true);
  };

  const results = useMemo(() => {
    const q = normalizeArabic(queryText);
    if (!q) return index.slice(0, 12);
    return index
      .filter((item) => {
        const haystack = normalizeArabic(
          `${item.title || ""} ${item.subtitle || ""} ${item.group || ""}`
        );
        return haystack.includes(q);
      })
      .slice(0, 20);
  }, [index, queryText]);

  const handleSelect = (item) => {
    setOpen(false);
    setQueryText("");
    navigate(item.to);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        aria-label="بحث شامل في البوابة"
        className="inline-flex h-10 items-center gap-gutter-xs rounded-md border border-outline-variant bg-surface px-gutter-sm font-label text-label-md text-on-surface-variant transition-colors duration-state-change hover:border-primary hover:bg-primary-tint/50 hover:text-on-surface"
      >
        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
          search
        </span>
        <span className="hidden md:inline">بحث شامل</span>
        <kbd
          dir="ltr"
          className="hidden rounded border border-outline-variant bg-surface-container-lowest px-1.5 py-0.5 font-mono text-[10px] text-on-surface-variant lg:inline"
        >
          Ctrl+K
        </kbd>
      </button>

      <ModalDialog
        open={open}
        onClose={() => setOpen(false)}
        title="البحث الشامل في البوابة الرقمية لنقابة المهندسين بالبحيرة"
        subtitle="ابحث في الصفحات، الخدمات، اللجان، الأخبار، العروض، الوظائف، المكتبة، والتعليمية"
        size="lg"
      >
        <div className="flex flex-col gap-gutter-md font-body">
          <div className="relative">
            <span
              className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-title-lg text-outline"
              aria-hidden="true"
            >
              search
            </span>
            <input
              ref={inputRef}
              autoFocus
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && results.length > 0) {
                  e.preventDefault();
                  handleSelect(results[0]);
                }
              }}
              placeholder="اكتب كلمة البحث (مثل: شهادة، ECP 203، خصم، BIM، فيزياء)..."
              className="w-full rounded-lg border border-primary/50 bg-surface py-3 pl-4 pr-11 font-body text-body-lg text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
          </div>

          {loading ? (
            <div className="flex justify-center py-10">
              <span className="material-symbols-outlined animate-spin text-headline-md text-primary" aria-hidden="true">
                progress_activity
              </span>
            </div>
          ) : results.length === 0 ? (
            <p className="rounded-lg bg-surface-container-low py-10 text-center font-label text-label-lg text-on-surface-variant">
              لا توجد نتائج مطابقة لكلمة «{queryText}».
            </p>
          ) : (
            <ul className="flex max-h-[50vh] flex-col gap-1.5 overflow-y-auto">
              {results.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => handleSelect(item)}
                    className="flex w-full items-center gap-gutter-sm rounded-lg border border-outline-variant/60 bg-surface-container-lowest p-gutter-sm text-right transition-colors hover:border-primary hover:bg-primary-tint/40"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-tint text-primary">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        {item.icon}
                      </span>
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-title text-body-md text-on-surface">
                        {item.title}
                      </p>
                      <p className="truncate font-label text-label-sm text-on-surface-variant">
                        {item.group}
                        {item.subtitle ? ` • ${item.subtitle}` : ""}
                      </p>
                    </div>
                    <span className="material-symbols-outlined shrink-0 text-title-md text-primary" aria-hidden="true">
                      arrow_back
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </ModalDialog>
    </>
  );
}
