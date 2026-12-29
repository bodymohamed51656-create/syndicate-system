import AiReviewCard from "../ui/AiReviewCard";

export default function AdminJobsTab({
  jobs,
  loading,
  inputCls,
  jobForm,
  setJobForm,
  editingJobId,
  onCancelEdit,
  onSaveJob,
  saving,
  reviewingJobAi,
  jobAiReview,
  onReviewJobWithAi,
  onDismissAiReview,
  onSetJobStatus,
  onEditJob,
  confirmDelete,
  setConfirmDelete,
  onDeleteConfirmed,
}) {
  return (
    <div className="grid gap-gutter-lg lg:grid-cols-12">
      {/* Job Form */}
      <section className="lg:col-span-5">
        <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-gutter-xs font-headline text-title-md text-on-surface">
              <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                add_circle
              </span>
              <span>{editingJobId ? "تعديل إعلان" : "إضافة وظيفة أو تدريب"}</span>
            </h2>
            {editingJobId && (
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

          <p className="mt-gutter-sm rounded-md border border-primary/25 bg-primary-tint px-gutter-sm py-gutter-xs font-label text-label-sm text-on-primary-tint">
            تُحفظ الإعلانات الجديدة كمسودة لمراجعتها واعتمادها قبل النشر وفق سياسة النقابة.
          </p>

          <form onSubmit={onSaveJob} className="mt-gutter-md flex flex-col gap-gutter-sm">
            <div>
              <label className="mb-1 block font-label text-label-md text-on-surface">
                عنوان الفرصة
              </label>
              <input
                type="text"
                required
                value={jobForm.title}
                onChange={(e) => setJobForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="مهندس موقع مدني / تدريب صيفي شبكات"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <div>
                <label className="mb-1 block font-label text-label-md text-on-surface">
                  النوع
                </label>
                <select
                  value={jobForm.type}
                  onChange={(e) => setJobForm((f) => ({ ...f, type: e.target.value }))}
                  className={inputCls}
                >
                  <option value="job">وظيفة</option>
                  <option value="training">تدريب</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-label text-label-md text-on-surface">
                  آخر موعد للتقديم
                </label>
                <input
                  type="date"
                  value={jobForm.deadline}
                  onChange={(e) => setJobForm((f) => ({ ...f, deadline: e.target.value }))}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <div>
                <label className="mb-1 block font-label text-label-md text-on-surface">
                  جهة العمل
                </label>
                <input
                  type="text"
                  required
                  value={jobForm.organization}
                  onChange={(e) => setJobForm((f) => ({ ...f, organization: e.target.value }))}
                  placeholder="شركة المقاولات..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block font-label text-label-md text-on-surface">
                  التخصص المطلوب
                </label>
                <input
                  type="text"
                  required
                  value={jobForm.specialization}
                  onChange={(e) => setJobForm((f) => ({ ...f, specialization: e.target.value }))}
                  placeholder="هندسة مدنية"
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-label text-label-md text-on-surface">
                المكان / نظام العمل
              </label>
              <input
                type="text"
                value={jobForm.location}
                onChange={(e) => setJobForm((f) => ({ ...f, location: e.target.value }))}
                placeholder="دمنهور / هجين / عن بُعد"
                className={inputCls}
              />
            </div>

            <div>
              <label className="mb-1 block font-label text-label-md text-on-surface">
                الشروط والمتطلبات
              </label>
              <textarea
                rows={3}
                value={jobForm.requirements}
                onChange={(e) => setJobForm((f) => ({ ...f, requirements: e.target.value }))}
                placeholder="سنوات الخبرة، البرامج المطلوبة، إلخ..."
                className={`${inputCls} resize-none`}
              />
            </div>

            <div>
              <label className="mb-1 block font-label text-label-md text-on-surface">
                طريقة التقديم (رابط أو بريد أو عنوان)
              </label>
              <input
                type="text"
                required
                value={jobForm.applyMethod}
                onChange={(e) => setJobForm((f) => ({ ...f, applyMethod: e.target.value }))}
                placeholder="hr@company.com أو https://..."
                className={inputCls}
              />
            </div>

            <button
              type="button"
              disabled={reviewingJobAi}
              onClick={onReviewJobWithAi}
              className="inline-flex min-h-10 w-full items-center justify-center gap-gutter-xs rounded-md border border-primary/30 bg-primary-tint px-gutter-md font-label text-label-md text-on-primary-tint transition-colors hover:bg-primary/15 disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  reviewingJobAi ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              >
                {reviewingJobAi ? "progress_activity" : "auto_awesome"}
              </span>
              <span>{reviewingJobAi ? "جارٍ الفحص الذكي..." : "فحص ذكي وكشف التكرار"}</span>
            </button>

            <AiReviewCard review={jobAiReview} onDismiss={onDismissAiReview} />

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
              <span>{editingJobId ? "حفظ التعديلات" : "حفظ كمسودة للمراجعة"}</span>
            </button>
          </form>
        </div>
      </section>

      {/* Jobs List */}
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
        ) : jobs.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
            لا توجد إعلانات وظائف أو تدريب بعد.
          </div>
        ) : (
          jobs.map((item) => {
            const st = item.status || "published";
            const isPublished = ["published", "active", "open"].includes(st);
            return (
              <article
                key={item.id}
                className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                    {item.type === "training" ? "تدريب" : "وظيفة"}
                  </span>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                      isPublished
                        ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                        : st === "archived"
                        ? "border-outline-variant bg-surface-container text-on-surface-variant"
                        : "border-tertiary/30 bg-tertiary-container text-on-tertiary-container"
                    }`}
                  >
                    {isPublished
                      ? "معتمد ومنشور"
                      : st === "archived"
                      ? "مؤرشف"
                      : "مسودة بانتظار الاعتماد"}
                  </span>
                </div>

                <h3 className="mt-gutter-sm font-headline text-title-md text-on-surface">
                  {item.title}
                </h3>
                <p className="mt-0.5 font-label text-label-md text-on-surface-variant">
                  {item.organization || item.company || "—"} —{" "}
                  {item.specialization || item.track || "—"}
                  {item.deadline ? ` — حتى ${item.deadline}` : ""}
                </p>

                <div className="mt-gutter-sm flex flex-wrap items-center gap-gutter-xs border-t border-outline-variant/60 pt-gutter-sm">
                  {!isPublished && (
                    <button
                      type="button"
                      onClick={() => onSetJobStatus(item.id, "published")}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md bg-secondary px-gutter-sm font-label text-label-md text-on-secondary transition-opacity hover:opacity-95"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        check_circle
                      </span>
                      <span>اعتماد ونشر</span>
                    </button>
                  )}
                  {isPublished && (
                    <button
                      type="button"
                      onClick={() => onSetJobStatus(item.id, "archived")}
                      className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        archive
                      </span>
                      <span>أرشفة</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onEditJob(item)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container-low"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      edit
                    </span>
                    <span>تعديل</span>
                  </button>

                  {confirmDelete.kind === "job" && confirmDelete.id === item.id ? (
                    <div className="mr-auto flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onDeleteConfirmed("job", item.id)}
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
                      onClick={() => setConfirmDelete({ kind: "job", id: item.id })}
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
