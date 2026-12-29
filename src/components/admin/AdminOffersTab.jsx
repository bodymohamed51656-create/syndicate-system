import AiReviewCard from "../ui/AiReviewCard";

export default function AdminOffersTab({
  offers,
  loading,
  today,
  categories,
  inputCls,
  offerForm,
  setOfferForm,
  editingOfferId,
  onCancelEdit,
  onSaveOffer,
  saving,
  reviewingOfferAi,
  offerAiReview,
  onReviewOfferWithAi,
  onDismissAiReview,
  onToggleOfferStatus,
  onEditOffer,
  confirmDelete,
  setConfirmDelete,
  onDeleteConfirmed,
}) {
  return (
    <div className="grid gap-gutter-lg lg:grid-cols-12">
      {/* Offer Form */}
      <section className="lg:col-span-5">
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-gutter-xs font-headline text-title-md text-on-surface">
              <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                add_circle
              </span>
              <span>{editingOfferId ? "تعديل عرض" : "إضافة عرض أو خصم جديد"}</span>
            </h2>
            {editingOfferId && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="inline-flex items-center gap-1 rounded-md border border-outline-variant px-2 py-1 font-label text-label-sm text-on-surface-variant hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                  close
                </span>
                <span>إلغاء</span>
              </button>
            )}
          </div>

          <form onSubmit={onSaveOffer} className="mt-gutter-md flex flex-col gap-gutter-sm">
            <div>
              <label className="mb-1 block font-label text-label-md text-on-surface">
                اسم مقدم الخدمة
              </label>
              <input
                type="text"
                required
                value={offerForm.providerName}
                onChange={(e) => setOfferForm((f) => ({ ...f, providerName: e.target.value }))}
                placeholder="مثال: معامل المختبر — فرع دمنهور"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <div>
                <label className="mb-1 block font-label text-label-md text-on-surface">
                  التصنيف
                </label>
                <select
                  value={offerForm.category}
                  onChange={(e) => setOfferForm((f) => ({ ...f, category: e.target.value }))}
                  className={inputCls}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-label text-label-md text-on-surface">
                  نسبة / قيمة الخصم
                </label>
                <input
                  type="text"
                  required
                  value={offerForm.discountText}
                  onChange={(e) => setOfferForm((f) => ({ ...f, discountText: e.target.value }))}
                  placeholder="خصم 20%"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-label text-label-md text-on-surface">
                طبيعة العرض
              </label>
              <input
                type="text"
                required
                value={offerForm.offerTitle}
                onChange={(e) => setOfferForm((f) => ({ ...f, offerTitle: e.target.value }))}
                placeholder="خصم على جميع التحاليل والأشعة للمهندس وأسرته"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block font-label text-label-md text-on-surface">
                شروط الاستفادة
              </label>
              <textarea
                rows={2}
                value={offerForm.terms}
                onChange={(e) => setOfferForm((f) => ({ ...f, terms: e.target.value }))}
                placeholder="إبراز كارنيه النقابة الساري..."
                className={`${inputCls} resize-none`}
              />
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <div>
                <label className="mb-1 block font-label text-label-md text-on-surface">
                  سارٍ من
                </label>
                <input
                  type="date"
                  value={offerForm.validFrom}
                  onChange={(e) => setOfferForm((f) => ({ ...f, validFrom: e.target.value }))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className="mb-1 block font-label text-label-md text-on-surface">
                  سارٍ حتى
                </label>
                <input
                  type="date"
                  value={offerForm.expiresAt}
                  onChange={(e) => setOfferForm((f) => ({ ...f, expiresAt: e.target.value }))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-label text-label-md text-on-surface">
                وسيلة التواصل / العنوان
              </label>
              <input
                type="text"
                value={offerForm.contact}
                onChange={(e) => setOfferForm((f) => ({ ...f, contact: e.target.value }))}
                placeholder="دمنهور — شارع الجمهورية — 045..."
                className={inputCls}
              />
            </div>

            <button
              type="button"
              disabled={reviewingOfferAi}
              onClick={onReviewOfferWithAi}
              className="inline-flex min-h-10 w-full items-center justify-center gap-gutter-xs rounded-md border border-primary/30 bg-primary-tint px-gutter-md font-label text-label-md text-on-primary-tint transition-colors hover:bg-primary/15 disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  reviewingOfferAi ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              >
                {reviewingOfferAi ? "progress_activity" : "auto_awesome"}
              </span>
              <span>{reviewingOfferAi ? "جارٍ الفحص الذكي..." : "فحص ذكي وكشف التكرار"}</span>
            </button>

            <AiReviewCard review={offerAiReview} onDismiss={onDismissAiReview} />

            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
            >
              {saving && (
                <span className="material-symbols-outlined animate-spin text-title-md" aria-hidden="true">
                  progress_activity
                </span>
              )}
              <span>{editingOfferId ? "حفظ تعديل العرض" : "إضافة وتفعيل العرض"}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Offers List */}
      <section className="flex flex-col gap-gutter-sm lg:col-span-7">
        {loading ? (
          <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-16 shadow-sm">
            <span
              className="material-symbols-outlined animate-spin text-headline-md text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
          </div>
        ) : offers.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
            لا توجد عروض مضافة في جدول العروض الجديد بعد (البيانات الطبية التأسيسية تظهر للمهندسين
            تلقائياً).
          </div>
        ) : (
          offers.map((item) => {
            const isExpired = Boolean(item.expiresAt && item.expiresAt < today);
            const isActive = item.status === "active";
            return (
              <article
                key={item.id}
                className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                        {item.category}
                      </span>
                      <span className="rounded-full border border-secondary/30 bg-secondary-container/75 px-2.5 py-0.5 font-label text-label-sm text-on-secondary-container">
                        {item.discountText}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                          isActive
                            ? "border-primary/25 bg-primary-tint text-on-primary-tint"
                            : "border-outline-variant bg-surface-container text-on-surface-variant"
                        }`}
                      >
                        {isActive ? "سارٍ" : "موقوف"}
                      </span>
                      {isExpired && (
                        <span className="rounded-full border border-error/35 bg-error-container px-2.5 py-0.5 font-label text-label-sm text-on-error-container">
                          انتهى التاريخ
                        </span>
                      )}
                    </div>
                    <h3 className="mt-gutter-sm font-headline text-title-md text-on-surface">
                      {item.providerName}
                    </h3>
                    <p className="mt-0.5 font-body text-body-md text-on-surface-variant">
                      {item.offerTitle}
                    </p>
                  </div>
                </div>

                <div className="mt-gutter-sm flex flex-wrap items-center gap-gutter-xs border-t border-outline-variant/60 pt-gutter-sm">
                  <button
                    type="button"
                    onClick={() => onToggleOfferStatus(item.id, isActive ? "inactive" : "active")}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {isActive ? "pause" : "play_arrow"}
                    </span>
                    <span>{isActive ? "إيقاف" : "تفعيل"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditOffer(item)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container-low"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      edit
                    </span>
                    <span>تعديل</span>
                  </button>

                  {confirmDelete.kind === "offer" && confirmDelete.id === item.id ? (
                    <div className="mr-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onDeleteConfirmed("offer", item.id)}
                        className="inline-flex min-h-8 items-center rounded-md bg-error px-gutter-sm font-label text-label-md text-on-error"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete({ kind: "", id: null })}
                        className="inline-flex min-h-8 items-center rounded-md border border-outline-variant px-gutter-sm font-label text-label-md text-on-surface-variant"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDelete({ kind: "offer", id: item.id })}
                      className="mr-auto inline-flex min-h-8 items-center gap-1 rounded-md border border-error/35 bg-error-container px-gutter-sm font-label text-label-md text-on-error-container transition-opacity hover:opacity-90"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        delete
                      </span>
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })
        )}
      </section>
    </div>
  );
}
