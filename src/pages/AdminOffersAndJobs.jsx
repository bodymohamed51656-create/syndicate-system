import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import AdminJobsTab from "../components/admin/AdminJobsTab";
import AdminOffersTab from "../components/admin/AdminOffersTab";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { useAuth } from "../context/AuthContext";
import { logAiInteraction, reviewContentWithAi } from "../services/aiService";
import { recordSystemAuditSafe } from "../services/auditService";
import { sendContentBroadcastSafe } from "../services/notificationsService";
import {
  deactivateOffersBatch,
  deleteOfferItem,
  saveOfferItem,
  setOfferStatus,
  subscribeAllOffers,
  todayIso,
} from "../services/offersService";
import {
  deleteOpportunityItem,
  saveOpportunityItem,
  setOpportunityStatus,
  subscribeOpportunities,
} from "../services/opportunitiesService";

const OFFER_CATEGORIES = [
  "طبي / مستشفى",
  "معمل / أشعة",
  "صيدلية",
  "شركات وخدمات",
  "تدريب وتعليم",
  "سياحة وضيافة",
];

const INPUT_CLS =
  "w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20";

const EMPTY_OFFER = {
  providerName: "",
  category: OFFER_CATEGORIES[0],
  discountText: "",
  offerTitle: "",
  terms: "",
  validFrom: "",
  expiresAt: "",
  contact: "",
};

const EMPTY_JOB = {
  title: "",
  type: "job",
  organization: "",
  specialization: "",
  location: "",
  requirements: "",
  deadline: "",
  applyMethod: "",
};

