export default function ReviewStep({
  profile,
  userEmail,
  selectedService,
  contactPhone,
  attachedCount,
  requiredDocsCount,
  extraAttachmentsCount,
  attachments,
  notes,
}) {
  return (
    <div className="flex flex-col gap-gutter-lg">
      <div className="flex items-center gap-gutter-sm">
        <span
          className="material-symbols-outlined text-headline-md text-primary"
          aria-hidden="true"
        >
          fact_check
        </span>
        <h2 className="font-headline text-headline-sm text-on-surface">
          مراجعة ملخص الطلب قبل الإرسال
        </h2>
      </div>

      <dl className="grid gap-gutter-md rounded-md border border-outline-variant bg-surface-container-low p-gutter-lg sm:grid-cols-2">
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-label text-label-md text-on-surface-variant">مقدّم الطلب</dt>
          <dd className="font-title text-title-md text-on-surface">
            {profile?.fullName || userEmail}
          </dd>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-label text-label-md text-on-surface-variant">رقم القيد / الشعبة</dt>
          <dd className="tabular-nums font-title text-title-md text-on-surface">
            {profile?.syndicateId || "—"} — {profile?.division || "—"}
          </dd>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-label text-label-md text-on-surface-variant">الخدمة المطلوبة</dt>
          <dd className="font-title text-title-md text-primary">{selectedService.title}</dd>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-label text-label-md text-on-surface-variant">الرسوم المقررة</dt>
          <dd className="tabular-nums font-title text-title-md text-on-surface">
            {Number(selectedService.fee || 0) > 0
              ? `${selectedService.fee} جنيه (تُسدد بالخزينة بعد المراجعة)`
              : "مجانية (تُعتمد مباشرة من الإدارة بعد المراجعة بدون خزينة)"}
          </dd>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-label text-label-md text-on-surface-variant">رقم التواصل</dt>
          <dd
            dir="ltr"
            className="tabular-nums text-right font-mono text-mono-md text-on-surface"
          >
            {contactPhone || profile?.phone || "—"}
          </dd>
        </div>
        <div className="flex flex-col gap-gutter-xs">
          <dt className="font-label text-label-md text-on-surface-variant">حالة المستندات</dt>
          <dd className="font-title text-title-md text-secondary">
            مكتملة ({attachedCount}/{requiredDocsCount})
            {extraAttachmentsCount > 0 ? ` + ${extraAttachmentsCount} إضافي` : ""}
          </dd>
        </div>
      </dl>

      {attachments.length > 0 && (
        <div className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md">
          <p className="font-title text-title-md text-on-surface">المرفقات التي سيتم إرسالها:</p>
          <ul className="flex flex-col gap-gutter-xs">
            {attachments.map((att, idx) => (
              <li
                key={`${att.docName || "extra"}-${att.name}-${idx}`}
                className="flex items-center justify-between gap-gutter-sm rounded bg-surface-container-low px-gutter-md py-gutter-sm"
              >
                <span className="truncate font-label text-label-lg text-on-surface">
                  {att.docName ? `${att.docName}: ` : "مرفق إضافي: "}
                  <span className="font-mono text-mono-md text-primary">{att.name}</span>
                </span>
                <span className="tabular-nums shrink-0 font-label text-label-md text-on-surface-variant">
                  {att.sizeKb} KB
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {notes.trim() && (
        <div className="flex flex-col gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md">
          <p className="font-label text-label-lg text-on-surface">ملاحظات المهندس:</p>
          <p className="whitespace-pre-line font-body text-body-md text-on-surface-variant">
            {notes}
          </p>
        </div>
      )}

      <div className="flex items-start gap-gutter-sm rounded-md border border-outline-variant bg-primary-tint px-gutter-md py-gutter-sm text-on-primary-tint">
        <span
          className="material-symbols-outlined mt-0.5 shrink-0 text-title-md"
          aria-hidden="true"
        >
          info
        </span>
        <p className="font-body text-body-md">
          راجع بياناتك ومرفقاتك ثم اضغط <strong>إرسال الطلب للمراجعة</strong> ليظهر فوراً في لوحة
          موظف النقابة.
        </p>
      </div>
    </div>
  );
}
