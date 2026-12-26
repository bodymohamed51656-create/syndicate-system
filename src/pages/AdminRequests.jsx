import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
import { useAuth } from "../context/AuthContext";
import { getRequestAttachments } from "../services/attachmentsService";
import { recordSystemAuditSafe } from "../services/auditService";
import { issueCertificateForFreeRequest } from "../services/certificatesService";
import { sendNotification } from "../services/notificationsService";
import {
  REQUEST_STATUS_META,
  adminDecideRequest,
  subscribeAllRequests,
} from "../services/requestsService";

const AI_REC_META = {
  pass: {
    label: "فحص مبدئي: مقبول ظاهرياً",
    cls: "border-secondary/30 bg-secondary-container/70 text-on-secondary-container",
    icon: "verified",
  },
  reupload: {
    label: "فحص مبدئي: يُنصح بإعادة الرفع",
    cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
    icon: "warning",
  },
  manual_review: {
    label: "فحص مبدئي: يتطلب مراجعة دقيقة",
    cls: "border-primary/25 bg-primary-tint text-on-primary-tint",
    icon: "fact_check",
  },
  reject: {
    label: "فحص مبدئي: مرفوض — عدم تطابق الاسم",
    cls: "border-error/45 bg-error-container text-on-error-container",
    icon: "cancel",
  },
};