export default function AdminOffersAndJobs() {
  const { user, profile } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const [tab, setTab] = useState("offers");
  const [offers, setOffers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [offerForm, setOfferForm] = useState(EMPTY_OFFER);
  const [jobForm, setJobForm] = useState(EMPTY_JOB);
  const [editingOfferId, setEditingOfferId] = useState(null);
  const [editingJobId, setEditingJobId] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState({ kind: "", id: null });
  const [saving, setSaving] = useState(false);
  const [reviewingOfferAi, setReviewingOfferAi] = useState(false);
  const [offerAiReview, setOfferAiReview] = useState(null);
  const [reviewingJobAi, setReviewingJobAi] = useState(false);
  const [jobAiReview, setJobAiReview] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    let doneOffers = false;
    let doneJobs = false;
    const checkDone = () => {
      if (doneOffers && doneJobs) setLoading(false);
    };
    const u1 = subscribeAllOffers(
      (list) => {
        setOffers(list);
        doneOffers = true;
        checkDone();
      },
      () => {
        doneOffers = true;
        checkDone();
      }
    );
    const u2 = subscribeOpportunities(
      (list) => {
        setJobs(list);
        doneJobs = true;
        checkDone();
      },
      () => {
        doneJobs = true;
        checkDone();
      }
    );
    return () => {
      u1();
      u2();
    };
  }, []);

  const today = todayIso();

  const expiredActiveOfferIds = useMemo(
    () =>
      offers
        .filter((o) => o.status === "active" && o.expiresAt && o.expiresAt < today)
        .map((o) => o.id),
    [offers, today]
  );

  const handleSaveOffer = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    setSaving(true);
    try {
      const isNewOffer = !editingOfferId;
      const savedId = await saveOfferItem({ ...offerForm, createdBy: adminName }, editingOfferId);
      const notifResult = isNewOffer
        ? await sendContentBroadcastSafe("offer", offerForm, adminName)
        : null;
      await recordSystemAuditSafe({
        action: editingOfferId ? "تعديل عرض / خصم" : "إضافة عرض / خصم",
        entity: "offer",
        entityId: savedId || editingOfferId || "",
        summary: `${offerForm.providerName} — ${offerForm.offerTitle}`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setOfferForm(EMPTY_OFFER);
      setEditingOfferId(null);
      setOfferAiReview(null);
      if (notifResult && !notifResult.sent) {
        setFeedback({
          type: "warning",
          text: `تم نشر العرض، لكن تعذر إرسال الإشعار للمهندسين (${notifResult.error}).`,
        });
      } else {
        setFeedback({
          type: "success",
          text: isNewOffer
            ? "تم نشر العرض وإرسال إشعار للمهندسين بنجاح."
            : "تم حفظ تعديلات العرض بنجاح.",
        });
      }
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر حفظ العرض: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  const handleReviewOfferWithAi = async () => {
    setFeedback({ type: "", text: "" });
    if (!offerForm.providerName.trim() && !offerForm.offerTitle.trim()) {
      setFeedback({ type: "error", text: "أدخل اسم مقدم الخدمة أو طبيعة العرض أولاً للفحص الذكي." });
      return;
    }
    setReviewingOfferAi(true);
    try {
      const existingTitles = offers
        .filter((o) => o.id !== editingOfferId)
        .map((o) => `${o.providerName || ""} — ${o.offerTitle || ""}`.trim())
        .filter(Boolean);
      const result = await reviewContentWithAi({
        contentType: "عرض / خصم نقابي",
        draft: {
          title: `${offerForm.providerName.trim()} — ${offerForm.offerTitle.trim()}`,
          summary: `${offerForm.discountText.trim()} | ${offerForm.category}`,
          content: offerForm.terms.trim(),
        },
        existingTitles,
      });
      setOfferAiReview(result);
      await logAiInteraction({
        engineerId: user?.uid || "admin",
        moduleType: "content_review",
        queryInput: `${offerForm.providerName.trim()} — ${offerForm.offerTitle.trim()}`,
        aiResponse: result?.summary || "",
        meta: {
          contentType: "offer",
          duplicateRisk: result?.duplicateRisk || "low",
          clarityScore: result?.clarityScore ?? null,
        },
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الفحص الذكي: ${err.message}` });
    } finally {
      setReviewingOfferAi(false);
    }
  };

  const handleReviewJobWithAi = async () => {
    setFeedback({ type: "", text: "" });
    if (!jobForm.title.trim() && !jobForm.organization.trim()) {
      setFeedback({ type: "error", text: "أدخل عنوان الفرصة أو جهة العمل أولاً للفحص الذكي." });
      return;
    }
    setReviewingJobAi(true);
    try {
      const existingTitles = jobs
        .filter((j) => j.id !== editingJobId)
        .map((j) => `${j.title || ""} — ${j.organization || j.company || ""}`.trim())
        .filter(Boolean);
      const result = await reviewContentWithAi({
        contentType: jobForm.type === "training" ? "فرصة تدريب" : "إعلان وظيفة",
        draft: {
          title: jobForm.title.trim(),
          summary: `${jobForm.organization.trim()} | ${jobForm.specialization.trim()} | ${jobForm.location.trim()}`,
          content: jobForm.requirements.trim(),
        },
        existingTitles,
      });
      setJobAiReview(result);
      await logAiInteraction({
        engineerId: user?.uid || "admin",
        moduleType: "content_review",
        queryInput: `${jobForm.title.trim()} — ${jobForm.organization.trim()}`,
        aiResponse: result?.summary || "",
        meta: {
          contentType: "opportunity",
          duplicateRisk: result?.duplicateRisk || "low",
          clarityScore: result?.clarityScore ?? null,
        },
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الفحص الذكي: ${err.message}` });
    } finally {
      setReviewingJobAi(false);
    }
  };

  const handleStopExpired = async () => {
    try {
      await deactivateOffersBatch(expiredActiveOfferIds);
      await recordSystemAuditSafe({
        action: "إيقاف العروض المنتهية جماعياً",
        entity: "offer",
        entityId: "batch",
        summary: `تم إيقاف ${expiredActiveOfferIds.length} عرض منتهي`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setFeedback({
        type: "success",
        text: `تم إيقاف ${expiredActiveOfferIds.length} عرض منتهي الصلاحية.`,
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر إيقاف العروض المنتهية: ${err.message}` });
    }
  };

  const handleSaveJob = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    setSaving(true);
    try {
      const savedId = await saveOpportunityItem({ ...jobForm, createdBy: adminName }, editingJobId);
      await recordSystemAuditSafe({
        action: editingJobId ? "تعديل فرصة / تدريب" : "إضافة مسودة فرصة / تدريب",
        entity: "opportunity",
        entityId: savedId || editingJobId || "",
        summary: `${jobForm.title} — ${jobForm.organization}`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setFeedback({
        type: "success",
        text: editingJobId
          ? "تم تحديث الإعلان."
          : "تم حفظ الإعلان كمسودة بانتظار الاعتماد قبل ظهوره للمهندسين.",
      });
      setJobForm(EMPTY_JOB);
      setEditingJobId(null);
      setJobAiReview(null);
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر حفظ الإعلان: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  const handleSetJobStatus = async (id, status) => {
    try {
      const target = jobs.find((j) => j.id === id);
      const wasPublished = target?.status === "published";
      await setOpportunityStatus(id, status, adminName);
      let notifResult = null;
      if (status === "published" && !wasPublished && target) {
        notifResult = await sendContentBroadcastSafe("opportunity", target, adminName);
      }
      await recordSystemAuditSafe({
        action: status === "published" ? "اعتماد ونشر فرصة / تدريب" : "تحديث حالة فرصة / تدريب",
        entity: "opportunity",
        entityId: id,
        summary: target?.title || id,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      if (notifResult && !notifResult.sent) {
        setFeedback({
          type: "warning",
          text: `تم نشر الفرصة، لكن تعذر إرسال الإشعار للمهندسين (${notifResult.error}).`,
        });
      } else {
        setFeedback({
          type: "success",
          text:
            status === "published" && !wasPublished
              ? "تم نشر الفرصة وإرسال إشعار للمهندسين بنجاح."
              : "تم تحديث حالة الإعلان بنجاح.",
        });
      }
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر تحديث الحالة: ${err.message}` });
    }
  };

  const handleDeleteConfirmed = async (kind, id) => {
    try {
      if (kind === "offer") {
        const target = offers.find((o) => o.id === id);
        await deleteOfferItem(id);
        await recordSystemAuditSafe({
          action: "حذف عرض / خصم",
          entity: "offer",
          entityId: id,
          summary: target ? `${target.providerName} — ${target.offerTitle}` : id,
          actorName: adminName,
          actorUid: user?.uid || "",
        });
        if (editingOfferId === id) {
          setEditingOfferId(null);
          setOfferForm(EMPTY_OFFER);
        }
      } else {
        const target = jobs.find((j) => j.id === id);
        await deleteOpportunityItem(id);
        await recordSystemAuditSafe({
          action: "حذف فرصة / تدريب",
          entity: "opportunity",
          entityId: id,
          summary: target?.title || id,
          actorName: adminName,
          actorUid: user?.uid || "",
        });
        if (editingJobId === id) {
          setEditingJobId(null);
          setJobForm(EMPTY_JOB);
        }
      }
      setConfirmDelete({ kind: "", id: null });
      setFeedback({ type: "success", text: "تم الحذف بنجاح." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الحذف: ${err.message}` });
    }
  };

  return (
    <AppShell
      title="إدارة العروض والوظائف"
      subtitle="دليل الخصومات والتعاقدات + إعلانات الوظائف والتدريب المعتمدة"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="inline-flex flex-wrap gap-1 rounded-xl border border-outline-variant bg-surface-container-lowest p-1.5 shadow-sm">
            <button
              type="button"
              onClick={() => {
                setTab("offers");
                setFeedback({ type: "", text: "" });
              }}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-gutter-md font-label text-label-md transition-colors ${
                tab === "offers"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                local_offer
              </span>
              <span>العروض والخصومات ({offers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("jobs");
                setFeedback({ type: "", text: "" });
              }}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-gutter-md font-label text-label-md transition-colors ${
                tab === "jobs"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                work
              </span>
              <span>الوظائف والتدريب ({jobs.length})</span>
            </button>
          </div>

          {tab === "offers" && expiredActiveOfferIds.length > 0 && (
            <button
              type="button"
              onClick={handleStopExpired}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-error/35 bg-error-container px-gutter-md font-label text-label-md text-on-error-container transition-opacity hover:opacity-90"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                pause_circle
              </span>
              <span>إيقاف العروض المنتهية ({expiredActiveOfferIds.length})</span>
            </button>
          )}
        </div>

        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {tab === "offers" ? (
          <AdminOffersTab
            offers={offers}
            loading={loading}
            today={today}
            categories={OFFER_CATEGORIES}
            inputCls={INPUT_CLS}
            offerForm={offerForm}
            setOfferForm={setOfferForm}
            editingOfferId={editingOfferId}
            onCancelEdit={() => {
              setEditingOfferId(null);
              setOfferForm(EMPTY_OFFER);
              setOfferAiReview(null);
            }}
            onSaveOffer={handleSaveOffer}
            saving={saving}
            reviewingOfferAi={reviewingOfferAi}
            offerAiReview={offerAiReview}
            onReviewOfferWithAi={handleReviewOfferWithAi}
            onDismissAiReview={() => setOfferAiReview(null)}
            onToggleOfferStatus={(id, status) => setOfferStatus(id, status)}
            onEditOffer={(item) => {
              setEditingOfferId(item.id);
              setOfferForm({
                providerName: item.providerName || "",
                category: item.category || OFFER_CATEGORIES[0],
                discountText: item.discountText || "",
                offerTitle: item.offerTitle || "",
                terms: item.terms || "",
                validFrom: item.validFrom || "",
                expiresAt: item.expiresAt || "",
                contact: item.contact || "",
              });
            }}
            confirmDelete={confirmDelete}
            setConfirmDelete={setConfirmDelete}
            onDeleteConfirmed={handleDeleteConfirmed}
          />
        ) : (
          <AdminJobsTab
            jobs={jobs}
            loading={loading}
            inputCls={INPUT_CLS}
            jobForm={jobForm}
            setJobForm={setJobForm}
            editingJobId={editingJobId}
            onCancelEdit={() => {
              setEditingJobId(null);
              setJobForm(EMPTY_JOB);
              setJobAiReview(null);
            }}
            onSaveJob={handleSaveJob}
            saving={saving}
            reviewingJobAi={reviewingJobAi}
            jobAiReview={jobAiReview}
            onReviewJobWithAi={handleReviewJobWithAi}
            onDismissAiReview={() => setJobAiReview(null)}
            onSetJobStatus={handleSetJobStatus}
            onEditJob={(item) => {
              setEditingJobId(item.id);
              setJobForm({
                title: item.title || "",
                type: item.type === "training" ? "training" : "job",
                organization: item.organization || item.company || "",
                specialization: item.specialization || item.track || "",
                location: item.location || "",
                requirements: item.requirements || "",
                deadline: item.deadline || "",
                applyMethod: item.applyMethod || item.applyUrl || "",
              });
            }}
            confirmDelete={confirmDelete}
            setConfirmDelete={setConfirmDelete}
            onDeleteConfirmed={handleDeleteConfirmed}
          />
        )}
      </div>
    </AppShell>
  );
}
