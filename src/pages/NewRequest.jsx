import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import { useAuth } from "../context/AuthContext";
import {
  getMissingRequiredDocs,
  getRequestById,
  saveEngineerRequest,
  subscribeServices,
} from "../services/requestsService";

const WIZARD_STEPS = [
  { num: 1, title: "اختيار الخدمة" },
  { num: 2, title: "البيانات والمرفقات" },
  { num: 3, title: "المراجعة والإرسال" },
];

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXT_RE = /\.(pdf|png|jpe?g|webp|gif)$/i;
const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/jpg",
  "image/webp",
  "image/gif",
]);

function isValidUploadFile(file) {
  if (!file || !file.name) return { ok: false, reason: "لم يتم اختيار ملف صالح." };
  const validType = ALLOWED_MIME_TYPES.has(file.type) || ALLOWED_EXT_RE.test(file.name);
  if (!validType || file.type === "image/svg+xml") {
    return {
      ok: false,
      reason: `نوع الملف «${file.name}» غير مدعوم — يُسمح بصور (PNG/JPG/WEBP/GIF) وملفات PDF فقط.`,
    };
  }
  if (file.size > MAX_FILE_BYTES) {
    return {
      ok: false,
      reason: `حجم الملف «${file.name}» يتجاوز الحد المسموح (10 MB).`,
    };
  }
  return { ok: true };
}

function getServiceIcon(srv) {
  const text = `${srv?.id || ""} ${srv?.category || ""} ${srv?.title || ""}`.toLowerCase();
  if (/كارنيه|كارنية|card|بدل فاقد/.test(text)) return "badge";
  if (/طب|روشت|صح|health|medical/.test(text)) return "medical_services";
  if (/اشتراك|تجديد|مالي|رسوم|سداد|renew|sub/.test(text)) return "autorenew";
  if (/شهاد[ةه]|قيد|cert/.test(text)) return "workspace_premium";
  if (/إفاد[ةه]|افاد[ةه]|خطاب|وثيق/.test(text)) return "description";
  if (/فني|ورش|تصريح|معاين|tech|workshop/.test(text)) return "build";
  if (/تحديث|بيانات|ملف|عضوي|update|profile/.test(text)) return "manage_accounts";
  return "assignment";
}

