import ModalDialog from "../ui/ModalDialog";

export default function AdminBackupRestoreSection({
  canBackup,
  canSeed,
  backupState,
  excelLoading,
  seedState,
  onBackup,
  onExportExcel,
  onSelectRestoreFile,
  onSeed,
  restorePreview,
  restoreMode,
  restoreConfirmText,
  restoring,
  onCloseRestore,
  onChangeRestoreMode,
  onChangeRestoreConfirmText,
  onConfirmRestore,
}) {
  return (
    <>
      {(canBackup || canSeed) && (
        <section className="no-print grid grid-cols-1 gap-gutter-md md:grid-cols-2">
          {canBackup && (
            <div className="flex flex-col justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-md text-on-surface">
                  النسخ الاحتياطي وتقارير Excel
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  نزّل ملف Excel منسّق للمتابعة والطباعة، أو احتفظ بنسخة احتياطية JSON للاستعادة
                  الكاملة (جدول الصلاحيات مستثنى للحماية).
                </p>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={onExportExcel}
                    disabled={backupState.loading || excelLoading}
                    className="inline-flex min-h-10 w-fit items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-md py-gutter-sm font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
                  >
                    <span
                      className={`material-symbols-outlined text-title-md ${
                        excelLoading ? "animate-spin" : ""
                      }`}
                      aria-hidden="true"
                    >
                      {excelLoading ? "progress_activity" : "table_view"}
                    </span>
                    <span>تصدير Excel (.xlsx)</span>
                  </button>

                  <button
                    type="button"
                    onClick={onBackup}
                    disabled={backupState.loading || excelLoading}
                    className="inline-flex min-h-10 w-fit items-center justify-center gap-gutter-xs rounded-md bg-inverse-surface px-gutter-md py-gutter-sm font-label text-label-lg text-inverse-on-surface transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    <span
                      className={`material-symbols-outlined text-title-md ${
                        backupState.loading ? "animate-spin" : ""
                      }`}
                      aria-hidden="true"
                    >
                      {backupState.loading ? "progress_activity" : "download"}
                    </span>
                    <span>تصدير نسخة احتياطية (JSON)</span>
                  </button>

                  <label className="inline-flex min-h-10 w-fit cursor-pointer items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint">
                    <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                      upload
                    </span>
                    <span>استعادة من ملف JSON</span>
                    <input
                      type="file"
                      accept="application/json,.json"
                      onChange={onSelectRestoreFile}
                      disabled={backupState.loading || excelLoading}
                      className="sr-only"
                    />
                  </label>
                </div>
                {backupState.message && (
                  <p
                    className={`flex items-center gap-gutter-xs rounded-sm px-gutter-sm py-gutter-xs font-label text-label-md ${
                      backupState.error
                        ? "bg-error-container text-on-error-container"
                        : "bg-secondary-container text-on-secondary-container"
                    }`}
                  >
                    <span
                      className="material-symbols-outlined shrink-0 text-title-md"
                      aria-hidden="true"
                    >
                      {backupState.error ? "error" : "check_circle"}
                    </span>
                    <span>{backupState.message}</span>
                  </p>
                )}
              </div>
            </div>
          )}

          {canSeed && (
            <div className="flex flex-col justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-title text-title-md text-on-surface">
                  أداة الأدمن: تهيئة البيانات التجريبية
                </h2>
                <p className="font-body text-body-md text-on-surface-variant">
                  تضيف الخدمات والبيانات التجريبية بدون مسح حسابات المهندسين المسجلين.
                </p>
              </div>
              <div className="flex flex-col gap-gutter-sm">
                <button
                  type="button"
                  onClick={onSeed}
                  disabled={seedState.loading}
                  className="inline-flex min-h-10 w-fit items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint disabled:opacity-60"
                >
                  <span
                    className={`material-symbols-outlined text-title-md text-primary ${
                      seedState.loading ? "animate-spin" : ""
                    }`}
                    aria-hidden="true"
                  >
                    {seedState.loading ? "progress_activity" : "database"}
                  </span>
                  <span>تهيئة البيانات التجريبية</span>
                </button>
                {seedState.message && (
                  <p
                    className={`flex items-center gap-gutter-xs rounded-sm px-gutter-sm py-gutter-xs font-label text-label-md ${
                      seedState.error
                        ? "bg-error-container text-on-error-container"
                        : "bg-secondary-container text-on-secondary-container"
                    }`}
                  >
                    <span
                      className="material-symbols-outlined shrink-0 text-title-md"
                      aria-hidden="true"
                    >
                      {seedState.error ? "error" : "check_circle"}
                    </span>
                    <span>{seedState.message}</span>
                  </p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Backup Restore Confirmation Modal */}
      <ModalDialog
        open={Boolean(restorePreview)}
        onClose={() => !restoring && onCloseRestore()}
        title="معاينة وتأكيد استعادة النسخة الاحتياطية"
        subtitle={
          restorePreview
            ? `${restorePreview.project} • ${String(restorePreview.exportedAt || "").slice(0, 16)}`
            : ""
        }
        size="lg"
      >
        {restorePreview && (
          <div className="flex flex-col gap-gutter-md font-body text-body-md text-on-surface">
            <div className="rounded-lg border border-tertiary/30 bg-tertiary-container p-gutter-md font-label text-label-md text-on-tertiary-container">
              سيتم استعادة <strong className="tabular-nums">{restorePreview.totalRecords}</strong>{" "}
              سجل عبر{" "}
              <strong className="tabular-nums">{Object.keys(restorePreview.counts).length}</strong>{" "}
              جدول. يتم تجاهل جدول صلاحيات المديرين (<code>admins</code>) تلقائياً لمنع تغيير
              الصلاحيات.
            </div>

            {restorePreview.skippedCollections?.length > 0 && (
              <p className="rounded-md border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-xs font-label text-label-sm text-on-surface-variant">
                جداول تم تجاهلها: {restorePreview.skippedCollections.join("، ")}
              </p>
            )}

            <div className="max-h-52 overflow-y-auto rounded-lg border border-outline-variant">
              <table className="w-full border-collapse text-right font-label text-label-md">
                <thead className="bg-surface-container-low text-on-surface-variant">
                  <tr>
                    <th className="px-gutter-md py-gutter-xs font-semibold">الجدول</th>
                    <th className="px-gutter-md py-gutter-xs font-semibold">عدد السجلات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {Object.entries(restorePreview.counts).map(([key, count]) => (
                    <tr key={key}>
                      <td dir="ltr" className="px-gutter-md py-gutter-xs text-right font-mono">
                        {key}
                      </td>
                      <td className="tabular-nums px-gutter-md py-gutter-xs font-bold text-primary">
                        {count}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="grid gap-gutter-sm sm:grid-cols-2">
              <label
                className={`flex cursor-pointer items-start gap-gutter-sm rounded-lg border p-gutter-md transition-colors ${
                  restoreMode === "merge"
                    ? "border-primary bg-primary-tint/50"
                    : "border-outline-variant bg-surface-container-low/40"
                }`}
              >
                <input
                  type="radio"
                  name="restore-mode"
                  value="merge"
                  checked={restoreMode === "merge"}
                  onChange={() => onChangeRestoreMode("merge")}
                  className="mt-1 accent-primary"
                />
                <span>
                  <strong className="block font-title text-label-lg">دمج آمن (موصى به)</strong>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    يحدّث السجلات المطابقة ويضيف الجديدة دون حذف البيانات غير الموجودة في الملف.
                  </span>
                </span>
              </label>

              <label
                className={`flex cursor-pointer items-start gap-gutter-sm rounded-lg border p-gutter-md transition-colors ${
                  restoreMode === "replace"
                    ? "border-error bg-error-container/50"
                    : "border-outline-variant bg-surface-container-low/40"
                }`}
              >
                <input
                  type="radio"
                  name="restore-mode"
                  value="replace"
                  checked={restoreMode === "replace"}
                  onChange={() => onChangeRestoreMode("replace")}
                  className="mt-1 accent-error"
                />
                <span>
                  <strong className="block font-title text-label-lg">استبدال كامل للجداول</strong>
                  <span className="font-label text-label-sm text-on-surface-variant">
                    يستبدل محتوى كل جدول موجود في الملف بالكامل (قد يحذف السجلات الأحدث).
                  </span>
                </span>
              </label>
            </div>

            <div>
              <label
                htmlFor="restore-confirm-input"
                className="mb-1 block font-label text-label-lg text-on-surface"
              >
                للتأكيد، اكتب كلمة <strong>استعادة</strong> في الخانة التالية:
              </label>
              <input
                id="restore-confirm-input"
                type="text"
                value={restoreConfirmText}
                onChange={(e) => onChangeRestoreConfirmText(e.target.value)}
                placeholder="استعادة"
                className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md outline-none focus:border-primary"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-gutter-sm">
              <button
                type="button"
                disabled={restoring}
                onClick={onCloseRestore}
                className="inline-flex min-h-10 items-center rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface hover:bg-surface-container-low"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={restoring || restoreConfirmText.trim() !== "استعادة"}
                onClick={onConfirmRestore}
                className={`inline-flex min-h-10 items-center gap-gutter-xs rounded-md px-gutter-md font-label text-label-lg text-on-primary transition-opacity disabled:opacity-50 ${
                  restoreMode === "replace" ? "bg-error" : "bg-primary hover:bg-primary-container"
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-md ${
                    restoring ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                >
                  {restoring ? "progress_activity" : "restore"}
                </span>
                <span>تأكيد الاستعادة الآن</span>
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </>
  );
}
