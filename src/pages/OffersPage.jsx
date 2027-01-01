import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import { CardsSkeletonGrid } from "../components/ui/SkeletonLoaders";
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
      <div className="flex flex-col gap-5 font-body text-on-surface">
        <div className="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-white p-3.5 shadow-[0_2px_10px_-6px_rgba(var(--theme-primary-dark-rgb),0.06)]">
          <div className="relative">
            <span
              className="material-symbols-outlined pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[18px] text-ink-muted"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              aria-label="بحث في العروض والخصومات"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              className="w-full rounded-xl border border-border-subtle bg-surface py-2.5 pl-3.5 pr-10 text-sm text-on-surface outline-none transition-colors focus:border-primary focus:bg-white focus:ring-2 focus:ring-primary-tint"
            />
          </div>

          <div className="scrollbar-none flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:pb-0">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[36px] shrink-0 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  selectedCategory === cat
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-low text-ink-secondary hover:bg-primary-tint hover:text-on-primary-tint"
                }`}
              >
                {cat === "all" ? `الكل (${allItems.length})` : cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <CardsSkeletonGrid count={6} columns={3} />
        ) : filtered.length === 0 ? (
          <EmptyStateVisual
            icon="local_offer"
            title="لا توجد عروض مطابقة حالياً"
            description="جرّب تغيير كلمة البحث أو اختيار تصنيف آخر لاستعراض باقي الجهات المتعاقدة."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-white p-5 shadow-[0_2px_12px_-6px_rgba(var(--theme-primary-dark-rgb),0.06)] transition-colors hover:border-primary/50 sm:p-6"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-headline text-[17px] font-bold leading-snug text-on-surface">
                      {item.providerName}
                    </h2>
                    <span className="tabular-nums shrink-0 rounded-full border border-success-border bg-success-tint px-3 py-0.5 text-xs font-bold text-success-ink">
                      {item.discountText}
                    </span>
                  </div>

                  <span className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-surface-container-low px-2.5 py-1 text-[11.5px] font-semibold text-on-primary-tint">
                    <span
                      className="material-symbols-outlined text-[15px] text-primary"
                      aria-hidden="true"
                    >
                      {item.isLegacyMedical ? "medical_services" : "local_offer"}
                    </span>
                    <span>{item.category}</span>
                  </span>

                  <p className="text-sm leading-relaxed text-ink-secondary">{item.offerTitle}</p>

                  {item.terms && (
                    <p className="rounded-xl bg-surface px-3.5 py-2.5 text-xs leading-relaxed text-ink-secondary">
                      <span className="font-headline font-bold text-on-surface">الشروط: </span>
                      {item.terms}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 border-t border-primary-tint pt-3 text-xs text-on-surface-variant">
                  {item.contact && (
                    <p className="flex items-start gap-1.5">
                      <span
                        className="material-symbols-outlined mt-0.5 shrink-0 text-[15px] text-primary"
                        aria-hidden="true"
                      >
                        {item.isLegacyMedical ? "location_on" : "call"}
                      </span>
                      <span>{item.contact}</span>
                    </p>
                  )}
                  {(item.validFrom || item.expiresAt) && (
                    <p className="flex items-center gap-1.5 text-on-surface-variant">
                      <span
                        className="material-symbols-outlined shrink-0 text-[15px] text-ink-muted"
                        aria-hidden="true"
                      >
                        calendar_today
                      </span>
                      <span className="inline-flex flex-wrap items-center gap-1">
                        {item.validFrom && (
                          <>
                            <span>من</span>
                            <span dir="ltr" className="tabular-nums font-mono text-[11.5px]">
                              {item.validFrom}
                            </span>
                          </>
                        )}
                        {item.expiresAt ? (
                          <>
                            <span>حتى</span>
                            <span dir="ltr" className="tabular-nums font-mono text-[11.5px]">
                              {item.expiresAt}
                            </span>
                          </>
                        ) : (
                          <span>سارٍ</span>
                        )}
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
