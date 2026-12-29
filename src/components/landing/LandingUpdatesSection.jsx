import { Link } from "react-router-dom";
import { LANDING_TABS } from "../../data/landingContent";

export default function LandingUpdatesSection({
  dashboardPath,
  activeTab,
  onSelectTab,
  onTabKeyDown,
  displayNews,
  displayOffers,
  displayJobs,
}) {
  return (
    <section
      id="member-updates"
      className="scroll-mt-20 border-b border-border-subtle bg-surface py-16 lg:py-20"
    >
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-2">
            <h2 className="font-headline text-2xl font-extrabold text-on-surface lg:text-[32px]">
              أحدث المستجدات والفرص للأعضاء
            </h2>
            <p className="text-base leading-[1.8] text-ink-secondary">
              محتوى حيّ ومحدّث يظهر لك بعد تسجيل الدخول لمتابعة أخبار النقابة وعروضها وفرصها.
            </p>
          </div>
          <Link
            to={dashboardPath}
            className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary-container"
          >
            <span>عرض كل الأقسام في لوحة التحكم</span>
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_back
            </span>
          </Link>
        </div>

        <div className="flex flex-col gap-6">
          <div
            role="tablist"
            aria-label="مستجدات النقابة"
            className="inline-flex w-fit flex-wrap items-center gap-1 rounded-xl border border-border-subtle bg-surface-container p-1"
          >
            {LANDING_TABS.map((tab, idx) => {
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
                  onClick={() => onSelectTab(tab.key)}
                  onKeyDown={(e) => onTabKeyDown(e, idx)}
                  className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                    selected
                      ? "bg-white text-primary shadow-sm"
                      : "text-ink-secondary hover:text-on-surface"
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
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-white p-6 transition-colors hover:border-primary"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                        <span className="text-secondary">{item.committee}</span>
                        <span dir="ltr" className="tabular-nums font-mono text-ink-secondary">
                          {item.date}
                        </span>
                      </div>
                      <h3 className="font-headline text-lg font-bold text-on-surface">
                        {item.title}
                      </h3>
                      <p className="text-sm leading-[1.8] text-ink-secondary">{item.summary}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-primary">
                      <span>اقرأ التفاصيل</span>
                      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                        arrow_back
                      </span>
                    </span>
                  </Link>
                ))
              ) : (
                <p className="text-sm text-ink-secondary">لا توجد أخبار منشورة حالياً.</p>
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
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-white p-6"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-headline text-lg font-bold text-on-surface">
                          {item.title}
                        </h3>
                        <span className="shrink-0 rounded-full bg-secondary-container px-2.5 py-1 text-xs font-semibold text-on-secondary-container">
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-sm leading-[1.8] text-ink-secondary">{item.summary}</p>
                      <span className="text-xs font-semibold text-ink-secondary">
                        ساري حتى: <span dir="ltr">{item.validUntil}</span>
                      </span>
                    </div>
                    <div className="flex justify-end border-t border-primary-tint pt-3">
                      <Link
                        to={item.to}
                        className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
                      >
                        استفد من العرض
                      </Link>
                    </div>
                  </article>
                ))
              ) : (
                <p className="text-sm text-ink-secondary">لا توجد عروض نشطة حالياً.</p>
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
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-border-subtle bg-white p-6"
                  >
                    <div className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-headline text-lg font-bold text-on-surface">
                          {item.title}
                        </h3>
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${item.badgeClass}`}
                        >
                          {item.badge}
                        </span>
                      </div>
                      <p className="text-sm leading-[1.8] text-ink-secondary">{item.summary}</p>
                      <span className="text-xs font-semibold text-ink-secondary">
                        آخر موعد: <span dir="ltr">{item.deadline}</span>
                      </span>
                    </div>
                    <div className="flex justify-end border-t border-primary-tint pt-3">
                      <Link
                        to={item.to}
                        className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
                      >
                        التفاصيل والتقديم
                      </Link>
                    </div>
                  </article>
                ))
              ) : (
                <p className="text-sm text-ink-secondary">لا توجد فرص متاحة حالياً.</p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
