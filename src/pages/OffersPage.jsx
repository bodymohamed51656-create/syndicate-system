import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import { subscribeActiveOffers, subscribeMedicalNetwork } from "../services/offersService";

function normalizeMedicalItem(raw) {
  const discountVal =
    raw.discountText ||
    raw.discount ||
    (raw.discountPercent
      ? `${raw.discountPercent}%`
      : raw.discountRate
      ? `${raw.discountRate}%`
      : "خصم نقابي");
  return {
    id: `med_${raw.id}`,
    isLegacyMedical: true,
    providerName: raw.name || raw.providerName || raw.title || "جهة طبية متعاقدة",
    category: raw.category || raw.type || "الشبكة الطبية",
    offerTitle:
      raw.specialty || raw.services || raw.description || "خدمات طبية مخفضة للمهندسين وأسرهم",
    discountText: String(discountVal),
    terms: raw.terms || "بإبراز كارنيه النقابة الساري.",
    validFrom: "",
    expiresAt: raw.expiresAt || "",
    contact: [raw.city || raw.branch, raw.address, raw.phone || raw.contact]
      .filter(Boolean)
      .join(" — "),
  };
}

export default function OffersPage() {
  const [offers, setOffers] = useState([]);
  const [medical, setMedical] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");

  useEffect(() => {
    let loadedOffers = false;
    let loadedMedical = false;
    const done = () => {
      if (loadedOffers && loadedMedical) setLoading(false);
    };

    const u1 = subscribeActiveOffers(
      (list) => {
        setOffers(list);
        loadedOffers = true;
        done();
      },
      () => {
        loadedOffers = true;
        done();
      }
    );

    const u2 = subscribeMedicalNetwork(
      (list) => {
        setMedical(list.map(normalizeMedicalItem));
        loadedMedical = true;
        done();
      },
      () => {
        loadedMedical = true;
        done();
      }
    );

    return () => {
      u1();
      u2();
    };
  }, []);

  const allItems = useMemo(() => [...offers, ...medical], [offers, medical]);

  const categories = useMemo(() => {
    const set = new Set(allItems.map((item) => item.category).filter(Boolean));
    return ["all", ...Array.from(set)];
  }, [allItems]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return allItems.filter((item) => {
      const catOk = selectedCategory === "all" || item.category === selectedCategory;
      const textOk =
        !q ||
        (item.providerName || "").toLowerCase().includes(q) ||
        (item.offerTitle || "").toLowerCase().includes(q) ||
        (item.contact || "").toLowerCase().includes(q) ||
        (item.category || "").toLowerCase().includes(q);
      return catOk && textOk;
    });
  }, [allItems, queryText, selectedCategory]);

  return (
    <AppShell
      title="العروض والخصومات"
      subtitle="دليل الشبكة الطبية والشركات والخدمات المتعاقدة مع النقابة"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        <div className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm">
          <div className="relative">
            <span
              className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-title-md text-outline"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث باسم المستشفى، المعمل، الشركة، أو المدينة..."
              className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-md border px-gutter-sm py-1.5 font-label text-label-md transition-colors duration-state-change ${
                  selectedCategory === cat
                    ? "border-primary bg-primary-tint text-on-primary-tint"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                }`}
              >
                {cat === "all" ? `الكل (${allItems.length})` : cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest py-20 text-on-surface-variant shadow-sm">
            <span
              className="material-symbols-outlined animate-spin text-headline-md text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <p className="font-label text-label-md">جارٍ تحميل دليل العروض...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
            <span className="material-symbols-outlined text-headline-lg text-outline" aria-hidden="true">
              local_offer
            </span>
            <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
              لا توجد عروض مطابقة حالياً
            </p>
            <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">
              جرّب تغيير كلمة البحث أو اختيار تصنيف آخر.
            </p>
          </div>
        ) : (
          <div className="grid gap-gutter-md md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex h-full flex-col justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm transition-colors duration-state-change hover:border-primary"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                      <span className="material-symbols-outlined text-body-lg text-primary" aria-hidden="true">
                        {item.isLegacyMedical ? "medical_services" : "local_offer"}
                      </span>
                      <span>{item.category}</span>
                    </span>
                    <span className="tabular-nums shrink-0 rounded-full border border-secondary/30 bg-secondary-container/75 px-2.5 py-0.5 font-label text-label-md text-on-secondary-container">
                      {item.discountText}
                    </span>
                  </div>

                  <h2 className="font-headline text-title-lg text-on-surface">
                    {item.providerName}
                  </h2>
                  <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                    {item.offerTitle}
                  </p>

                  {item.terms && (
                    <p className="rounded-lg border border-outline-variant/60 bg-surface-container-low p-gutter-sm font-body text-label-md leading-relaxed text-on-surface-variant">
                      <span className="font-title font-bold text-on-surface">الشروط: </span>
                      {item.terms}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 border-t border-outline-variant/60 pt-gutter-sm font-label text-label-sm text-on-surface-variant">
                  {item.contact && (
                    <p className="flex items-start gap-1.5">
                      <span className="material-symbols-outlined mt-0.5 shrink-0 text-body-lg text-outline" aria-hidden="true">
                        {item.isLegacyMedical ? "location_on" : "call"}
                      </span>
                      <span>{item.contact}</span>
                    </p>
                  )}
                  {(item.validFrom || item.expiresAt) && (
                    <p className="tabular-nums flex items-center gap-1.5 text-outline">
                      <span className="material-symbols-outlined shrink-0 text-body-lg" aria-hidden="true">
                        calendar_today
                      </span>
                      <span>
                        {item.validFrom ? `من ${item.validFrom} ` : ""}
                        {item.expiresAt ? `حتى ${item.expiresAt}` : "سارٍ"}
                      </span>
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
