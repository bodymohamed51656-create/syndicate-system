import { isEngineerVerified, isSubscriptionCurrentlyActive } from "./memberHelpers";

export default function AdminMembersTab({
  today,
  memberQuery,
  setMemberQuery,
  subFilter,
  setSubFilter,
  verifyFilter,
  setVerifyFilter,
  filteredEngineers,
  onManageMember,
}) {
  return (
    <>
      {/* Members Filters */}
      <div className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <span
            className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-title-md text-outline"
            aria-hidden="true"
          >
            search
          </span>
          <input
            type="text"
            value={memberQuery}
            onChange={(e) => setMemberQuery(e.target.value)}
            placeholder="ابحث بالاسم، رقم القيد، البريد الإلكتروني، الشعبة أو الفرع..."
            className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
        </div>

        <div className="flex flex-wrap gap-gutter-xs">
          <select
            aria-label="تصفية بحالة الاشتراك"
            value={subFilter}
            onChange={(e) => setSubFilter(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md text-on-surface outline-none focus:border-primary"
          >
            <option value="all">جميع الاشتراكات</option>
            <option value="active">سارٍ</option>
            <option value="due">مستحق / منتهي</option>
          </select>
          <select
            aria-label="تصفية بحالة التوثيق"
            value={verifyFilter}
            onChange={(e) => setVerifyFilter(e.target.value)}
            className="rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md text-on-surface outline-none focus:border-primary"
          >
            <option value="all">جميع حالات التوثيق</option>
            <option value="verified">موثّق القيد</option>
            <option value="unverified">بانتظار التوثيق</option>
          </select>
        </div>
      </div>

      {filteredEngineers.length === 0 ? (
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
          لا يوجد مهندسون مطابقون للبحث الحالي.
        </div>
      ) : (
        <>
          {/* Mobile Member Cards */}
          <div className="flex flex-col gap-3 md:hidden">
            {filteredEngineers.map((eng) => {
              const isActive = isSubscriptionCurrentlyActive(eng, today);
              const isVerified = isEngineerVerified(eng, today);
              return (
                <article
                  key={eng.id}
                  className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-title text-sm font-bold text-on-surface">
                        {eng.fullName || "مهندس"}
                      </p>
                      <p
                        dir="ltr"
                        className="truncate text-right font-mono text-[11px] text-on-surface-variant"
                      >
                        {eng.email || "—"}
                      </p>
                    </div>
                    <span
                      dir="ltr"
                      className="tabular-nums shrink-0 rounded-lg bg-primary-tint px-2.5 py-1 font-mono text-xs font-bold text-primary"
                    >
                      {eng.syndicateId || "—"}
                    </span>
                  </div>

                  <p className="text-xs text-on-surface-variant">
                    {eng.division || "—"} • {eng.branch || "—"}
                  </p>

                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label text-[11px] ${
                        isVerified
                          ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                          : "border-tertiary/30 bg-tertiary-container text-on-tertiary-container"
                      }`}
                    >
                      <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                        {isVerified ? "verified" : "pending"}
                      </span>
                      {isVerified ? "موثّق" : "بانتظار التوثيق"}
                    </span>
                    <span
                      className={`inline-block rounded-full border px-2.5 py-0.5 font-label text-[11px] ${
                        isActive
                          ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                          : "border-outline-variant bg-surface-container text-on-surface-variant"
                      }`}
                    >
                      {isActive ? `سارٍ حتى ${eng.subscriptionExpiry || "—"}` : "مستحق التجديد"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onManageMember(eng)}
                    className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary-tint px-3 py-2 font-label text-xs font-bold text-on-primary-tint transition-colors hover:bg-primary hover:text-on-primary"
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                      manage_accounts
                    </span>
                    <span>إدارة العضوية والاشتراك</span>
                  </button>
                </article>
              );
            })}
          </div>

          {/* Desktop Members Table */}
          <div className="hidden overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-right font-body text-body-md">
                <thead className="border-b border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant">
                  <tr>
                    <th className="px-gutter-md py-gutter-sm font-semibold">المهندس</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">رقم القيد</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الشعبة / الفرع</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">توثيق القيد</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الاشتراك</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {filteredEngineers.map((eng) => {
                    const isActive = isSubscriptionCurrentlyActive(eng, today);
                    const isVerified = isEngineerVerified(eng, today);
                    return (
                      <tr key={eng.id} className="hover:bg-surface-container-low/40">
                        <td className="px-gutter-md py-gutter-sm">
                          <p className="font-title text-body-md text-on-surface">
                            {eng.fullName || "مهندس"}
                          </p>
                          <p
                            dir="ltr"
                            className="text-right font-mono text-[11px] text-on-surface-variant"
                          >
                            {eng.email || "—"}
                          </p>
                        </td>
                        <td className="tabular-nums px-gutter-md py-gutter-sm font-mono text-mono-md font-bold text-primary">
                          {eng.syndicateId || "—"}
                        </td>
                        <td className="px-gutter-md py-gutter-sm text-on-surface-variant">
                          <p>{eng.division || "—"}</p>
                          <p className="font-label text-label-sm">{eng.branch || "—"}</p>
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                              isVerified
                                ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                                : "border-tertiary/30 bg-tertiary-container text-on-tertiary-container"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                              {isVerified ? "verified" : "pending"}
                            </span>
                            {isVerified ? "موثّق" : "بانتظار التوثيق"}
                          </span>
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                              isActive
                                ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                                : "border-outline-variant bg-surface-container text-on-surface-variant"
                            }`}
                          >
                            {isActive ? "سارٍ" : "مستحق التجديد"}
                          </span>
                          <p className="tabular-nums mt-0.5 font-label text-label-sm text-on-surface-variant">
                            حتى: {eng.subscriptionExpiry || "—"}
                          </p>
                        </td>
                        <td className="px-gutter-md py-gutter-sm">
                          <button
                            type="button"
                            onClick={() => onManageMember(eng)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-md border border-primary/30 bg-primary-tint px-gutter-sm font-label text-label-md text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary"
                          >
                            <span
                              className="material-symbols-outlined text-title-md"
                              aria-hidden="true"
                            >
                              manage_accounts
                            </span>
                            <span>إدارة العضوية</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </>
  );
}
