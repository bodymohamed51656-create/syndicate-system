import { AI_REC_META } from "../../utils/serviceVisuals";

export default function AttachmentsStep({
  selectedService,
  requiredDocs,
  missingDocs,
  attachedCount,
  getDocAttachment,
  attemptedNext,
  processingDoc,
  checkingDocs,
  aiPrechecks,
  extraAttachments,
  contactPhone,
  deliveryMethod,
  notes,
  onRequiredDocFile,
  onRunAiPrecheck,
  onRemoveRequiredDoc,
  onExtraFileMeta,
  onRemoveExtraAttachment,
  onPreview,
  onContactPhoneChange,
  onDeliveryMethodChange,
  onNotesChange,
}) {
  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Selected Service Banner */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-md border border-outline-variant bg-primary-tint px-gutter-md py-gutter-sm">
        <div className="flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-on-primary-tint">الخدمة المختارة</span>
          <span className="font-title text-title-md text-on-surface">
            {selectedService.title}
          </span>
        </div>
        <span className="tabular-nums rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-lg text-primary">
          {Number(selectedService.fee || 0) > 0 ? `${selectedService.fee} جنيه` : "مجانية"}
        </span>
      </div>

      {/* Mandatory Per-Document Upload Slots */}
      {requiredDocs.length > 0 && (
        <div className="flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <h3 className="font-title text-title-md text-on-surface">
                المستندات المطلوبة (إلزامي إرفاق ملف لكل بند)
              </h3>
              <p className="font-body text-body-md text-on-surface-variant">
                لا يمكن الانتقال للمراجعة أو إرسال الطلب إلا بعد إرفاق جميع البنود أدناه.
              </p>
            </div>
            <span
              className={`tabular-nums rounded-full px-gutter-md py-gutter-xs font-label text-label-md ${
                missingDocs.length === 0
                  ? "bg-secondary-container text-on-secondary-container"
                  : "bg-tertiary-container text-on-tertiary-container"
              }`}
            >
              تم إرفاق {attachedCount} من {requiredDocs.length}
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {requiredDocs.map((docName) => {
              const fileMeta = getDocAttachment(docName);
              const isMissingError = attemptedNext && !fileMeta;
              const isProcessing = processingDoc === docName;
              const isChecking = Boolean(checkingDocs[docName]);
              const aiResult = aiPrechecks[docName];
              const isAiRejected = Boolean(
                aiResult &&
                  (aiResult.recommendation === "reject" || aiResult.nameMatch === "mismatch")
              );
              const aiMeta = aiResult
                ? AI_REC_META[aiResult.recommendation] || AI_REC_META.manual_review
                : null;

              return (
                <div
                  key={docName}
                  className={`flex flex-col gap-gutter-sm rounded-lg border p-gutter-md transition-colors duration-state-change ${
                    isAiRejected
                      ? "border-error bg-error-container/20 shadow-sm"
                      : fileMeta
                      ? "border-secondary/60 bg-surface-container-lowest shadow-sm"
                      : isMissingError
                      ? "border-error bg-error-container/30"
                      : "border-outline-variant bg-surface-container-low/60"
                  }`}
                >
                  <div className="flex flex-col gap-gutter-sm sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex min-w-0 items-start gap-gutter-sm">
                      {fileMeta?.previewUrl && !fileMeta.mimeType?.includes("pdf") ? (
                        <button
                          type="button"
                          onClick={() =>
                            onPreview({
                              title: docName,
                              name: fileMeta.name,
                              url: fileMeta.previewUrl,
                              mimeType: fileMeta.mimeType || "image/jpeg",
                            })
                          }
                          aria-label={`معاينة ${docName}`}
                          className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-outline-variant bg-surface-container-low transition hover:border-primary"
                        >
                          <img
                            src={fileMeta.previewUrl}
                            alt={docName}
                            className="h-full w-full object-cover"
                          />
                        </button>
                      ) : (
                        <span
                          className={`material-symbols-outlined mt-0.5 shrink-0 text-headline-md ${
                            fileMeta
                              ? "text-secondary"
                              : isMissingError
                              ? "text-error"
                              : "text-on-surface-variant"
                          }`}
                          aria-hidden="true"
                        >
                          {isProcessing
                            ? "progress_activity"
                            : fileMeta
                            ? "check_circle"
                            : "upload_file"}
                        </span>
                      )}

                      <div className="flex min-w-0 flex-col gap-gutter-xs">
                        <div className="flex flex-wrap items-center gap-gutter-xs">
                          <span className="font-title text-title-md text-on-surface">
                            {docName}
                          </span>
                          <span
                            className={`rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${
                              fileMeta
                                ? "bg-secondary-container text-on-secondary-container"
                                : "bg-error-container text-on-error-container"
                            }`}
                          >
                            {isProcessing ? "جارٍ الضغط..." : fileMeta ? "تم الإرفاق" : "مطلوب"}
                          </span>
                        </div>

                        {fileMeta ? (
                          <p className="truncate font-mono text-mono-md text-on-surface-variant">
                            {fileMeta.name}{" "}
                            <span className="tabular-nums">({fileMeta.sizeKb} KB)</span>
                            {fileMeta.storageType === "rtdb_compressed" && (
                              <span className="mr-2 rounded bg-surface-container px-1.5 py-0.5 font-label text-[10px] text-secondary">
                                مضغوطة للمعاينة
                              </span>
                            )}
                          </p>
                        ) : (
                          <p
                            className={`font-body text-body-md ${
                              isMissingError
                                ? "text-on-error-container"
                                : "text-on-surface-variant"
                            }`}
                          >
                            {isMissingError
                              ? "لم يتم إرفاق ملف لهذا المستند — اختر صورة أو PDF."
                              : "اختر صورة واضحة أو ملف PDF (تُضغط الصور تلقائياً قبل الحفظ)."}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:gap-gutter-xs">
                      {fileMeta?.previewUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            onPreview({
                              title: docName,
                              name: fileMeta.name,
                              url: fileMeta.previewUrl,
                              mimeType: fileMeta.mimeType || "image/jpeg",
                            })
                          }
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-md text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint sm:min-h-9 sm:flex-initial sm:rounded-md"
                        >
                          <span
                            className="material-symbols-outlined text-title-md"
                            aria-hidden="true"
                          >
                            visibility
                          </span>
                          <span>معاينة</span>
                        </button>
                      )}

                      {fileMeta?.base64 && !isChecking && (
                        <button
                          type="button"
                          disabled={isProcessing}
                          onClick={() => onRunAiPrecheck(docName)}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-lg border border-primary/30 bg-primary-tint px-gutter-sm font-label text-label-md text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary disabled:opacity-60 sm:min-h-9 sm:flex-initial sm:rounded-md"
                        >
                          <span
                            className="material-symbols-outlined text-title-md"
                            aria-hidden="true"
                          >
                            auto_awesome
                          </span>
                          <span>{aiResult ? "إعادة الفحص" : "فحص ذكي"}</span>
                        </button>
                      )}

                      <label className="inline-flex min-h-[42px] flex-1 cursor-pointer items-center justify-center gap-gutter-xs rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-md text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint sm:min-h-9 sm:flex-initial sm:rounded-md">
                        <span
                          className="material-symbols-outlined text-title-md"
                          aria-hidden="true"
                        >
                          attach_file
                        </span>
                        <span>{fileMeta ? "تغيير الملف" : "اختيار ملف"}</span>
                        <input
                          type="file"
                          accept=".pdf,image/png,image/jpeg,image/webp,image/gif"
                          disabled={isProcessing}
                          onChange={(e) => onRequiredDocFile(docName, e)}
                          className="sr-only"
                        />
                      </label>

                      {fileMeta && (
                        <button
                          type="button"
                          onClick={() => onRemoveRequiredDoc(docName)}
                          aria-label={`إزالة ملف ${docName}`}
                          className="inline-flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest text-error transition-colors duration-state-change hover:bg-error-container sm:h-9 sm:w-9 sm:rounded-md"
                        >
                          <span
                            className="material-symbols-outlined text-title-md"
                            aria-hidden="true"
                          >
                            delete
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {isChecking && (
                    <div className="flex items-center gap-gutter-sm rounded-md border border-primary/30 bg-primary-tint/60 p-gutter-sm font-label text-label-md text-on-primary-tint">
                      <span
                        className="material-symbols-outlined animate-spin text-title-md text-primary"
                        aria-hidden="true"
                      >
                        progress_activity
                      </span>
                      <span>جارٍ الفحص الذكي التلقائي للمستند ومطابقة الاسم مع حسابك...</span>
                    </div>
                  )}

                  {!isChecking && aiResult && aiMeta && (
                    <div className={`rounded-md border p-gutter-sm ${aiMeta.cls}`}>
                      <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                        <span className="inline-flex items-center gap-1 font-title text-label-md">
                          <span
                            className="material-symbols-outlined text-title-md"
                            aria-hidden="true"
                          >
                            {aiMeta.icon}
                          </span>
                          نتيجة الفحص الذكي: {aiMeta.label}
                        </span>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {aiResult.nameMatch === "match" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 font-label text-[10px] text-on-secondary">
                              <span
                                className="material-symbols-outlined text-[13px]"
                                aria-hidden="true"
                              >
                                how_to_reg
                              </span>
                              الاسم مطابق للحساب
                            </span>
                          )}
                          {aiResult.nameMatch === "mismatch" && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-error px-2 py-0.5 font-label text-[10px] text-on-error">
                              <span
                                className="material-symbols-outlined text-[13px]"
                                aria-hidden="true"
                              >
                                person_off
                              </span>
                              مرفوض: الاسم غير مطابق
                            </span>
                          )}
                          {aiResult.nameMatch === "unreadable" && (
                            <span className="rounded-full bg-tertiary px-2 py-0.5 font-label text-[10px] text-on-tertiary">
                              تعذر قراءة الاسم
                            </span>
                          )}
                          <span className="rounded-full bg-surface-container-lowest/80 px-2 py-0.5 font-label text-[10px] text-on-surface">
                            {aiResult.nameMatch === "mismatch"
                              ? "مطلوب تغيير المستند"
                              : "فحص استرشادي — الاعتماد النهائي للموظف"}
                          </span>
                        </div>
                      </div>
                      {aiResult.extractedName && aiResult.nameMatch !== "not_applicable" && (
                        <p className="mt-1 font-label text-label-sm">
                          الاسم المستخرج من المستند:{" "}
                          <strong className="font-title">{aiResult.extractedName}</strong>
                          {aiResult.registeredNameChecked && (
                            <>
                              {" "}
                              • المسجل بالحساب:{" "}
                              <strong className="font-title">
                                {aiResult.registeredNameChecked}
                              </strong>
                            </>
                          )}
                        </p>
                      )}
                      {aiResult.summary && (
                        <p className="mt-1 font-body text-body-md leading-relaxed">
                          {aiResult.summary}
                        </p>
                      )}
                      {Array.isArray(aiResult.issues) && aiResult.issues.length > 0 && (
                        <ul className="mt-1 list-inside list-disc space-y-0.5 font-label text-label-sm">
                          {aiResult.issues.map((issue, idx) => (
                            <li key={idx}>{issue}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Optional Extra Attachments */}
      <div className="flex flex-col gap-gutter-sm">
        <label className="font-title text-title-md text-on-surface">
          مستندات داعمة إضافية (اختياري — بحد أقصى 5 ملفات)
        </label>
        <label className="flex cursor-pointer flex-col items-center justify-center gap-gutter-xs rounded-lg border border-dashed border-outline bg-surface-container-low px-gutter-md py-gutter-lg text-center transition-colors duration-state-change hover:border-primary hover:bg-primary-tint/40">
          <span
            className="material-symbols-outlined text-headline-md text-primary"
            aria-hidden="true"
          >
            attach_file
          </span>
          <span className="font-label text-label-lg text-on-surface">
            إضافة مرفق اختياري (صورة أو PDF)
          </span>
          <input
            type="file"
            multiple
            accept=".pdf,image/png,image/jpeg,image/webp,image/gif"
            onChange={onExtraFileMeta}
            className="sr-only"
          />
        </label>

        <p className="flex items-start gap-gutter-xs font-body text-body-md text-on-surface-variant">
          <span
            className="material-symbols-outlined mt-0.5 shrink-0 text-title-md text-secondary"
            aria-hidden="true"
          >
            shield
          </span>
          <span>
            للتوافق مع خطة Firebase Spark المجانية تُضغط الصور تلقائياً داخل المتصفح وتُحفظ في مسار
            منفصل للمعاينة السريعة عند المراجعة. استخدم مستندات تجريبية فقط أثناء فترة المسابقة.
          </span>
        </p>

        {extraAttachments.length > 0 && (
          <ul className="flex flex-col gap-gutter-xs">
            {extraAttachments.map((file, idx) => (
              <li
                key={`${file.name}-${idx}`}
                className="flex items-center justify-between gap-gutter-sm rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
              >
                <span className="truncate font-mono text-mono-md text-on-surface">
                  {file.name}{" "}
                  <span className="tabular-nums text-on-surface-variant">({file.sizeKb} KB)</span>
                </span>
                <button
                  type="button"
                  onClick={() => onRemoveExtraAttachment(file.name, file.sizeKb)}
                  aria-label="إزالة الملف"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-error hover:bg-error-container"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    delete
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Contact & Delivery */}
      <div className="grid gap-gutter-md sm:grid-cols-2">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor="req-phone" className="font-label text-label-md text-on-surface-variant">
            رقم الهاتف للتواصل
          </label>
          <input
            id="req-phone"
            type="tel"
            dir="ltr"
            value={contactPhone}
            onChange={(e) => onContactPhoneChange(e.target.value)}
            placeholder="01001234567"
            className="tabular-nums w-full rounded border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm text-left font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-0"
          />
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <label
            htmlFor="req-delivery"
            className="font-label text-label-md text-on-surface-variant"
          >
            طريقة استلام الوثيقة
          </label>
          <select
            id="req-delivery"
            value={deliveryMethod}
            onChange={(e) => onDeliveryMethodChange(e.target.value)}
            className="w-full rounded border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-label text-label-md text-on-surface focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-0"
          >
            <option value="branch">نسخة رقمية (QR) + استلام من المقر</option>
            <option value="digital">نسخة رقمية موثقة (QR) فقط</option>
          </select>
        </div>
      </div>

      <div className="flex flex-col gap-gutter-xs">
        <label htmlFor="req-notes" className="font-label text-label-md text-on-surface-variant">
          ملاحظات إضافية لموظف النقابة (اختياري)
        </label>
        <textarea
          id="req-notes"
          rows={3}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value)}
          placeholder="اكتب أي تفاصيل توضيحية تساعد على سرعة مراجعة الطلب..."
          className="w-full resize-none rounded border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-0"
        />
      </div>
    </div>
  );
}
