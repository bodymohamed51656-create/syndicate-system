import { LIBRARY_TYPES, LICENSE_META } from "../../../services/libraryService";

export default function LibraryTab({
  libraryItems,
  libraryForm,
  setLibraryForm,
  editingLibraryId,
  busy,
  inputCls,
  onSave,
  onCancelEdit,
  onPublish,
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
          {editingLibraryId ? "تعديل مرجع" : "إضافة مسودة مرجع هندسي"}
        </h2>
        <label className="flex flex-col gap-1 font-label text-label-md">
          <span>عنوان الكتاب / الكود / الدليل *</span>
          <input
            type="text"
            required
            value={libraryForm.title}
            onChange={(e) => setLibraryForm((f) => ({ ...f, title: e.target.value }))}
            className={inputCls}
          />
        </label>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>رقم الكود</span>
            <input
              type="text"
              dir="ltr"
              value={libraryForm.codeNumber}
              onChange={(e) => setLibraryForm((f) => ({ ...f, codeNumber: e.target.value }))}
              className={inputCls}
            />
          </label>
          <label className="flex flex-col gap-1 font-label text-label-md">
            <span>نوع المرجع</span>
            <select
              value={libraryForm.type}
              onChange={(e) => setLibraryForm((f) => ({ ...f, type: e.target.value }))}
              className={inputCls}
            >
              {LIBRARY_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex flex-col gap-1 font-label text-label-md">
          <span>الشعبة الهندسية</span>
          <input
            type="text"
            value={libraryForm.division}
            onChange={(e) => setLibraryForm((f) => ({ ...f, division: e.target.value }))}
            className={inputCls}
          />
        </label>
        <label className="flex flex-col gap-1 font-label text-label-md">
          <span>ملخص المرجع *</span>
          <textarea
            rows={2}
            required
            value={libraryForm.summary}
            onChange={(e) => setLibraryForm((f) => ({ ...f, summary: e.target.value }))}
            className={inputCls}
          />
        </label>
        <label className="flex flex-col gap-1 font-label text-label-md">
          <span>حالة الترخيص</span>
          <select
            value={libraryForm.licenseType}
            onChange={(e) => setLibraryForm((f) => ({ ...f, licenseType: e.target.value }))}
            className={inputCls}
          >
            {Object.entries(LICENSE_META).map(([key, meta]) => (
              <option key={key} value={key}>
                {meta.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 font-label text-label-md">
          <span>إقرار حقوق النشر والترخيص</span>
          <textarea
            rows={2}
            value={libraryForm.copyrightNotice}
            onChange={(e) => setLibraryForm((f) => ({ ...f, copyrightNotice: e.target.value }))}
            className={inputCls}
          />
        </label>
        <label className="flex flex-col gap-1 font-label text-label-md">
          <span>رابط التنزيل القانوني (إن وُجد)</span>
          <input
            type="url"
            dir="ltr"
            value={libraryForm.fileUrl}
            onChange={(e) => setLibraryForm((f) => ({ ...f, fileUrl: e.target.value }))}
            className={inputCls}
          />
        </label>
        <label className="flex cursor-pointer items-center gap-2 font-label text-label-md">
          <input
            type="checkbox"
            disabled={libraryForm.licenseType === "reference_only"}
            checked={libraryForm.downloadAllowed}
            onChange={(e) => setLibraryForm((f) => ({ ...f, downloadAllowed: e.target.checked }))}
            className="h-4 w-4 accent-primary"
          />
          <span>السماح بالتنزيل (يتطلب ترخيصاً قانونياً ورابطاً)</span>
        </label>
        <div className="flex gap-gutter-xs">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary disabled:opacity-60"
          >
            حفظ المسودة
          </button>
          {editingLibraryId && (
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
        {libraryItems.map((item) => (
          <article
            key={item.id}
            className="flex flex-col gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-title text-title-md">{item.title}</h3>
                <p className="font-label text-label-sm text-on-surface-variant">
                  {item.division} • {item.status === "published" ? "منشور" : "مسودة"}
                </p>
              </div>
              <div className="flex flex-wrap gap-1">
                {item.status !== "published" && (
                  <button
                    type="button"
                    onClick={() => onPublish(item)}
                    className="rounded bg-secondary px-2 py-1 font-label text-label-sm text-on-secondary"
                  >
                    اعتماد ونشر
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  className="rounded border border-outline-variant px-2 py-1 font-label text-label-sm"
                >
                  تعديل
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item)}
                  className="rounded border border-error/30 bg-error-container px-2 py-1 font-label text-label-sm text-on-error-container"
                >
                  حذف
                </button>
              </div>
            </div>
            <p className="text-on-surface-variant">{item.copyrightNotice}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
