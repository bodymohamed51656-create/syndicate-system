import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AppShell from "../components/AppShell";
import AttachmentsStep from "../components/requests/AttachmentsStep";
import ReviewStep from "../components/requests/ReviewStep";
import ServiceSelectStep from "../components/requests/ServiceSelectStep";
import {
  WIZARD_STEPS,
  buildAggregatePrecheck,
  isValidUploadFile,
} from "../components/requests/requestHelpers";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
import { CardsSkeletonGrid } from "../components/ui/SkeletonLoaders";
import { useAuth } from "../context/AuthContext";
import { logAiInteraction, verifyDocumentPreCheck } from "../services/aiService";
import {
  deleteRequestAttachments,
  getRequestAttachments,
  saveRequestAttachments,
} from "../services/attachmentsService";
import {
  getMissingRequiredDocs,
  getRequestById,
  saveEngineerRequest,
  subscribeServices,
} from "../services/requestsService";
import { compressImageFile, uploadToCloudinaryIfConfigured } from "../utils/imageCompress";
import { toSafeAttachmentKey } from "../utils/validation";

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
  const [attachments, setAttachments] = useState([]);
  const [processingDoc, setProcessingDoc] = useState("");
  const [aiPrechecks, setAiPrechecks] = useState({});
  const [checkingDocs, setCheckingDocs] = useState({});
  const [previewModal, setPreviewModal] = useState(null);
  const checkSeqRef = useRef({});
  const runAutoPrecheckRef = useRef(null);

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

        const storedPreviews = await getRequestAttachments(editingIdParam).catch(() => []);
        const previewByDoc = new Map();
        const previewByName = new Map();
        storedPreviews.forEach((p) => {
          if (p.docName) previewByDoc.set(p.docName, p);
          if (p.name) previewByName.set(p.name, p);
        });

        const loadedAttachments = (Array.isArray(req.attachments) ? req.attachments : []).map(
          (att) => {
            const match =
              (att.docName && previewByDoc.get(att.docName)) || previewByName.get(att.name);
            if (!match) return att;
            const previewUrl = match.previewUrl || "";
            const base64 = previewUrl.startsWith("data:") ? previewUrl.split(",")[1] || "" : "";
            return {
              ...att,
              previewUrl,
              base64,
              mimeType: match.mimeType || att.type || "image/jpeg",
              storageType: match.storageType || att.storageType || "rtdb_compressed",
            };
          }
        );

        if (!mounted) return;
        const storedDocPrechecks =
          req.aiPrecheck?.docPrechecks && typeof req.aiPrecheck.docPrechecks === "object"
            ? req.aiPrecheck.docPrechecks
            : {};

        setEditingId(req.id);
        setEditingStatus(req.status);
        setAdminNote(req.adminNote || "");
        setSelectedServiceId(req.serviceId || "");
        setAttachments(loadedAttachments);
        setAiPrechecks(storedDocPrechecks);
        setNotes(req.notes || "");
        setContactPhone(req.contactPhone || profile?.phone || "");
        setDeliveryMethod(req.deliveryMethod || "branch");
        setStep(2);

        loadedAttachments.forEach((att) => {
          if (att.docName && att.base64 && !storedDocPrechecks[att.docName]) {
            runAutoPrecheckRef.current?.(att.docName, att);
          }
        });
      } catch (err) {
        if (mounted) {
          setFeedback({ type: "error", text: `تعذر تحميل بيانات المسودة: ${err.message}` });
        }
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

  const handleSelectService = (serviceId) => {
    if (serviceId !== selectedServiceId) {
      setSelectedServiceId(serviceId);
      setAiPrechecks({});
      setAttachments((prev) => prev.filter((att) => !att.docName));
      setAttemptedNext(false);
    }
  };

  const handleRunAiPrecheck = async (docName, explicitMeta = null) => {
    const fileMeta = explicitMeta || getDocAttachment(docName);
    if (!fileMeta?.base64) {
      setFeedback({
        type: "warning",
        text: "الفحص الذكي متاح حالياً لملفات الصور (JPG/PNG/WEBP) المرفقة في الجلسة الحالية.",
      });
      return;
    }

    const seq = (checkSeqRef.current[docName] || 0) + 1;
    checkSeqRef.current[docName] = seq;

    setCheckingDocs((prev) => ({ ...prev, [docName]: true }));
    const registeredName = profile?.fullName || user?.displayName || "";
    try {
      const data = await verifyDocumentPreCheck({
        imageBase64: fileMeta.base64,
        mimeType: fileMeta.mimeType || "image/jpeg",
        expectedDocType: docName,
        registeredName,
      });
      if (checkSeqRef.current[docName] !== seq) return;

      const result = data?.result;
      if (!result || typeof result !== "object") {
        throw new Error("لم تصل نتيجة صالحة من خدمة الفحص.");
      }

      setAiPrechecks((prev) => ({ ...prev, [docName]: result }));

      if (result.recommendation === "reject" || result.nameMatch === "mismatch") {
        setFeedback({
          type: "error",
          text: `مرفوض (${docName}): الاسم الظاهر في المستند لا يطابق اسمك المسجل على المنصة (${registeredName}). يرجى رفع مستندك الصحيح.`,
        });
      }

      if (user?.uid) {
        logAiInteraction({
          engineerId: user.uid,
          moduleType: "doc_precheck",
          queryInput: `فحص مستند: ${docName}`,
          aiResponse: result.summary || result.recommendation || "",
          division: profile?.division || "",
          meta: {
            recommendation: result.recommendation || "manual_review",
            confidence: result.confidence || "medium",
            nameMatch: result.nameMatch || "not_applicable",
          },
        });
      }
    } catch (err) {
      if (checkSeqRef.current[docName] !== seq) return;
      setFeedback({
        type: "error",
        text: err?.message || "تعذر تشغيل الفحص الذكي للمستند حالياً.",
      });
    } finally {
      if (checkSeqRef.current[docName] === seq) {
        setCheckingDocs((prev) => {
          if (!prev[docName]) return prev;
          const next = { ...prev };
          delete next[docName];
          return next;
        });
      }
    }
  };

  useEffect(() => {
    runAutoPrecheckRef.current = handleRunAiPrecheck;
  });

  const handleRequiredDocFile = async (docName, e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const check = isValidUploadFile(file);
    if (!check.ok) {
      setFeedback({ type: "error", text: check.reason });
      return;
    }

    setFeedback({ type: "", text: "" });
    setProcessingDoc(docName);

    try {
      const meta = {
        docName,
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        type: file.type || "document",
        mimeType: file.type || "application/octet-stream",
        previewUrl: "",
        base64: "",
        storageType: "metadata_only",
      };

      const isImage = file.type?.startsWith("image/") && file.type !== "image/gif";
      if (isImage) {
        const compressed = await compressImageFile(file);
        meta.base64 = compressed.base64;
        meta.mimeType = compressed.mimeType;
        meta.sizeKb = compressed.sizeKb;

        const cloud = await uploadToCloudinaryIfConfigured(file).catch(() => null);
        if (cloud?.url) {
          meta.previewUrl = cloud.url;
          meta.storageType = cloud.storageType;
        } else {
          meta.previewUrl = compressed.dataUrl;
          meta.storageType = "rtdb_compressed";
        }
      } else {
        const cloud = await uploadToCloudinaryIfConfigured(file).catch(() => null);
        if (cloud?.url) {
          meta.previewUrl = cloud.url;
          meta.storageType = cloud.storageType;
        }
      }

      setAttachments((prev) => [...prev.filter((att) => att.docName !== docName), meta]);
      setAiPrechecks((prev) => {
        if (!prev[docName]) return prev;
        const next = { ...prev };
        delete next[docName];
        return next;
      });

      if (meta.base64) {
        handleRunAiPrecheck(docName, meta);
      }
    } catch (err) {
      setFeedback({ type: "error", text: err?.message || "تعذر تجهيز الملف المختار." });
    } finally {
      setProcessingDoc("");
    }
  };

  const removeRequiredDocFile = (docName) => {
    checkSeqRef.current[docName] = (checkSeqRef.current[docName] || 0) + 1;
    setAttachments((prev) => prev.filter((att) => att.docName !== docName));
    setCheckingDocs((prev) => {
      if (!prev[docName]) return prev;
      const next = { ...prev };
      delete next[docName];
      return next;
    });
    setAiPrechecks((prev) => {
      if (!prev[docName]) return prev;
      const next = { ...prev };
      delete next[docName];
      return next;
    });
  };

  const handleExtraFileMeta = async (e) => {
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

      const item = {
        docName: "",
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        type: file.type || "document",
        mimeType: file.type || "application/octet-stream",
        previewUrl: "",
        storageType: "metadata_only",
      };

      const isImage = file.type?.startsWith("image/") && file.type !== "image/gif";
      if (isImage) {
        try {
          const compressed = await compressImageFile(file);
          item.previewUrl = compressed.dataUrl;
          item.mimeType = compressed.mimeType;
          item.sizeKb = compressed.sizeKb;
          item.storageType = "rtdb_compressed";
        } catch {
          // keep metadata fallback
        }
      }

      valid.push(item);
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

  const isAnyChecking = Object.keys(checkingDocs).length > 0;

  const rejectedDocs = useMemo(
    () =>
      Object.entries(aiPrechecks)
        .filter(
          ([, val]) =>
            val && (val.recommendation === "reject" || val.nameMatch === "mismatch")
        )
        .map(([docName]) => docName),
    [aiPrechecks]
  );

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
    if (step === 2 && isAnyChecking) {
      setFeedback({
        type: "warning",
        text: "انتظر لحظة حتى يكتمل الفحص الذكي التلقائي للمستندات المرفقة.",
      });
      return;
    }
    if (step === 2 && rejectedDocs.length > 0) {
      setFeedback({
        type: "error",
        text: `لا يمكن المتابعة لأن المستندات التالية مرفوضة لعدم تطابق الاسم مع حسابك: ${rejectedDocs.join("، ")}. يرجى استبدالها بمستنداتك الصحيحة.`,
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

    if (targetStatus === "pending_review" && isAnyChecking) {
      setStep(2);
      setFeedback({
        type: "warning",
        text: "انتظر لحظة حتى يكتمل الفحص الذكي التلقائي للمستندات قبل الإرسال.",
      });
      return;
    }

    if (targetStatus === "pending_review" && rejectedDocs.length > 0) {
      setStep(2);
      setFeedback({
        type: "error",
        text: `مرفوض: لا يمكن إرسال الطلب لوجود مستندات لا يطابق اسمها اسمك المسجل على المنصة (${rejectedDocs.join("، ")}). يرجى تغيير الملفات المرفوضة أولاً.`,
      });
      return;
    }

    const attachmentsForDb = attachments.map((att) => ({
      docName: att.docName || "",
      name: att.name,
      sizeKb: att.sizeKb,
      type: att.mimeType || att.type || "document",
      hasPreview: Boolean(att.previewUrl),
      storageType: att.storageType || (att.previewUrl ? "rtdb_compressed" : "metadata_only"),
    }));

    const previewItems = attachments
      .filter((att) => Boolean(att.previewUrl))
      .map((att, index) => ({
        key: toSafeAttachmentKey(att.docName || att.name, index),
        docName: att.docName || "",
        name: att.name,
        mimeType: att.mimeType || att.type || "image/jpeg",
        sizeKb: att.sizeKb,
        previewUrl: att.previewUrl,
        storageType: att.storageType || "rtdb_compressed",
      }));

    const aggregateAiPrecheck = buildAggregatePrecheck(aiPrechecks);

    setSaving(true);
    try {
      const savedReqId = await saveEngineerRequest({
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
        attachments: attachmentsForDb,
        contactPhone,
        deliveryMethod,
        aiPrecheck: aggregateAiPrecheck,
      });

      if (previewItems.length > 0) {
        await saveRequestAttachments(savedReqId, previewItems);
      } else if (editingId) {
        await deleteRequestAttachments(savedReqId).catch(() => {});
      }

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
      subtitle="اختر الخدمة وأرفق المستندات المطلوبة لإرسال طلبك"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-gutter-lg font-body text-on-surface">
        {/* Stepper Header */}
        <div className="grid grid-cols-3 gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xs shadow-sm sm:gap-gutter-sm sm:p-gutter-sm">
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
                    if (missingDocs.length > 0) {
                      setAttemptedNext(true);
                      setStep(2);
                      setFeedback({
                        type: "error",
                        text: `أرفق المستندات المطلوبة أولاً: ${missingDocs.join("، ")}`,
                      });
                    } else if (isAnyChecking) {
                      setStep(2);
                      setFeedback({
                        type: "warning",
                        text: "انتظر لحظة حتى يكتمل الفحص الذكي التلقائي للمستندات.",
                      });
                    } else if (rejectedDocs.length > 0) {
                      setStep(2);
                      setFeedback({
                        type: "error",
                        text: `مرفوض: استبدل المستندات غير المطابقة لاسمك أولاً (${rejectedDocs.join("، ")}).`,
                      });
                    } else {
                      setStep(3);
                    }
                  }
                }}
                className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-2 py-2 text-center font-label text-[11px] leading-tight transition-colors duration-state-change sm:flex-row sm:gap-gutter-xs sm:px-gutter-sm sm:py-gutter-sm sm:text-label-lg ${
                  active
                    ? "border-primary bg-primary-tint text-on-primary-tint"
                    : passed
                    ? "border-secondary/30 bg-secondary-container/60 text-on-secondary-container"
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
                <span className="leading-snug">{s.title}</span>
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
              <p className="font-label text-label-lg">ملاحظة موظف النقابة المطلوب استكمالها:</p>
              <p className="font-body text-body-md">{adminNote}</p>
            </div>
          </div>
        )}

        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {loading ? (
          <CardsSkeletonGrid count={4} columns={2} />
        ) : (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 sm:rounded-lg sm:p-gutter-xl">
            {step === 1 && (
              <ServiceSelectStep
                services={services}
                selectedServiceId={selectedServiceId}
                onSelectService={handleSelectService}
              />
            )}

            {step === 2 && selectedService && (
              <AttachmentsStep
                selectedService={selectedService}
                requiredDocs={requiredDocs}
                missingDocs={missingDocs}
                attachedCount={attachedCount}
                getDocAttachment={getDocAttachment}
                attemptedNext={attemptedNext}
                processingDoc={processingDoc}
                checkingDocs={checkingDocs}
                aiPrechecks={aiPrechecks}
                extraAttachments={extraAttachments}
                contactPhone={contactPhone}
                deliveryMethod={deliveryMethod}
                notes={notes}
                onRequiredDocFile={handleRequiredDocFile}
                onRunAiPrecheck={handleRunAiPrecheck}
                onRemoveRequiredDoc={removeRequiredDocFile}
                onExtraFileMeta={handleExtraFileMeta}
                onRemoveExtraAttachment={removeExtraAttachment}
                onPreview={setPreviewModal}
                onContactPhoneChange={setContactPhone}
                onDeliveryMethodChange={setDeliveryMethod}
                onNotesChange={setNotes}
              />
            )}

            {step === 3 && selectedService && (
              <ReviewStep
                profile={profile}
                userEmail={user?.email}
                selectedService={selectedService}
                contactPhone={contactPhone}
                attachedCount={attachedCount}
                requiredDocsCount={requiredDocs.length}
                extraAttachmentsCount={extraAttachments.length}
                attachments={attachments}
                notes={notes}
              />
            )}

            {/* Wizard Actions */}
            <div className="mt-gutter-lg flex flex-col-reverse gap-2.5 border-t border-outline-variant pt-gutter-md sm:flex-row sm:items-center sm:justify-between sm:gap-gutter-sm">
              {step > 1 ? (
                <button
                  type="button"
                  onClick={() => {
                    setFeedback({ type: "", text: "" });
                    setStep((s) => s - 1);
                  }}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface transition-colors duration-state-change hover:bg-surface-container-low sm:min-h-10 sm:w-auto sm:rounded"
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
                  className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface-variant transition-colors duration-state-change hover:bg-surface-container-low hover:text-on-surface sm:min-h-10 sm:w-auto sm:rounded"
                >
                  إلغاء
                </button>
              )}

              <div className="flex flex-col-reverse gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-gutter-sm">
                {selectedService && editingStatus !== "needs_info" && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave("draft")}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint disabled:opacity-60 sm:min-h-10 sm:w-auto sm:rounded"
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
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-gutter-xs rounded-xl bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container sm:min-h-10 sm:w-auto sm:rounded"
                  >
                    <span>{step === 1 ? "المتابعة لرفع المستندات" : "التالي"}</span>
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      arrow_back
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSave("pending_review")}
                    className="inline-flex min-h-[46px] w-full items-center justify-center gap-gutter-xs rounded-xl bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60 sm:min-h-10 sm:w-auto sm:rounded"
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

      <ModalDialog
        open={Boolean(previewModal)}
        onClose={() => setPreviewModal(null)}
        title={previewModal?.title || "معاينة المستند"}
        subtitle={previewModal?.name || ""}
        size="lg"
        footer={
          <button
            type="button"
            onClick={() => setPreviewModal(null)}
            className="inline-flex min-h-9 items-center rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-md text-on-surface hover:bg-surface-container-low"
          >
            إغلاق المعاينة
          </button>
        }
      >
        {previewModal && (
          <div className="flex justify-center rounded-lg border border-outline-variant bg-surface-container-low p-gutter-sm">
            {previewModal.mimeType?.includes("pdf") ? (
              <iframe
                src={previewModal.url}
                title={previewModal.title}
                className="h-[60vh] w-full rounded"
              />
            ) : (
              <img
                src={previewModal.url}
                alt={previewModal.title}
                className="max-h-[65vh] w-auto rounded object-contain"
              />
            )}
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
