import { useEffect, useMemo, useState } from "react";
import { Calendar, Loader2, MapPin, Phone, Search, Stethoscope, Tag } from "lucide-react";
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
    offerTitle: raw.specialty || raw.services || raw.description || "خدمات طبية مخفضة للمهندسين وأسرهم",
    discountText: String(discountVal),
    terms: raw.terms || "بإبراز كارنيه النقابة الساري.",
    validFrom: "",
    expiresAt: raw.expiresAt || "",
    contact: [raw.city || raw.branch, raw.address, raw.phone || raw.contact].filter(Boolean).join(" — "),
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
      <div className="space-y-5">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث باسم المستشفى، المعمل، الشركة، أو المدينة..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2 pl-3 pr-10 text-sm font-semibold outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  selectedCategory === cat
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {cat === "all" ? `الكل (${allItems.length})` : cat}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
            <p className="mt-2 text-xs font-semibold">جاري تحميل دليل العروض...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <Tag className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-slate-800">لا توجد عروض مطابقة حالياً</p>
            <p className="mt-1 text-xs text-slate-500">
              جرّب تغيير كلمة البحث أو اختيار تصنيف آخر.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {item.isLegacyMedical ? (
                        <Stethoscope className="h-3 w-3 text-blue-700" aria-hidden="true" />
                      ) : (
                        <Tag className="h-3 w-3 text-blue-700" aria-hidden="true" />
                      )}
                      {item.category}
                    </span>
                    <span className="tabular-nums shrink-0 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700">
                      {item.discountText}
                    </span>
                  </div>

                  <h2 className="mt-3 text-sm font-extrabold text-slate-900">
                    {item.providerName}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.offerTitle}</p>

                  {item.terms && (
                    <p className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-[11px] leading-relaxed text-slate-700">
                      <span className="font-extrabold text-slate-900">الشروط: </span>
                      {item.terms}
                    </p>
                  )}
                </div>

                <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-[11px] font-semibold text-slate-600">
                  {item.contact && (
                    <p className="flex items-start gap-1.5">
                      {item.isLegacyMedical ? (
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      ) : (
                        <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      )}
                      <span>{item.contact}</span>
                    </p>
                  )}
                  {(item.validFrom || item.expiresAt) && (
                    <p className="tabular-nums flex items-center gap-1.5 text-slate-500">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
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