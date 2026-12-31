import { EXPERIENCE_BANDS, SALARY_LOCATIONS } from "../../../services/salaryGuideService";

export default function SalaryGuideTab({
  salaryEntries,
  salaryForm,
  setSalaryForm,
  editingSalaryId,
  busy,
  inputCls,
  onSave,
  onCancelEdit,
  onEdit,
  onDelete,
}) {
  return (
    <div className="grid gap-gutter-lg lg:grid-cols-12">
      <form
        onSubmit={onSave}
        className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm lg:col-span-5"
      >
        <h2 className="font-headline text-title-lg">
          {editingSalaryId ? "تعديل شريحة رواتب" : "إضافة شريحة رواتب"}
        </h2>
        <label className="flex flex-col gap-1 font-label text-label-md">
          <span>التخصص الهندسي *</span>
          <input
            type="text"
            required
            value={salaryForm.specialization}
            onChange={(e) => setSalaryForm((f) => ({ ...f, specialization: e.target.value }))}
            className={inputCls}
          />
        </label>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>سنوات الخبرة</span>
            <select
              value={salaryForm.experienceBand}
              onChange={(e) => setSalaryForm((f) => ({ ...f, experienceBand: e.target.value }))}
              className={inputCls}
            >
              {EXPERIENCE_BANDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>النطاق الجغرافي</span>
            <select
              value={salaryForm.location}
              onChange={(e) => setSalaryForm((f) => ({ ...f, location: e.target.value }))}
              className={inputCls}
            >
              {SALARY_LOCATIONS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>المتوسط *</span>
            <input
              type="number"
              required
              value={salaryForm.meanSalary}
              onChange={(e) => setSalaryForm((f) => ({ ...f, meanSalary: e.target.value }))}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>الوسيط *</span>
            <input
              type="number"
              required
              value={salaryForm.medianSalary}
              onChange={(e) => setSalaryForm((f) => ({ ...f, medianSalary: e.target.value }))}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>الحد الأدنى *</span>
            <input
              type="number"
              required
              value={salaryForm.minSalary}
              onChange={(e) => setSalaryForm((f) => ({ ...f, minSalary: e.target.value }))}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>الحد الأقصى *</span>
            <input
              type="number"
              required
              value={salaryForm.maxSalary}
              onChange={(e) => setSalaryForm((f) => ({ ...f, maxSalary: e.target.value }))}
              className={inputCls}
            />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>حجم العينة *</span>
            <input
              type="number"
              required
              value={salaryForm.sampleSize}
              onChange={(e) => setSalaryForm((f) => ({ ...f, sampleSize: e.target.value }))}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>تاريخ الجمع</span>
            <input
              type="month"
              value={salaryForm.collectedAt}
              onChange={(e) => setSalaryForm((f) => ({ ...f, collectedAt: e.target.value }))}
              className={inputCls}
            />
          </label>
        </div>
        <label className="flex flex-col gap-1 font-label text-label-md">
          <span>مصدر البيانات</span>
          <input
            type="text"
            value={salaryForm.dataSource}
            onChange={(e) => setSalaryForm((f) => ({ ...f, dataSource: e.target.value }))}
            className={inputCls}
          />
        </label>
        <label className="flex flex-col gap-1 font-label text-label-md">
          <span>منهجية الجمع والتحليل</span>
          <textarea
            rows={2}
            value={salaryForm.methodology}
            onChange={(e) => setSalaryForm((f) => ({ ...f, methodology: e.target.value }))}
            className={inputCls}
          />
        </label>
        <div className="flex gap-gutter-xs">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary disabled:opacity-60"
          >
            حفظ الشريحة
          </button>
          {editingSalaryId && (
            <button
              type="button"
              onClick={onCancelEdit}
              className="rounded-md border border-outline-variant px-gutter-md font-label text-label-md"
            >
              إلغاء
            </button>
          )}
        </div>
      </form>

      <div className="flex flex-col gap-gutter-sm lg:col-span-7">
        {salaryEntries.map((s) => (
          <article
            key={s.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
          >
            <div>
              <h3 className="font-title text-title-md">
                {s.specialization} — {s.experienceBand}
              </h3>
              <p className="tabular-nums font-label text-label-sm text-on-surface-variant">
                {s.location} • المتوسط: {s.meanSalary} | الوسيط: {s.medianSalary} | العينة:{" "}
                {s.sampleSize}
              </p>
            </div>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => onEdit(s)}
                className="rounded border border-outline-variant px-2 py-1 font-label text-label-sm"
              >
                تعديل
              </button>
              <button
                type="button"
                onClick={() => onDelete(s)}
                className="rounded border border-error/30 bg-error-container px-2 py-1 font-label text-label-sm text-on-error-container"
              >
                حذف
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
