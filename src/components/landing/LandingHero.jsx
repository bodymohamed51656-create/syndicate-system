import { Link } from "react-router-dom";
import heroImg from "../../assets/hero-engineering.jpg";
import { HERO_HIGHLIGHTS } from "../../data/landingContent";

export default function LandingHero({
  user,
  role,
  dashboardPath,
  searchQuery,
  onSearchQueryChange,
  onSearchSubmit,
  searchResult,
  onClearSearchResult,
}) {
  return (
    <section className="border-b border-border-subtle bg-surface py-10 sm:py-16 lg:py-24">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 sm:gap-10 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        {/* Right Column (RTL) */}
        <div className="flex flex-col gap-5 sm:gap-6 lg:col-span-7">
          <div className="flex flex-col gap-3 sm:gap-4">
            <h1 className="font-headline text-[26px] font-extrabold leading-[1.35] text-on-surface sm:text-[38px] lg:text-[44px] lg:leading-[1.28]">
              البوابة الرقمية لنقابة المهندسين بالبحيرة
            </h1>
            <p className="max-w-[60ch] text-[15px] leading-[1.85] text-ink-secondary sm:text-[17px] sm:leading-[1.9]">
              منظومة رقمية موحدة لخدمة مهندسي محافظة البحيرة وأسرهم؛ تجمع المعاملات النقابية
              الإلكترونية، والتواصل المجتمعي والمزايا المهنية، والمكتبة الهندسية والمنصة التعليمية في
              تجربة واحدة آمنة ومريحة.
            </p>
          </div>

          {/* Primary Actions */}
          {!user ? (
            <div className="flex flex-col gap-3.5 pt-1 sm:gap-4">
              <div className="grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3">
                <Link
                  to="/login"
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-[15px] font-semibold text-on-primary shadow-sm transition-colors hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-auto"
                >
                  <span>تسجيل الدخول للبوابة</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_back
                  </span>
                </Link>
                <Link
                  to="/login?mode=register"
                  className="inline-flex min-h-[48px] w-full items-center justify-center rounded-xl border border-outline-variant bg-white px-6 py-3 text-[15px] font-semibold text-primary transition-colors hover:bg-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:w-auto"
                >
                  إنشاء حساب مهندس
                </Link>
                <Link
                  to="/verify"
                  className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface-container-low px-5 py-3 text-sm font-semibold text-on-secondary-container transition-colors hover:bg-primary-tint sm:min-h-[48px] sm:w-auto"
                >
                  <span
                    className="material-symbols-outlined text-[18px] text-secondary"
                    aria-hidden="true"
                  >
                    qr_code_2
                  </span>
                  <span>التحقق من شهادة QR</span>
                </Link>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-border-subtle bg-white px-4 py-3 text-sm leading-[1.75] text-ink-secondary">
                <span
                  className="material-symbols-outlined mt-0.5 shrink-0 text-[18px] text-secondary"
                  aria-hidden="true"
                >
                  lock
                </span>
                <span>
                  حفاظاً على خصوصية الأعضاء والمنظومة، لا تظهر تفاصيل الأخبار أو العروض أو الوظائف أو
                  المكتبة إلا بعد تسجيل الدخول بحسابك.
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  to={dashboardPath}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3 text-[15px] font-semibold text-on-primary transition-colors hover:bg-primary-container"
                >
                  <span>الانتقال إلى لوحة التحكم</span>
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    arrow_back
                  </span>
                </Link>
                {role !== "admin" && (
                  <Link
                    to="/engineer/new"
                    className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-outline-variant bg-white px-5 py-3 text-[15px] font-semibold text-primary transition-colors hover:bg-primary-tint"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      note_add
                    </span>
                    <span>تقديم طلب جديد</span>
                  </Link>
                )}
              </div>

              {/* Authenticated Quick Search */}
              <form
                role="search"
                onSubmit={onSearchSubmit}
                className="flex flex-col items-stretch gap-2 rounded-xl border border-outline-variant bg-white p-2 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-tint sm:flex-row sm:items-center"
              >
                <div className="flex flex-1 items-center gap-2.5 px-2.5">
                  <span
                    className="material-symbols-outlined shrink-0 text-[20px] text-ink-secondary"
                    aria-hidden="true"
                  >
                    search
                  </span>
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => onSearchQueryChange(e.target.value)}
                    aria-label="ابحث في بيانات البوابة"
                    placeholder="ابحث داخل الأخبار، العروض، الوظائف، المكتبة، أو الخدمات..."
                    className="w-full border-0 bg-transparent p-0 text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
                >
                  بحث
                </button>
              </form>

              {searchResult && (
                <div className="flex items-start justify-between gap-4 rounded-xl border border-border-subtle bg-surface-container-low p-4">
                  <div className="flex min-w-0 flex-1 items-start gap-2.5">
                    <span
                      className="material-symbols-outlined mt-0.5 shrink-0 text-[20px] text-secondary"
                      aria-hidden="true"
                    >
                      auto_awesome
                    </span>
                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                      <span className="text-sm font-semibold text-on-surface">
                        نتائج البحث عن «{searchResult.query}»
                      </span>
                      {searchResult.matches.length > 0 ? (
                        <ul className="space-y-2">
                          {searchResult.matches.map((m, i) => (
                            <li key={`${m.title}-${i}`} className="text-sm text-ink-secondary">
                              <span className="ml-2 rounded border border-border-subtle bg-white px-2 py-0.5 text-xs font-semibold text-primary">
                                {m.type}
                              </span>
                              <Link
                                to={m.to}
                                className="font-semibold text-on-surface underline decoration-outline-variant underline-offset-4 hover:text-primary"
                              >
                                {m.title}
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-ink-secondary">
                          لم نجد تطابقاً مباشراً — جرّب كلمة بحث أخرى أو تصفح الأقسام من لوحة
                          التحكم.
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onClearSearchResult}
                    aria-label="إغلاق النتائج"
                    className="shrink-0 rounded-lg p-1 text-ink-secondary hover:bg-white"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      close
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Left Column (RTL): Clean Visual Frame + Highlights */}
        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className="overflow-hidden rounded-2xl border border-border-subtle bg-on-primary-tint shadow-[0_14px_36px_-18px_rgba(0,38,130,0.22)]">
            <img
              src={heroImg}
              alt="منظومة هندسية رقمية تجمع التصميم المعماري والبنية التحتية مع التوثيق والتحول الرقمي لنقابة المهندسين بالبحيرة"
              className="aspect-[16/9] w-full object-cover object-center"
            />
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 sm:gap-3">
            {HERO_HIGHLIGHTS.map(({ title, subtitle, icon }) => (
              <div
                key={title}
                className="flex flex-row items-center gap-3 rounded-xl border border-border-subtle bg-white p-3.5 sm:flex-col sm:items-start sm:gap-1.5 sm:p-4"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-tint text-on-primary-tint sm:h-9 sm:w-9">
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {icon}
                  </span>
                </div>
                <div className="flex min-w-0 flex-col">
                  <span className="font-headline text-sm font-bold text-on-surface">{title}</span>
                  <span className="text-xs leading-relaxed text-ink-secondary">{subtitle}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
