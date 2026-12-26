import { useEffect, useMemo, useState } from "react";
import { Calendar, MapPin, Phone, Search, Stethoscope, Tag } from "lucide-react";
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
      <div className="flex flex-col gap-5 font-['IBM_Plex_Sans_Arabic',sans-serif] text-[#1A1B23]">
        <div className="flex flex-col gap-3 rounded-2xl border border-[#DCDDF0] bg-white p-3.5 shadow-[0_2px_10px_-6px_rgba(0,38,130,0.06)]">
          <div className="relative">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5A5D70]"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث باسم المستشفى، المعمل، الشركة، أو المدينة..."
              className="w-full rounded-xl border border-[#DCDDF0] bg-[#FAF8FF] py-2.5 pl-3.5 pr-10 text-sm text-[#1A1B23] outline-none transition-colors focus:border-[#0037B0] focus:bg-white focus:ring-2 focus:ring-[#EFEFFF]"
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
                    ? "bg-[#0037B0] text-white shadow-sm"
                    : "bg-[#F3F2FE] text-[#3B3E4D] hover:bg-[#E4E7FF] hover:text-[#002682]"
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
            icon={Tag}
            title="لا توجد عروض مطابقة حالياً"
            description="جرّب تغيير كلمة البحث أو اختيار تصنيف آخر لاستعراض باقي الجهات المتعاقدة."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex h-full flex-col justify-between gap-4 rounded-2xl border border-[#DCDDF0] bg-white p-5 shadow-[0_2px_12px_-6px_rgba(0,38,130,0.06)] transition-colors hover:border-[#0037B0]/50 sm:p-6"
              >
                <div className="flex flex-col gap-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <h2 className="font-['Cairo',sans-serif] text-[17px] font-bold leading-snug text-[#1A1B23]">
                      {item.providerName}
                    </h2>
                    <span className="tabular-nums shrink-0 rounded-full border border-[#B4E8D0] bg-[#EAFBF3] px-3 py-0.5 text-xs font-bold text-[#005238]">
                      {item.discountText}
                    </span>
                  </div>

                  <span className="inline-flex w-fit items-center gap-1.5 rounded-lg bg-[#F3F2FE] px-2.5 py-1 text-[11.5px] font-semibold text-[#002682]">
                    {item.isLegacyMedical ? (
                      <Stethoscope className="h-3.5 w-3.5 text-[#0037B0]" aria-hidden="true" />
                    ) : (
                      <Tag className="h-3.5 w-3.5 text-[#0037B0]" aria-hidden="true" />
                    )}
                    <span>{item.category}</span>
                  </span>

                  <p className="text-sm leading-relaxed text-[#3B3E4D]">{item.offerTitle}</p>

                  {item.terms && (
                    <p className="rounded-xl bg-[#FAF8FF] px-3.5 py-2.5 text-xs leading-relaxed text-[#3B3E4D]">
                      <span className="font-['Cairo',sans-serif] font-bold text-[#1A1B23]">
                        الشروط:{" "}
                      </span>
                      {item.terms}
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-1.5 border-t border-[#EFEFFF] pt-3 text-xs text-[#434655]">
                  {item.contact && (
                    <p className="flex items-start gap-1.5">
                      {item.isLegacyMedical ? (
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0037B0]" aria-hidden="true" />
                      ) : (
                        <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0037B0]" aria-hidden="true" />
                      )}
                      <span>{item.contact}</span>
                    </p>
                  )}
                  {(item.validFrom || item.expiresAt) && (
                    <p className="flex items-center gap-1.5 text-[#434655]">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-[#5A5D70]" aria-hidden="true" />
                      <span className="inline-flex flex-wrap items-center gap-1">
                        {item.validFrom && (
                          <>
                            <span>من</span>
                            <span dir="ltr" className="tabular-nums font-['JetBrains_Mono',monospace] text-[11.5px]">
                              {item.validFrom}
                            </span>
                          </>
                        )}
                        {item.expiresAt ? (
                          <>
                            <span>حتى</span>
                            <span dir="ltr" className="tabular-nums font-['JetBrains_Mono',monospace] text-[11.5px]">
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
