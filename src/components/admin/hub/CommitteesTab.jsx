export default function CommitteesTab({
  committees,
  committeeForm,
  setCommitteeForm,
  editingCommitteeId,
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
          {editingCommitteeId ? "تعديل اللجنة" : "إضافة لجنة جديدة"}
        </h2>
        <input
          type="text"
          required
          placeholder="اسم اللجنة"
          value={committeeForm.name}
          onChange={(e) => setCommitteeForm((f) => ({ ...f, name: e.target.value }))}
          className={inputCls}
        />
        <textarea
          rows={2}
          required
          placeholder="وصف مختصر لاختصاص اللجنة"
          value={committeeForm.description}
          onChange={(e) => setCommitteeForm((f) => ({ ...f, description: e.target.value }))}
          className={inputCls}
        />
        <textarea
          rows={3}
          placeholder="المهام والمسؤوليات (سطر لكل مهمة)"
          value={committeeForm.responsibilities}
          onChange={(e) => setCommitteeForm((f) => ({ ...f, responsibilities: e.target.value }))}
          className={inputCls}
        />
        <div className="grid grid-cols-2 gap-gutter-sm">
          <input
            type="text"
            placeholder="مسمى المقرر/الرئيس"
            value={committeeForm.chairTitle}
            onChange={(e) => setCommitteeForm((f) => ({ ...f, chairTitle: e.target.value }))}
            className={inputCls}
          />
          <input
            type="text"
            placeholder="أيقونة Material (مثل groups)"
            dir="ltr"
            value={committeeForm.icon}
            onChange={(e) => setCommitteeForm((f) => ({ ...f, icon: e.target.value }))}
            className={inputCls}
          />
        </div>
        <input
          type="text"
          placeholder="مواعيد الاجتماعات"
          value={committeeForm.meetingSchedule}
          onChange={(e) => setCommitteeForm((f) => ({ ...f, meetingSchedule: e.target.value }))}
          className={inputCls}
        />
        <input
          type="email"
          dir="ltr"
          placeholder="email@behira-syndicate.example"
          value={committeeForm.contactEmail}
          onChange={(e) => setCommitteeForm((f) => ({ ...f, contactEmail: e.target.value }))}
          className={inputCls}
        />
        <div className="flex gap-gutter-xs">
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary disabled:opacity-60"
          >
            حفظ اللجنة
          </button>
          {editingCommitteeId && (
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
        {committees.map((c) => (
          <article
            key={c.id}
            className="flex flex-col gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-title text-title-md">{c.name}</h3>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => onEdit(c)}
                  className="rounded border border-outline-variant px-2 py-1 font-label text-label-sm hover:bg-surface-container-low"
                >
                  تعديل
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(c)}
                  className="rounded border border-error/30 bg-error-container px-2 py-1 font-label text-label-sm text-on-error-container"
                >
                  حذف
                </button>
              </div>
            </div>
            <p className="text-on-surface-variant">{c.description}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
