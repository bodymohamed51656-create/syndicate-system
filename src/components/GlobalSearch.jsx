import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { get, ref } from "firebase/database";
import ModalDialog from "./ui/ModalDialog";
import { db } from "../config/firebase";
import { todayCairoIso } from "../utils/date";

function buildSearchItems(raw) {
  const today = todayCairoIso();
  const items = [];

  if (raw.services) {
    Object.entries(raw.services).forEach(([id, s]) => {
      if (!s || s.active === false) return;
      items.push({
        id: `srv-${id}`,
        group: "الخدمات الإلكترونية",
        icon: "post_add",
        title: s.title || id,
        subtitle: s.description || s.category || "",
        to: `/engineer/new?service=${encodeURIComponent(id)}`,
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
        to: "/engineer/committees",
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
        to: "/engineer/news",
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
        to: "/engineer/offers",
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
        to: "/engineer/opportunities",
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
        to: "/engineer/library",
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
        to: "/engineer/education",
      });
    });
  }

  return items;
}

export default function GlobalSearch() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [queryText, setQueryText] = useState("");
  const [index, setIndex] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);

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
    )
      .then((entries) => {
        if (!mounted) return;
        const built = buildSearchItems(Object.fromEntries(entries));
        setIndex(built);
        setLoaded(true);
        setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [open, loaded]);

  const handleOpen = () => {
    if (!loaded) setLoading(true);
    setOpen(true);
  };

  const results = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (!q) return index.slice(0, 12);
    return index
      .filter(
        (item) =>
          (item.title || "").toLowerCase().includes(q) ||
          (item.subtitle || "").toLowerCase().includes(q) ||
          (item.group || "").toLowerCase().includes(q)
      )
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
        title="البحث الشامل في منظومة نقيبي الذكي"
        subtitle="ابحث في الخدمات، اللجان، الأخبار، العروض، الوظائف، المكتبة، والتعليمية"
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
              autoFocus
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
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
