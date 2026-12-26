import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AppShell from "../components/AppShell";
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
import {
  compressImageFile,
  uploadToCloudinaryIfConfigured,
} from "../utils/imageCompress";
import { toSafeAttachmentKey } from "../utils/validation";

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

const AI_REC_META = {
  pass: {
    label: "مقبول ظاهرياً",
    cls: "border-secondary/30 bg-secondary-container/70 text-on-secondary-container",
    icon: "verified",
  },
  reupload: {
    label: "يُنصح بإعادة التصوير",
    cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
    icon: "warning",
  },
  manual_review: {
    label: "يتطلب مراجعة دقيقة",
    cls: "border-primary/25 bg-primary-tint text-on-primary-tint",
    icon: "fact_check",
  },
  reject: {
    label: "مرفوض — عدم تطابق الاسم",
    cls: "border-error/45 bg-error-container text-on-error-container",
    icon: "cancel",
  },
};

function buildAggregatePrecheck(prechecksByDoc) {
  const entries = Object.entries(prechecksByDoc || {}).filter(([, val]) => val && typeof val === "object");
  if (entries.length === 0) return null;

  const hasReject = entries.some(
    ([, val]) => val.recommendation === "reject" || val.nameMatch === "mismatch"
  );
  const hasReupload = entries.some(([, val]) => val.recommendation === "reupload");
  const hasManual = entries.some(([, val]) => val.recommendation === "manual_review");
  const recommendation = hasReject
    ? "reject"
    : hasReupload
    ? "reupload"
    : hasManual
    ? "manual_review"
    : "pass";

  const issues = [];
  const summaryParts = [];
  const docPrechecks = {};
  entries.forEach(([docName, val]) => {
    docPrechecks[docName] = {
      isClear: val.isClear !== false,
      looksLikeRequestedDoc: val.looksLikeRequestedDoc !== false,
      extractedName: String(val.extractedName || "").trim(),
      nameMatch: val.nameMatch || "not_applicable",
      confidence: val.confidence || "medium",
      recommendation: val.recommendation || "manual_review",
      issues: Array.isArray(val.issues) ? val.issues.slice(0, 6) : [],
      summary: String(val.summary || "").trim(),
    };
    if (val.summary) summaryParts.push(`${docName}: ${val.summary}`);
    if (Array.isArray(val.issues)) {
      val.issues.forEach((issue) => {
        if (issue) issues.push(`${docName}: ${issue}`);
      });
    }
  });

  return {
    isClear: entries.every(([, val]) => val.isClear !== false),
    looksLikeRequestedDoc: entries.every(([, val]) => val.looksLikeRequestedDoc !== false),
    nameMismatch: hasReject,
    confidence: hasReject || hasReupload ? "low" : hasManual ? "medium" : "high",
    recommendation,
    issues: issues.slice(0, 8),
    summary: summaryParts.join(" | ").slice(0, 600),
    docPrechecks,
    checkedDocsCount: entries.length,
    checkedAt: new Date().toISOString(),
  };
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
            const base64 = previewUrl.startsWith("data:")
              ? previewUrl.split(",")[1] || ""
              : "";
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

        // Re-check any loaded required image attachment that does not have a saved precheck result yet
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
      let meta = {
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

      // تشغيل الفحص الذكي ومطابقة الاسم تلقائياً فور رفع الصورة
      if (meta.base64) {
        handleRunAiPrecheck(docName, meta);
      }
    } catch (err) {
      setFeedback({ type: "error", text: err?.message || "تعذر تجهيز الملف المختار." });
    } finally {
      setProcessingDoc("");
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
      subtitle="معالج إلكتروني من 3 خطوات مع التحقق الإلزامي من المرفقات"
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
              <p className="font-label text-label-lg">
                ملاحظة موظف النقابة المطلوب استكمالها:
              </p>
              <p className="font-body text-body-md">{adminNote}</p>
            </div>
          </div>
        )}

        {/* Feedback Banner */}
        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {loading ? (
          <CardsSkeletonGrid count={4} columns={2} />
        ) : (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 sm:rounded-lg sm:p-gutter-xl">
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
                              setAiPrechecks({});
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
                        const isProcessing = processingDoc === docName;
                        const isChecking = Boolean(checkingDocs[docName]);
                        const aiResult = aiPrechecks[docName];
                        const isAiRejected = Boolean(
                          aiResult &&
                            (aiResult.recommendation === "reject" ||
                              aiResult.nameMatch === "mismatch")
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
                                      setPreviewModal({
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
                                      {isProcessing
                                        ? "جارٍ الضغط..."
                                        : fileMeta
                                        ? "تم الإرفاق"
                                        : "مطلوب"}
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
                                      setPreviewModal({
                                        title: docName,
                                        name: fileMeta.name,
                                        url: fileMeta.previewUrl,
                                        mimeType: fileMeta.mimeType || "image/jpeg",
                                      })
                                    }
                                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-md text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint sm:min-h-9 sm:flex-initial sm:rounded-md"
                                  >
                                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                      visibility
                                    </span>
                                    <span>معاينة</span>
                                  </button>
                                )}

                                {fileMeta?.base64 && !isChecking && (
                                  <button
                                    type="button"
                                    disabled={isProcessing}
                                    onClick={() => handleRunAiPrecheck(docName)}
                                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1 rounded-lg border border-primary/30 bg-primary-tint px-gutter-sm font-label text-label-md text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary disabled:opacity-60 sm:min-h-9 sm:flex-initial sm:rounded-md"
                                  >
                                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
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
                                    onChange={(e) => handleRequiredDocFile(docName, e)}
                                    className="sr-only"
                                  />
                                </label>

                                {fileMeta && (
                                  <button
                                    type="button"
                                    onClick={() => removeRequiredDocFile(docName)}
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
                                <span>
                                  جارٍ الفحص الذكي التلقائي للمستند ومطابقة الاسم مع حسابك...
                                </span>
                              </div>
                            )}

                            {!isChecking && aiResult && aiMeta && (
                              <div className={`rounded-md border p-gutter-sm ${aiMeta.cls}`}>
                                <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                                  <span className="inline-flex items-center gap-1 font-title text-label-md">
                                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                      {aiMeta.icon}
                                    </span>
                                    نتيجة الفحص الذكي: {aiMeta.label}
                                  </span>
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    {aiResult.nameMatch === "match" && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-secondary px-2 py-0.5 font-label text-[10px] text-on-secondary">
                                        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                                          how_to_reg
                                        </span>
                                        الاسم مطابق للحساب
                                      </span>
                                    )}
                                    {aiResult.nameMatch === "mismatch" && (
                                      <span className="inline-flex items-center gap-1 rounded-full bg-error px-2 py-0.5 font-label text-[10px] text-on-error">
                                        <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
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
                      للتوافق مع خطة Firebase Spark المجانية تُضغط الصور تلقائياً داخل المتصفح وتُحفظ
                      في مسار منفصل للمعاينة السريعة عند المراجعة. استخدم مستندات تجريبية فقط أثناء
                      فترة المسابقة.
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

            {/* Wizard Actions (Thumb-friendly stacked on mobile) */}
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