export default function NewRequest() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialServiceParam = searchParams.get("service") || "";
  const editingIdParam = searchParams.get("draft") || searchParams.get("edit") || "";

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState(1);

  const [editingId, setEditingId] = useState(editingIdParam || null);
  const [editingStatus, setEditingStatus] = useState("");
  const [adminNote, setAdminNote] = useState("");

  const [selectedServiceId, setSelectedServiceId] = useState(initialServiceParam);
  const [checkedDocs, setCheckedDocs] = useState([]);
  const [attachments, setAttachments] = useState([]);
  const [notes, setNotes] = useState("");
  const [contactPhone, setContactPhone] = useState(profile?.phone || "");
  const [deliveryMethod, setDeliveryMethod] = useState("branch");
  const [attemptedNext, setAttemptedNext] = useState(false);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    const unsub = subscribeServices(
      (list) => {
        setServices(list);
        if (!editingIdParam && initialServiceParam) {
          setSelectedServiceId((prev) => prev || initialServiceParam);
        }
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, [editingIdParam, initialServiceParam]);

  useEffect(() => {
    if (!editingIdParam) return;
    let mounted = true;
    (async () => {
      try {
        const req = await getRequestById(editingIdParam);
        if (!mounted || !req) return;
        if (req.engineerId !== user?.uid) {
          setFeedback({ type: "error", text: "لا تملك صلاحية تعديل هذا الطلب." });
          return;
        }
        if (req.status !== "draft" && req.status !== "needs_info") {
          setFeedback({
            type: "error",
            text: "لا يمكن تعديل هذا الطلب في حالته الحالية.",
          });
          return;
        }
        const loadedAttachments = Array.isArray(req.attachments) ? req.attachments : [];
        const validChecked = (Array.isArray(req.checkedDocs) ? req.checkedDocs : []).filter(
          (docName) => loadedAttachments.some((att) => att && att.docName === docName && att.name)
        );

        setEditingId(req.id);
        setEditingStatus(req.status);
        setAdminNote(req.adminNote || "");
        setSelectedServiceId(req.serviceId || "");
        setAttachments(loadedAttachments);
        setCheckedDocs(validChecked);
        setNotes(req.notes || "");
        setContactPhone(req.contactPhone || profile?.phone || "");
        setDeliveryMethod(req.deliveryMethod || "branch");
        setStep(2);
      } catch (err) {
        setFeedback({ type: "error", text: `تعذر تحميل بيانات المسودة: ${err.message}` });
      }
    })();
    return () => {
      mounted = false;
    };
  }, [editingIdParam, user?.uid, profile?.phone]);

  const selectedService = useMemo(
    () => services.find((s) => s.id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const requiredDocs = useMemo(() => selectedService?.requiredDocs || [], [selectedService]);

  const missingDocs = useMemo(
    () => getMissingRequiredDocs(selectedService, attachments),
    [selectedService, attachments]
  );

  const extraAttachments = useMemo(
    () => attachments.filter((att) => !att.docName),
    [attachments]
  );

  const getDocAttachment = (docName) =>
    attachments.find((att) => att && att.docName === docName && att.name) || null;

  const handleRequiredDocFile = (docName, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const check = isValidUploadFile(file);
    if (!check.ok) {
      setFeedback({ type: "error", text: check.reason });
      return;
    }

    const meta = {
      docName,
      name: file.name,
      sizeKb: Math.max(1, Math.round(file.size / 1024)),
      type: file.type || "document",
    };

    setAttachments((prev) => [...prev.filter((att) => att.docName !== docName), meta]);
    setCheckedDocs((prev) => (prev.includes(docName) ? prev : [...prev, docName]));
    setFeedback({ type: "", text: "" });
  };

  const removeRequiredDocFile = (docName) => {
    setAttachments((prev) => prev.filter((att) => att.docName !== docName));
    setCheckedDocs((prev) => prev.filter((d) => d !== docName));
  };

  const handleExtraFileMeta = (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length) return;

    const valid = [];
    for (const file of files) {
      const check = isValidUploadFile(file);
      if (!check.ok) {
        setFeedback({ type: "error", text: check.reason });
        return;
      }
      valid.push({
        docName: "",
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        type: file.type || "document",
      });
    }

    setAttachments((prev) => {
      const requiredOnly = prev.filter((att) => att.docName);
      const existingExtra = prev.filter((att) => !att.docName);
      return [...requiredOnly, ...[...existingExtra, ...valid].slice(0, 5)];
    });
    setFeedback({ type: "", text: "" });
  };

  const removeExtraAttachment = (name, sizeKb) => {
    setAttachments((prev) => {
      const idx = prev.findIndex(
        (att) => !att.docName && att.name === name && att.sizeKb === sizeKb
      );
      if (idx === -1) return prev;
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleNext = () => {
    setFeedback({ type: "", text: "" });
    if (step === 1 && !selectedService) {
      setFeedback({ type: "error", text: "اختر الخدمة النقابية المطلوبة أولاً." });
      return;
    }
    if (step === 2 && missingDocs.length > 0) {
      setAttemptedNext(true);
      setFeedback({
        type: "error",
        text: `يجب إرفاق جميع المستندات المطلوبة للمتابعة: ${missingDocs.join("، ")}`,
      });
      return;
    }
    setAttemptedNext(false);
    setStep((s) => Math.min(3, s + 1));
  };

  const handleSave = async (targetStatus) => {
    setFeedback({ type: "", text: "" });
    if (!selectedService) {
      setFeedback({ type: "error", text: "اختر الخدمة أولاً." });
      return;
    }

    if (targetStatus === "pending_review" && missingDocs.length > 0) {
      setAttemptedNext(true);
      setStep(2);
      setFeedback({
        type: "error",
        text: `لا يمكن إرسال الطلب قبل إرفاق جميع المستندات المطلوبة: ${missingDocs.join("، ")}`,
      });
      return;
    }

    const attachmentsForDb = attachments.map((att) => ({
      docName: att.docName || "",
      name: att.name,
      sizeKb: att.sizeKb,
      type: att.type || "document",
    }));

    setSaving(true);
    try {
      await saveEngineerRequest({
        existingId: editingId,
        status: targetStatus,
        engineer: {
          id: user.uid,
          fullName: profile?.fullName || user.displayName || user.email,
          email: user.email,
          syndicateId: profile?.syndicateId || "—",
          division: profile?.division || "—",
          branch: profile?.branch || "—",
          phone: profile?.phone || "",
        },
        service: selectedService,
        notes,
        checkedDocs,
        attachments: attachmentsForDb,
        contactPhone,
        deliveryMethod,
      });

      navigate("/engineer/requests", {
        replace: true,
        state: {
          flash:
            targetStatus === "draft"
              ? "تم حفظ الطلب كمسودة ويمكنك استكمال المرفقات وإرساله في أي وقت."
              : "تم إرسال الطلب بنجاح للمراجعة — يمكنك متابعة حالته خطوة بخطوة هنا.",
        },
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر حفظ الطلب: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  const attachedCount = requiredDocs.length - missingDocs.length;

  return (
    <AppShell
      title={
        editingStatus === "needs_info"
          ? "استكمال بيانات الطلب"
          : editingId
          ? "استكمال مسودة طلب"
          : "تقديم طلب جديد"
      }
      subtitle="معالج إلكتروني من 3 خطوات مع التحقق الإلزامي من المرفقات"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-gutter-lg font-body text-on-surface">
        {/* Stepper Header */}
        <div className="grid grid-cols-3 gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-sm">
          {WIZARD_STEPS.map((s) => {
            const active = step === s.num;
            const passed = step > s.num;
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => {
                  if (s.num === 1) {
                    setStep(1);
                    return;
                  }
                  if (!selectedService) return;
                  if (s.num === 2) {
                    setStep(2);
                    return;
                  }
                  if (s.num === 3) {
                    if (missingDocs.length === 0) {
                      setStep(3);
                    } else {
                      setAttemptedNext(true);
                      setStep(2);
                      setFeedback({
                        type: "error",
                        text: `أرفق المستندات المطلوبة أولاً: ${missingDocs.join("، ")}`,
                      });
                    }
                  }
                }}
                className={`flex items-center justify-center gap-gutter-xs rounded border px-gutter-sm py-gutter-sm font-label text-label-md transition-colors duration-state-change sm:text-label-lg ${
                  active
                    ? "border-primary bg-primary-tint text-on-primary-tint"
                    : passed
                    ? "border-outline-variant bg-secondary-container/60 text-on-secondary-container"
                    : "border-transparent bg-surface-container-low text-on-surface-variant"
                }`}
              >
                <span
                  className={`tabular-nums flex h-6 w-6 shrink-0 items-center justify-center rounded-full font-label text-label-md ${
                    active
                      ? "bg-primary text-on-primary"
                      : passed
                      ? "bg-secondary text-on-secondary"
                      : "bg-surface-container-highest text-on-surface-variant"
                  }`}
                >
                  {passed ? (
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      check
                    </span>
                  ) : (
                    s.num
                  )}
                </span>
                <span className="truncate">{s.title}</span>
              </button>
            );
          })}
        </div>

        {/* Admin Note Banner if Resubmitting */}
        {editingStatus === "needs_info" && adminNote && (
          <div className="flex items-start gap-gutter-sm rounded-md border border-tertiary bg-tertiary-container p-gutter-md text-on-tertiary-container">
            <span
              className="material-symbols-outlined mt-0.5 shrink-0 text-title-lg"
              aria-hidden="true"
            >
              warning
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-label text-label-lg">
                ملاحظة موظف النقابة المطلوب استكمالها:
              </p>
              <p className="font-body text-body-md">{adminNote}</p>
            </div>
          </div>
        )}

        {/* Feedback Banner */}
        {feedback.text && (
          <div
            role="status"
            className={`flex items-start gap-gutter-sm rounded-md border p-gutter-md font-label text-label-lg ${
              feedback.type === "error"
                ? "border-error bg-error-container text-on-error-container"
                : "border-outline-variant bg-secondary-container text-on-secondary-container"
            }`}
          >
            <span
              className="material-symbols-outlined mt-0.5 shrink-0 text-title-md"
              aria-hidden="true"
            >
              {feedback.type === "error" ? "error" : "check_circle"}
            </span>
            <span>{feedback.text}</span>
          </div>
        )}

        {loading ? (
          <div className="flex flex-col items-center justify-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest py-20 text-on-surface-variant">
            <span
              className="material-symbols-outlined animate-spin text-headline-md text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <p className="font-label text-label-md">جارٍ تحميل قائمة الخدمات...</p>
          </div>
        ) : (
          <div className="rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-lg sm:p-gutter-xl">
            {/* Step 1: Service selection */}
            {step === 1 && (
              <div className="flex flex-col gap-gutter-lg">
                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-headline-sm text-on-surface">
                    اختر الخدمة النقابية المطلوبة
                  </h2>
                  <p className="font-body text-body-md text-on-surface-variant">
                    يتم جلب الرسوم والمستندات المطلوبة مباشرة من دليل خدمات النقابة.
                  </p>
                </div>

                {services.length === 0 ? (
                  <p className="rounded-md border border-outline-variant bg-surface-container-low p-gutter-lg text-center font-label text-label-lg text-on-surface-variant">
                    لا توجد خدمات مضافة حالياً. اطلب من مسؤول النقابة تشغيل «تهيئة البيانات التجريبية».
                  </p>
                ) : (
                  <div className="grid gap-gutter-md sm:grid-cols-2">
                    {services.map((srv) => {
                      const active = selectedServiceId === srv.id;
                      return (
                        <button
                          key={srv.id}
                          type="button"
                          onClick={() => {
                            if (srv.id !== selectedServiceId) {
                              setSelectedServiceId(srv.id);
                              setCheckedDocs([]);
                              setAttachments((prev) => prev.filter((att) => !att.docName));
                              setAttemptedNext(false);
                            }
                          }}
                          className={`flex flex-col justify-between gap-gutter-md rounded-md border p-gutter-lg text-right transition-colors duration-state-change ${
                            active
                              ? "border-primary bg-primary-tint/40"
                              : "border-outline-variant bg-surface-container-lowest hover:border-primary"
                          }`}
                        >
                          <div className="flex flex-col gap-gutter-sm">
                            <div className="flex items-start justify-between gap-gutter-sm">
                              <div
                                className={`flex h-10 w-10 items-center justify-center rounded ${
                                  active
                                    ? "bg-primary text-on-primary"
                                    : "bg-primary-tint text-on-primary-tint"
                                }`}
                              >
                                <span
                                  className="material-symbols-outlined text-title-lg"
                                  aria-hidden="true"
                                >
                                  {getServiceIcon(srv)}
                                </span>
                              </div>
                              <span className="rounded-full bg-surface-container px-gutter-sm py-gutter-xs font-label text-label-md text-on-surface-variant">
                                {srv.category || "خدمة"}
                              </span>
                            </div>

                            <div className="flex flex-col gap-gutter-xs">
                              <h3 className="font-title text-title-md text-on-surface">
                                {srv.title}
                              </h3>
                              <p className="font-body text-body-md text-on-surface-variant">
                                {srv.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center justify-between border-t border-outline-variant pt-gutter-sm font-label text-label-md">
                            <span
                              className={`tabular-nums ${
                                Number(srv.fee || 0) > 0 ? "text-on-surface" : "text-secondary"
                              }`}
                            >
                              {Number(srv.fee || 0) > 0 ? `${srv.fee} جنيه` : "مجانية"}
                            </span>
                            {srv.requiredDocs?.length > 0 && (
                              <span className="tabular-nums text-on-surface-variant">
                                {srv.requiredDocs.length} مستند مطلوب
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Step 2: Data & Mandatory Per-Document Attachments */}
            {step === 2 && selectedService && (
              <div className="flex flex-col gap-gutter-lg">
                {/* Selected Service Banner */}
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-md border border-outline-variant bg-primary-tint px-gutter-md py-gutter-sm">
                  <div className="flex flex-col gap-gutter-xs">
                    <span className="font-label text-label-md text-on-primary-tint">
                      الخدمة المختارة
                    </span>
                    <span className="font-title text-title-md text-on-surface">
                      {selectedService.title}
                    </span>
                  </div>
                  <span className="tabular-nums rounded border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-xs font-label text-label-lg text-primary">
                    {Number(selectedService.fee || 0) > 0
                      ? `${selectedService.fee} جنيه`
                      : "مجانية"}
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

                        return (
                          <div
                            key={docName}
                            className={`flex flex-col gap-gutter-sm rounded-md border p-gutter-md transition-colors duration-state-change sm:flex-row sm:items-center sm:justify-between ${
                              fileMeta
                                ? "border-secondary bg-surface-container-lowest"
                                : isMissingError
                                ? "border-error bg-error-container/30"
                                : "border-outline-variant bg-surface-container-low"
                            }`}
                          >
                            <div className="flex min-w-0 items-start gap-gutter-sm">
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
                                {fileMeta ? "check_circle" : "upload_file"}
                              </span>

                              <div className="flex min-w-0 flex-col gap-gutter-xs">
                                <div className="flex flex-wrap items-center gap-gutter-xs">
                                  <span className="font-title text-title-md text-on-surface">
                                    {docName}
                                  </span>
                                  <span
                                    className={`rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${
                                      fileMeta
                                        ? "bg-secondary-container text-on-secondary-container"
                                        : "bg-error-container text-on-error-container"
                                    }`}
                                  >
                                    {fileMeta ? "تم الإرفاق" : "مطلوب"}
                                  </span>
                                </div>

                                {fileMeta ? (
                                  <p className="truncate font-mono text-mono-md text-on-surface-variant">
                                    {fileMeta.name}{" "}
                                    <span className="tabular-nums">({fileMeta.sizeKb} KB)</span>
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
                                      : "اختر صورة واضحة أو ملف PDF (حتى 10 MB)."}
                                  </p>
                                )}
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-gutter-xs">
                              <label className="inline-flex min-h-9 cursor-pointer items-center gap-gutter-xs rounded border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-md text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint">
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
                                  onChange={(e) => handleRequiredDocFile(docName, e)}
                                  className="sr-only"
                                />
                              </label>

                              {fileMeta && (
                                <button
                                  type="button"
                                  onClick={() => removeRequiredDocFile(docName)}
                                  aria-label={`إزالة ملف ${docName}`}
                                  className="inline-flex h-9 w-9 items-center justify-center rounded border border-outline-variant bg-surface-container-lowest text-error transition-colors duration-state-change hover:bg-error-container"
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
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-gutter-xs rounded-md border border-dashed border-outline bg-surface-container-low px-gutter-md py-gutter-lg text-center transition-colors duration-state-change hover:border-primary hover:bg-primary-tint/40">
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
                      onChange={handleExtraFileMeta}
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
                      في النموذج الأولي تُحفظ أسماء وأحجام المستندات المرفقة فقط دون رفع ملفات
                      شخصية فعلية حفاظاً على الخصوصية وفق شروط المسابقة.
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
                            <span className="tabular-nums text-on-surface-variant">
                              ({file.sizeKb} KB)
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => removeExtraAttachment(file.name, file.sizeKb)}
                            aria-label="إزالة الملف"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded text-error hover:bg-error-container"
                          >
                            <span
                              className="material-symbols-outlined text-title-md"
                              aria-hidden="true"
                            >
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
                    <label
                      htmlFor="req-phone"
                      className="font-label text-label-md text-on-surface-variant"
                    >
                      رقم الهاتف للتواصل
                    </label>
                    <input
                      id="req-phone"
                      type="tel"
                      dir="ltr"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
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
                      onChange={(e) => setDeliveryMethod(e.target.value)}
                      className="w-full rounded border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-label text-label-md text-on-surface focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-0"
                    >
                      <option value="branch">نسخة رقمية (QR) + استلام من المقر</option>
                      <option value="digital">نسخة رقمية موثقة (QR) فقط</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="req-notes"
                    className="font-label text-label-md text-on-surface-variant"
                  >
                    ملاحظات إضافية لموظف النقابة (اختياري)
                  </label>
                  <textarea
                    id="req-notes"
                    rows={3}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="اكتب أي تفاصيل توضيحية تساعد على سرعة مراجعة الطلب..."
                    className="w-full resize-none rounded border border-outline-variant bg-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-on-surface focus:border-primary focus:bg-surface-container-lowest focus:outline-none focus:ring-0"
                  />
                </div>
              </div>
            )}

            {/* Step 3: Review & Submit */}
            {step === 3 && selectedService && (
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
                      {profile?.fullName || user?.email}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <dt className="font-label text-label-md text-on-surface-variant">
                      رقم القيد / الشعبة
                    </dt>
                    <dd className="tabular-nums font-title text-title-md text-on-surface">
                      {profile?.syndicateId || "—"} — {profile?.division || "—"}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <dt className="font-label text-label-md text-on-surface-variant">
                      الخدمة المطلوبة
                    </dt>
                    <dd className="font-title text-title-md text-primary">
                      {selectedService.title}
                    </dd>
                  </div>
                  <div className="flex flex-col gap-gutter-xs">
                    <dt className="font-label text-label-md text-on-surface-variant">
                      الرسوم المقررة
                    </dt>
                    <dd className="tabular-nums font-title text-title-md text-on-surface">
                      {Number(selectedService.fee || 0) > 0
                        ? `${selectedService.fee} جنيه (تُسدد بالخزينة بعد المراجعة)`
                        : "مجانية"}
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
                    <dt className="font-label text-label-md text-on-surface-variant">
                      حالة المستندات
                    </dt>
                    <dd className="font-title text-title-md text-secondary">
                      مكتملة ({attachedCount}/{requiredDocs.length})
                      {extraAttachments.length > 0 ? ` + ${extraAttachments.length} إضافي` : ""}
                    </dd>
                  </div>
                </dl>

                {/* Attached Files Summary */}
                {attachments.length > 0 && (
                  <div className="flex flex-col gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest p-gutter-md">
                    <p className="font-title text-title-md text-on-surface">
                      المرفقات التي سيتم إرسالها:
                    </p>
                    <ul className="flex flex-col gap-gutter-xs">
                      {attachments.map((att, idx) => (
                        <li
                          key={`${att.docName || "extra"}-${att.name}-${idx}`}
                          className="flex items-center justify-between gap-gutter-sm rounded bg-surface-container-low px-gutter-md py-gutter-sm"
                        >
                          <span className="truncate font-label text-label-lg text-on-surface">
                            {att.docName ? `${att.docName}: ` : "مرفق إضافي: "}
                            <span className="font-mono text-mono-md text-primary">
                              {att.name}
                            </span>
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
                    راجع بياناتك ومرفقاتك ثم اضغط <strong>إرسال الطلب للمراجعة</strong> ليظهر
                    فوراً في لوحة موظف النقابة.
                  </p>
                </div>
              </div>
            )}

            {/* Wizard Actions */}
            <div className="mt-gutter-lg flex flex-wrap items-center justify-between gap-gutter-sm border-t border-outline-variant pt-gutter-md">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setFeedback({ type: "", text: "" });
                    setStep((s) => s - 1);
                  }}
                  className="inline-flex min-h-10 items-center gap-gutter-xs rounded border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    arrow_forward
                  </span>
                  <span>السابق</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate("/engineer/requests")}
                  className="inline-flex min-h-10 items-center rounded border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low hover:text-on-surface"
                >
                  إلغاء
                </button>
              )}

              <div className="flex flex-wrap items-center gap-gutter-sm">
                {selectedService && editingStatus !== "needs_info" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave("draft")}
                    className="inline-flex min-h-10 items-center gap-gutter-xs rounded border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint disabled:opacity-60"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      save
                    </span>
                    <span>حفظ كمسودة</span>
                  </button>
                )}

                {step < 3 ? (
                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex min-h-10 items-center gap-gutter-xs rounded bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
                  >
                    <span>التالي</span>
                    <span
                      className="material-symbols-outlined text-title-md"
                      aria-hidden="true"
                    >
                      arrow_back
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave("pending_review")}
                    className="inline-flex min-h-10 items-center gap-gutter-xs rounded bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
                  >
                    <span
                      className={`material-symbols-outlined text-title-md ${
                        saving ? "animate-spin" : ""
                      }`}
                      aria-hidden="true"
                    >
                      {saving ? "progress_activity" : "send"}
                    </span>
                    <span>
                      {editingStatus === "needs_info"
                        ? "إعادة إرسال الطلب للمراجعة"
                        : "إرسال الطلب للمراجعة"}
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}