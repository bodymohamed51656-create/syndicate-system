import { EDU_STAGES } from "../../../services/educationService";

export default function EducationTab({
  eduItems,
  eduForm,
  setEduForm,
  editingEduId,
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
          {editingEduId ? "تعديل مادة تعليمية" : "إضافة مسودة مادة تعليمية"}
        </h2>
        <input
          type="text"
          required
          placeholder="عنوان الدرس / المراجعة"
          value={eduForm.title}
          onChange={(e) => setEduForm((f) => ({ ...f, title: e.target.value }))}
          className={inputCls}
        />
        <select
          value={eduForm.stage}
          onChange={(e) => setEduForm((f) => ({ ...f, stage: e.target.value }))}
          className={inputCls}
        >
          {EDU_STAGES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-gutter-sm">
          <input
            type="text"
            required
            placeholder="الصف (مثال: الصف الثالث الإعدادي)"
            value={eduForm.grade}
            onChange={(e) => setEduForm((f) => ({ ...f, grade: e.target.value }))}
            className={inputCls}
          />
          <input
            type="text"
            required
            placeholder="المادة (مثال: العلوم)"
            value={eduForm.subject}
            onChange={(e) => setEduForm((f) => ({ ...f, subject: e.target.value }))}
            className={inputCls}
          />
        </div>
        <input
          type="text"
          placeholder="نوع المحتوى (مراجعة / ملخص / بنك أسئلة)"
          value={eduForm.resourceType}
          onChange={(e) => setEduForm((f) => ({ ...f, resourceType: e.target.value }))}
          className={inputCls}
        />
        <textarea
          rows={2}
          required
          placeholder="ملخص قصير"
          value={eduForm.summary}
          onChange={(e) => setEduForm((f) => ({ ...f, summary: e.target.value }))}
          className={inputCls}
        />
        <textarea
          rows={4}
          required
          placeholder="محتوى الدرس المرجعي (يعتمد عليه المساعد الذكي)"
          value={eduForm.lessonContent}
          onChange={(e) => setEduForm((f) => ({ ...f, lessonContent: e.target.value }))}
          className={inputCls}
        />
        <div className="flex gap-gutter-xs">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary disabled:opacity-60"
          >
            حفظ المسودة
          </button>
          {editingEduId && (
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
        {eduItems.map((item) => (
          <article
            key={item.id}
            className="flex flex-col gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h3 className="font-title text-title-md">{item.title}</h3>
                <p className="font-label text-label-sm text-on-surface-variant">
                  {item.stage} • {item.grade} • {item.subject} •{" "}
                  {item.status === "published" ? "منشور" : "مسودة"}
                </p>
              </div>
              <div className="flex gap-1">
                {item.status !== "published" && (
                  <button
                    type="button"
                    onClick={() => onPublish(item)}
                    className="rounded bg-secondary px-2 py-1 font-label text-label-sm text-on-secondary"
                  >
                    نشر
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
          </article>
        ))}
      </div>
    </div>
  );
}