export default function AdminRequests() {
  const { user, profile } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const actionLockRef = useRef(false);
  const detailSectionRef = useRef(null);
  const listSectionRef = useRef(null);

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("pending_review");
  const [queryText, setQueryText] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [adminNote, setAdminNote] = useState("");
  const [activateSub, setActivateSub] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [previewState, setPreviewState] = useState({ reqId: null, list: [], loading: false });
  const [previewModal, setPreviewModal] = useState(null);

  useEffect(() => {
    const unsub = subscribeAllRequests(
      (list) => {
        setRequests(list.filter((r) => r.status !== "draft"));
        setLoading(false);
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل الطلبات: ${err.message}` });
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!selectedId) return undefined;
    let mounted = true;
    getRequestAttachments(selectedId)
      .then((list) => {
        if (mounted) setPreviewState({ reqId: selectedId, list, loading: false });
      })
      .catch(() => {
        if (mounted) setPreviewState({ reqId: selectedId, list: [], loading: false });
      });
    return () => {
      mounted = false;
    };
  }, [selectedId]);

  const previews = useMemo(
    () => (previewState.reqId === selectedId ? previewState.list : []),
    [previewState, selectedId]
  );
  const loadingPreviews = Boolean(selectedId) && previewState.reqId !== selectedId;

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return requests.filter((r) => {
      const stOk = statusFilter === "all" || r.status === statusFilter;
      const textOk =
        !q ||
        (r.engineerName || "").toLowerCase().includes(q) ||
        (r.syndicateId || "").toLowerCase().includes(q) ||
        (r.serviceTitle || "").toLowerCase().includes(q) ||
        (r.referenceCode || "").toLowerCase().includes(q);
      return stOk && textOk;
    });
  }, [requests, statusFilter, queryText]);

  const selected = useMemo(
    () => requests.find((r) => r.id === selectedId) || null,
    [requests, selectedId]
  );

  const previewMap = useMemo(() => {
    const byDoc = new Map();
    const byName = new Map();
    previews.forEach((p) => {
      if (p.docName) byDoc.set(p.docName, p);
      if (p.name) byName.set(p.name, p);
    });
    return { byDoc, byName };
  }, [previews]);

  const findPreview = (att) => {
    if (!att) return null;
    if (att.previewUrl) return att;
    if (att.docName && previewMap.byDoc.has(att.docName)) {
      return previewMap.byDoc.get(att.docName);
    }
    if (att.name && previewMap.byName.has(att.name)) {
      return previewMap.byName.get(att.name);
    }
    return null;
  };

  const selectRequest = (req) => {
    setSelectedId(req.id);
    setAdminNote(req.adminNote || "");
    setActivateSub(
      (req.serviceTitle || "").includes("تجديد") || (req.serviceTitle || "").includes("كارنيه")
    );
    setFeedback({ type: "", text: "" });
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      window.setTimeout(() => {
        detailSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 60);
    }
  };

  const notifySafe = async (engineerId, title, body, link = "/engineer/requests", type = "request") => {
    if (!engineerId) return;
    try {
      await sendNotification({
        title,
        body,
        type,
        link,
        target: engineerId,
        createdBy: adminName,
      });
    } catch (err) {
      console.error("Notification skipped:", err);
    }
  };

  const handleDecision = async (newStatus) => {
    if (!selected || selected.status !== "pending_review" || actionLockRef.current) return;

    if ((newStatus === "needs_info" || newStatus === "rejected") && !adminNote.trim()) {
      setFeedback({
        type: "error",
        text: "اكتب سبب الرفض أو البيانات المطلوب استكمالها في خانة الملاحظات أولاً.",
      });
      return;
    }

    actionLockRef.current = true;
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      await adminDecideRequest({
        reqId: selected.id,
        newStatus,
        adminNote,
        adminName,
      });

      const titleMap = {
        awaiting_payment: `تم اعتماد طلبك مبدئياً: ${selected.serviceTitle}`,
        needs_info: `مطلوب استكمال بيانات: ${selected.serviceTitle}`,
        rejected: `تحديث بخصوص طلبك: ${selected.serviceTitle}`,
      };
      const bodyMap = {
        awaiting_payment: "يمكنك الآن الدخول إلى «طلباتي» وحجز موعد الخزينة واستلام رقم الدور.",
        needs_info: adminNote.trim(),
        rejected: adminNote.trim(),
      };
      const linkMap = {
        awaiting_payment: "/engineer/requests",
        needs_info: `/engineer/new?edit=${selected.id}`,
        rejected: "/engineer/requests",
      };

      if (titleMap[newStatus]) {
        await notifySafe(
          selected.engineerId,
          titleMap[newStatus],
          bodyMap[newStatus],
          linkMap[newStatus]
        );
      }

      await recordSystemAuditSafe({
        action:
          newStatus === "awaiting_payment"
            ? "اعتماد مبدئي وإحالة للخزينة"
            : newStatus === "needs_info"
            ? "طلب استكمال بيانات"
            : "رفض طلب",
        entity: "request",
        entityId: selected.id,
        summary: `${selected.referenceCode || selected.id.slice(-6).toUpperCase()} — ${selected.serviceTitle} (${selected.engineerName})`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });

      setFeedback({
        type: "success",
        text: "تم تسجيل القرار وقفل خيارات التعديل على هذا الطلب وتوثيقه في سجل الإجراءات.",
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر تحديث حالة الطلب: ${err.message}` });
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  const handleIssueFree = async () => {
    if (!selected || selected.status !== "pending_review" || actionLockRef.current) return;

    actionLockRef.current = true;
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const { certCode } = await issueCertificateForFreeRequest({
        request: selected,
        adminName,
        adminNote,
        activateSubscription: activateSub,
      });

      await notifySafe(
        selected.engineerId,
        `تمت الموافقة على طلبك: ${selected.serviceTitle}`,
        `تم اعتماد الطلب المجاني مباشرة بدون خزينة — كود التوثيق: ${certCode}.`,
        "/engineer/requests"
      );

      await recordSystemAuditSafe({
        action: "اعتماد وموافقة فورية (خدمة مجانية)",
        entity: "certificate",
        entityId: certCode,
        summary: `${selected.serviceTitle} — ${selected.engineerName} (${certCode})`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });

      setFeedback({
        type: "success",
        text: `تمت الموافقة واعتماد الطلب المجاني مباشرة بدون خزينة — كود التوثيق: ${certCode}`,
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر إصدار الشهادة: ${err.message}` });
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  const hasLegacyMissingFiles =
    selected &&
    Array.isArray(selected.checkedDocs) &&
    selected.checkedDocs.length > 0 &&
    (!Array.isArray(selected.attachments) || selected.attachments.length === 0);

  const aiRecMeta = selected?.aiPrecheck
    ? AI_REC_META[selected.aiPrecheck.recommendation] || AI_REC_META.manual_review
    : null;

  return (
    <AppShell
      title="مراجعة الطلبات"
      subtitle="معاينة المرفقات والفحص الذكي واتخاذ قرار موثّق لكل دورة مراجعة"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        {/* Filters */}
        <div className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <span
              className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-title-md text-outline"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث باسم المهندس، رقم القيد، الخدمة، أو كود الطلب..."
              className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="scrollbar-none flex flex-nowrap gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:pb-0">
            {[
              { value: "pending_review", label: "بانتظار المراجعة" },
              { value: "needs_info", label: "استكمال" },
              { value: "awaiting_payment", label: "للخزينة" },
              { value: "rejected", label: "مرفوضة" },
              { value: "issued", label: "صادرة" },
              { value: "all", label: `الكل (${requests.length})` },
            ].map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setStatusFilter(s.value)}
                className={`min-h-[36px] shrink-0 rounded-lg border px-gutter-sm py-1.5 font-label text-label-md transition-colors duration-state-change ${
                  statusFilter === s.value
                    ? "border-primary bg-primary-tint text-on-primary-tint"
                    : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-gutter-lg lg:grid-cols-12">
          {/* Requests Queue */}
          <section ref={listSectionRef} className="flex flex-col gap-gutter-sm scroll-mt-20 lg:col-span-5">
            {loading ? (
              <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-16 shadow-sm">
                <span
                  className="material-symbols-outlined animate-spin text-headline-md text-primary"
                  aria-hidden="true"
                >
                  progress_activity
                </span>
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
                لا توجد طلبات في هذا التصنيف حالياً.
              </div>
            ) : (
              filtered.map((req) => {
                const st = REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.pending_review;
                const active = selectedId === req.id;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => selectRequest(req)}
                    className={`w-full rounded-xl border p-gutter-md text-right transition-colors duration-state-change shadow-sm ${
                      active
                        ? "border-primary bg-primary-tint/50"
                        : "border-outline-variant bg-surface-container-lowest hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        dir="ltr"
                        className="tabular-nums font-mono text-mono-md font-bold text-on-surface-variant"
                      >
                        {req.referenceCode || req.id.slice(-6).toUpperCase()}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 font-label text-label-sm ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <h3 className="mt-gutter-xs font-title text-title-md text-on-surface">
                      {req.serviceTitle}
                    </h3>
                    <p className="mt-0.5 font-body text-body-md text-on-surface-variant">
                      {req.engineerName} — قيد: {req.syndicateId || "—"}
                    </p>
                    <div className="mt-gutter-xs flex items-center justify-between gap-2 font-label text-label-md text-on-surface-variant">
                      <span>
                        {req.fee > 0 ? `${req.fee} جنيه` : "مجانية"} —{" "}
                        <span dir="ltr" className="tabular-nums inline-block">
                          {(req.updatedAt || req.createdAt || "").slice(0, 10)}
                        </span>
                      </span>
                      {req.aiPrecheck && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-surface-container px-2 py-0.5 text-[10px] font-bold text-primary">
                          <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                            auto_awesome
                          </span>
                          مفحوص ذكياً
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </section>

          {/* Review & Audit Log Panel */}
          <section ref={detailSectionRef} className="scroll-mt-20 lg:col-span-7">
            {!selected ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm sm:min-h-[320px]">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-tint text-primary">
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    assignment
                  </span>
                </div>
                <p className="mt-gutter-md font-headline text-title-md text-on-surface">
                  اختر طلباً لمراجعته واتخاذ القرار
                </p>
                <p className="mt-gutter-xs max-w-sm font-body text-body-md text-on-surface-variant">
                  كل قرار يُنفَّذ بعملية ذرّية آمنة ويُسجل تلقائياً باسم الموظف وتاريخه داخل سجل الإجراءات.
                </p>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm sm:p-gutter-lg">
                <button
                  type="button"
                  onClick={() =>
                    listSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
                  }
                  className="inline-flex w-fit items-center gap-1 rounded-lg bg-surface-container-low px-3 py-1.5 font-label text-xs font-semibold text-primary lg:hidden"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    arrow_upward
                  </span>
                  <span>العودة إلى قائمة الطلبات</span>
                </button>
                <div className="flex flex-wrap items-start justify-between gap-gutter-sm border-b border-outline-variant pb-gutter-md">
                  <div>
                    <div className="flex flex-wrap items-center gap-gutter-xs">
                      <span
                        dir="ltr"
                        className="tabular-nums rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-mono text-mono-md font-bold text-on-surface"
                      >
                        {selected.referenceCode || selected.id.slice(-6).toUpperCase()}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                          (REQUEST_STATUS_META[selected.status] || REQUEST_STATUS_META.pending_review)
                            .cls
                        }`}
                      >
                        {
                          (REQUEST_STATUS_META[selected.status] || REQUEST_STATUS_META.pending_review)
                            .label
                        }
                      </span>
                    </div>
                    <h2 className="mt-gutter-xs font-headline text-headline-sm text-on-surface">
                      {selected.serviceTitle}
                    </h2>
                    <p className="mt-0.5 font-body text-body-md text-on-surface-variant">
                      {selected.engineerName} — قيد: {selected.syndicateId || "—"} —{" "}
                      {selected.division || "—"} ({selected.branch || "—"})
                    </p>
                  </div>
                  <span className="tabular-nums rounded-md border border-primary/25 bg-primary-tint px-gutter-md py-1.5 font-label text-label-lg text-on-primary-tint">
                    {selected.fee > 0 ? `${selected.fee} جنيه` : "مجانية"}
                  </span>
                </div>

                {/* Engineer Details & Attachments */}
                <div className="grid gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low/60 p-gutter-md font-body text-body-md sm:grid-cols-2">
                  <div>
                    <p className="font-label text-label-md text-on-surface-variant">رقم التواصل</p>
                    <p dir="ltr" className="tabular-nums mt-0.5 text-right font-title text-body-md text-on-surface">
                      {selected.contactPhone || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="font-label text-label-md text-on-surface-variant">المستندات المؤكّدة</p>
                    <p className="mt-0.5 font-title text-body-md text-on-surface">
                      {selected.checkedDocs?.length
                        ? selected.checkedDocs.join("، ")
                        : "لا توجد بنود محددة"}
                    </p>
                  </div>

                  {hasLegacyMissingFiles && (
                    <div className="sm:col-span-2">
                      <FeedbackBanner
                        type="warning"
                        message="تنبيه: هذا طلب قديم تم تحديد مستنداته قبل تفعيل إلزامية الإرفاق ولا توجد به ملفات مرفقة — يُنصح بطلب استكمال بيانات."
                      />
                    </div>
                  )}

                  {selected.attachments?.length > 0 && (
                    <div className="sm:col-span-2">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <p className="font-label text-label-md text-on-surface-variant">
                          المرفقات المقدّمة
                        </p>
                        {loadingPreviews && (
                          <span className="inline-flex items-center gap-1 font-label text-label-sm text-primary">
                            <span className="material-symbols-outlined animate-spin text-sm" aria-hidden="true">
                              progress_activity
                            </span>
                            جارٍ جلب المعاينات...
                          </span>
                        )}
                      </div>
                      <ul className="flex flex-col gap-gutter-xs">
                        {selected.attachments.map((f, i) => {
                          const preview = findPreview(f);
                          const canPreview = Boolean(preview?.previewUrl);
                          return (
                            <li
                              key={`${f.docName || "extra"}-${f.name}-${i}`}
                              className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-gutter-sm"
                            >
                              <div className="flex min-w-0 items-center gap-gutter-sm">
                                {canPreview ? (
                                  <img
                                    src={preview.previewUrl}
                                    alt={f.docName || f.name}
                                    className="h-10 w-10 shrink-0 rounded border border-outline-variant object-cover"
                                  />
                                ) : (
                                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-container-low text-on-surface-variant">
                                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                      description
                                    </span>
                                  </span>
                                )}
                                <div className="flex min-w-0 flex-col">
                                  <span className="truncate font-label text-label-lg text-on-surface">
                                    {f.docName || "مرفق إضافي"}
                                  </span>
                                  <span className="truncate font-mono text-[11px] text-on-surface-variant">
                                    {f.name} • {f.sizeKb} KB
                                  </span>
                                </div>
                              </div>

                              {canPreview ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewModal({
                                      title: f.docName || f.name,
                                      name: f.name,
                                      url: preview.previewUrl,
                                      mimeType: preview.mimeType || f.type || "image/jpeg",
                                    })
                                  }
                                  className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-md border border-primary/30 bg-primary-tint px-gutter-sm font-label text-label-md text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary"
                                >
                                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                    visibility
                                  </span>
                                  <span>معاينة المستند</span>
                                </button>
                              ) : (
                                <span className="rounded-full bg-surface-container px-2.5 py-0.5 font-label text-label-sm text-on-surface-variant">
                                  بيانات ملف فقط
                                </span>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {selected.notes && (
                    <div className="sm:col-span-2">
                      <p className="font-label text-label-md text-on-surface-variant">ملاحظات المهندس</p>
                      <p className="mt-0.5 whitespace-pre-line font-body text-body-md text-on-surface">
                        {selected.notes}
                      </p>
                    </div>
                  )}
                </div>

                {/* Advisory AI Pre-check Summary Card */}
                {selected.aiPrecheck && aiRecMeta && (
                  <div className={`rounded-lg border p-gutter-md ${aiRecMeta.cls}`}>
                    <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                      <span className="inline-flex items-center gap-1.5 font-title text-label-lg">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          {aiRecMeta.icon}
                        </span>
                        {aiRecMeta.label}
                      </span>
                      <span className="rounded-full bg-surface-container-lowest/75 px-2.5 py-0.5 font-label text-label-sm text-on-surface">
                        مساعد استرشادي — القرار بشري
                      </span>
                    </div>
                    {selected.aiPrecheck.summary && (
                      <p className="mt-gutter-xs font-body text-body-md leading-relaxed">
                        {selected.aiPrecheck.summary}
                      </p>
                    )}
                    {Array.isArray(selected.aiPrecheck.issues) && selected.aiPrecheck.issues.length > 0 && (
                      <ul className="mt-gutter-xs list-inside list-disc space-y-0.5 font-label text-label-md">
                        {selected.aiPrecheck.issues.map((issue, idx) => (
                          <li key={idx}>{issue}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}

                <FeedbackBanner
                  type={feedback.type || "info"}
                  message={feedback.text}
                  onDismiss={() => setFeedback({ type: "", text: "" })}
                />

                {/* Decision Area: ONLY active when pending_review */}
                {selected.status === "pending_review" ? (
                  <div className="flex flex-col gap-gutter-sm border-t border-outline-variant pt-gutter-md">
                    <div>
                      <label
                        htmlFor="admin-req-note"
                        className="mb-1 block font-label text-label-lg text-on-surface"
                      >
                        ملاحظات موظف النقابة (تظهر للمهندس — إجبارية عند الاستكمال أو الرفض)
                      </label>
                      <textarea
                        id="admin-req-note"
                        rows={3}
                        value={adminNote}
                        onChange={(e) => setAdminNote(e.target.value)}
                        placeholder="مثال: يرجى إرفاق صورة واضحة للبطاقة السارية، أو التوجه للخزينة لسداد الرسوم..."
                        className="w-full resize-none rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
                      />
                    </div>

                    {Number(selected.fee || 0) === 0 && (
                      <label className="flex cursor-pointer items-center gap-2 font-label text-label-md text-on-surface">
                        <input
                          type="checkbox"
                          checked={activateSub}
                          onChange={(e) => setActivateSub(e.target.checked)}
                          className="h-4 w-4 rounded border-outline-variant accent-secondary"
                        />
                        تفعيل اشتراك المهندس وتحديث رمز الكارنيه الرقمي تلقائياً عند الإصدار
                      </label>
                    )}

                    <div className="flex flex-wrap gap-gutter-sm">
                      {Number(selected.fee || 0) > 0 ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDecision("awaiting_payment")}
                          className="inline-flex min-h-10 items-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            check_circle
                          </span>
                          <span>اعتماد مبدئي وإحالة للخزينة</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleIssueFree}
                          className="inline-flex min-h-10 items-center gap-gutter-xs rounded-md bg-secondary px-gutter-md font-label text-label-lg text-on-secondary transition-opacity hover:opacity-95 disabled:opacity-60"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            verified
                          </span>
                          <span>موافقة واعتماد الطلب فوراً (بدون خزينة)</span>
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDecision("needs_info")}
                        className="inline-flex min-h-10 items-center gap-gutter-xs rounded-md border border-tertiary/40 bg-tertiary-container px-gutter-md font-label text-label-lg text-on-tertiary-container transition-opacity hover:opacity-90 disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          reply
                        </span>
                        <span>طلب استكمال بيانات</span>
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDecision("rejected")}
                        className="inline-flex min-h-10 items-center gap-gutter-xs rounded-md border border-error/40 bg-error-container px-gutter-md font-label text-label-lg text-on-error-container transition-opacity hover:opacity-90 disabled:opacity-60"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          cancel
                        </span>
                        <span>رفض الطلب</span>
                      </button>
                    </div>
                  </div>
                ) : selected.status === "issued" && selected.certCode ? (
                  <div className="flex flex-wrap items-center justify-between gap-gutter-sm rounded-lg border border-secondary/30 bg-secondary-container/70 p-gutter-md font-label text-label-md text-on-secondary-container">
                    <span className="inline-flex items-center gap-1.5 font-bold">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        qr_code_2
                      </span>
                      تم الإصدار وإغلاق الطلب — كود:{" "}
                      <span dir="ltr" className="font-mono">
                        {selected.certCode}
                      </span>
                    </span>
                    <Link
                      to={`/verify/${encodeURIComponent(selected.certCode)}`}
                      className="inline-flex items-center gap-1 font-bold underline underline-offset-4"
                    >
                      عرض صفحة التحقق
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        open_in_new
                      </span>
                    </Link>
                  </div>
                ) : (
                  <div
                    className={`rounded-lg border p-gutter-md font-body text-body-md ${
                      selected.status === "awaiting_payment"
                        ? "border-primary/25 bg-primary-tint text-on-primary-tint"
                        : selected.status === "needs_info"
                        ? "border-tertiary/30 bg-tertiary-container text-on-tertiary-container"
                        : "border-error/30 bg-error-container text-on-error-container"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
                      <div className="flex items-start gap-gutter-xs">
                        <span className="material-symbols-outlined mt-0.5 shrink-0 text-title-md" aria-hidden="true">
                          lock
                        </span>
                        <div>
                          <p className="font-title text-label-lg">
                            {selected.status === "awaiting_payment"
                              ? "القرار مقفول: تم اعتماد الطلب مبدئياً وإحالته للخزينة"
                              : selected.status === "needs_info"
                              ? "القرار مقفول: تم إرسال طلب استكمال بيانات للمهندس"
                              : "القرار مقفول: تم رفض الطلب نهائياً"}
                          </p>
                          <p className="mt-1 leading-relaxed">
                            {selected.status === "awaiting_payment"
                              ? "لا يمكن تغيير قرار المراجعة بعد الإحالة للخزينة. تابِع السداد وإصدار الشهادة من شاشة مواعيد الخزينة."
                              : selected.status === "needs_info"
                              ? "تبقى الخيارات مقفولة حتى يقوم المهندس بتعديل الطلب وإعادة إرساله للمراجعة مرة أخرى."
                              : "تم إغلاق هذا الطلب وإخطار المهندس بالسبب."}
                          </p>
                          {selected.adminNote && (
                            <p className="mt-gutter-xs rounded bg-surface-container-lowest/75 px-gutter-sm py-1 font-label text-label-md text-on-surface">
                              الملاحظة المسجلة: {selected.adminNote}
                            </p>
                          )}
                          {selected.reviewedBy && (
                            <p className="tabular-nums mt-1 font-label text-label-sm opacity-85">
                              بواسطة: {selected.reviewedBy}
                              {selected.reviewedAt
                                ? ` — ${selected.reviewedAt.replace("T", " ").slice(0, 16)}`
                                : ""}
                            </p>
                          )}
                        </div>
                      </div>

                      {selected.status === "awaiting_payment" && (
                        <Link
                          to="/admin/treasury"
                          className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-md bg-primary px-gutter-md font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-primary-container"
                        >
                          <span>الانتقال للخزينة</span>
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            arrow_back
                          </span>
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                {/* Audit Log Timeline */}
                <div className="border-t border-outline-variant pt-gutter-md">
                  <h3 className="flex items-center gap-1.5 font-headline text-title-md text-on-surface">
                    <span className="material-symbols-outlined text-title-md text-on-surface-variant" aria-hidden="true">
                      history
                    </span>
                    سجل الإجراءات الموثّق (Audit Log)
                  </h3>
                  {!selected.auditLog?.length ? (
                    <p className="mt-gutter-xs font-label text-label-md text-on-surface-variant">
                      لا توجد إجراءات مسجلة بعد.
                    </p>
                  ) : (
                    <ol className="mt-gutter-sm flex flex-col gap-gutter-sm border-r-2 border-outline-variant pr-gutter-md">
                      {selected.auditLog.map((entry, idx) => (
                        <li key={`${entry.at}-${idx}`} className="font-body text-body-md">
                          <p className="font-title text-label-lg text-on-surface">{entry.action}</p>
                          <p className="tabular-nums font-label text-label-sm text-on-surface-variant">
                            بواسطة: {entry.by || "النظام"} — {(entry.at || "").replace("T", " ").slice(0, 16)}
                          </p>
                          {entry.note && (
                            <p className="mt-0.5 font-body text-body-md text-on-surface-variant">
                              {entry.note}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Attachment Preview Modal */}
      <ModalDialog
        open={Boolean(previewModal)}
        onClose={() => setPreviewModal(null)}
        title={previewModal?.title || "معاينة المستند"}
        subtitle={previewModal?.name || ""}
        size="lg"
        footer={
          previewModal && (
            <>
              <a
                href={previewModal.url}
                download={previewModal.name || "attachment.jpg"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-9 items-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-primary-container"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  download
                </span>
                <span>تنزيل المرفق</span>
              </a>
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="inline-flex min-h-9 items-center rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                إغلاق
              </button>
            </>
          )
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