import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import AiReviewCard from "../components/ui/AiReviewCard";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { useAuth } from "../context/AuthContext";
import { logAiInteraction, reviewContentWithAi } from "../services/aiService";
import { recordSystemAuditSafe } from "../services/auditService";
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
      const savedId = await saveOfferItem({ ...offerForm, createdBy: adminName }, editingOfferId);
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
      setFeedback({ type: "success", text: "تم حفظ العرض بنجاح." });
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
          <div className="grid gap-gutter-lg lg:grid-cols-12">
            {/* Offer Form */}
            <section className="lg:col-span-5">
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-gutter-xs font-headline text-title-md text-on-surface">
                    <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                      add_circle
                    </span>
                    <span>{editingOfferId ? "تعديل عرض" : "إضافة عرض أو خصم جديد"}</span>
                  </h2>
                  {editingOfferId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingOfferId(null);
                        setOfferForm(EMPTY_OFFER);
                        setOfferAiReview(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-outline-variant px-2 py-1 font-label text-label-sm text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        close
                      </span>
                      <span>إلغاء</span>
                    </button>
                  )}
                </div>

                <form onSubmit={handleSaveOffer} className="mt-gutter-md flex flex-col gap-gutter-sm">
                  <div>
                    <label className="mb-1 block font-label text-label-md text-on-surface">
                      اسم مقدم الخدمة
                    </label>
                    <input
                      type="text"
                      required
                      value={offerForm.providerName}
                      onChange={(e) => setOfferForm((f) => ({ ...f, providerName: e.target.value }))}
                      placeholder="مثال: معامل المختبر — فرع دمنهور"
                      className={INPUT_CLS}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <div>
                      <label className="mb-1 block font-label text-label-md text-on-surface">
                        التصنيف
                      </label>
                      <select
                        value={offerForm.category}
                        onChange={(e) => setOfferForm((f) => ({ ...f, category: e.target.value }))}
                        className={INPUT_CLS}
                      >
                        {OFFER_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-label text-label-md text-on-surface">
                        نسبة / قيمة الخصم
                      </label>
                      <input
                        type="text"
                        required
                        value={offerForm.discountText}
                        onChange={(e) => setOfferForm((f) => ({ ...f, discountText: e.target.value }))}
                        placeholder="خصم 20%"
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-label text-label-md text-on-surface">
                      طبيعة العرض
                    </label>
                    <input
                      type="text"
                      required
                      value={offerForm.offerTitle}
                      onChange={(e) => setOfferForm((f) => ({ ...f, offerTitle: e.target.value }))}
                      placeholder="خصم على جميع التحاليل والأشعة للمهندس وأسرته"
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-label text-label-md text-on-surface">
                      شروط الاستفادة
                    </label>
                    <textarea
                      rows={2}
                      value={offerForm.terms}
                      onChange={(e) => setOfferForm((f) => ({ ...f, terms: e.target.value }))}
                      placeholder="إبراز كارنيه النقابة الساري..."
                      className={`${INPUT_CLS} resize-none`}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <div>
                      <label className="mb-1 block font-label text-label-md text-on-surface">
                        سارٍ من
                      </label>
                      <input
                        type="date"
                        value={offerForm.validFrom}
                        onChange={(e) => setOfferForm((f) => ({ ...f, validFrom: e.target.value }))}
                        className={`${INPUT_CLS} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-label text-label-md text-on-surface">
                        سارٍ حتى
                      </label>
                      <input
                        type="date"
                        value={offerForm.expiresAt}
                        onChange={(e) => setOfferForm((f) => ({ ...f, expiresAt: e.target.value }))}
                        className={`${INPUT_CLS} tabular-nums`}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-label text-label-md text-on-surface">
                      وسيلة التواصل / العنوان
                    </label>
                    <input
                      type="text"
                      value={offerForm.contact}
                      onChange={(e) => setOfferForm((f) => ({ ...f, contact: e.target.value }))}
                      placeholder="دمنهور — شارع الجمهورية — 045..."
                      className={INPUT_CLS}
                    />
                  </div>

                  <button
                    type="button"
                    disabled={reviewingOfferAi}
                    onClick={handleReviewOfferWithAi}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-gutter-xs rounded-md border border-primary/30 bg-primary-tint px-gutter-md font-label text-label-md text-on-primary-tint transition-colors hover:bg-primary/15 disabled:opacity-60"
                  >
                    <span
                      className={`material-symbols-outlined text-title-md ${
                        reviewingOfferAi ? "animate-spin" : ""
                      }`}
                      aria-hidden="true"
                    >
                      {reviewingOfferAi ? "progress_activity" : "auto_awesome"}
                    </span>
                    <span>{reviewingOfferAi ? "جارٍ الفحص الذكي..." : "فحص ذكي وكشف التكرار"}</span>
                  </button>

                  <AiReviewCard review={offerAiReview} onDismiss={() => setOfferAiReview(null)} />

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
                  >
                    {saving && (
                      <span className="material-symbols-outlined animate-spin text-title-md" aria-hidden="true">
                        progress_activity
                      </span>
                    )}
                    <span>{editingOfferId ? "حفظ تعديل العرض" : "إضافة وتفعيل العرض"}</span>
                  </button>
                </form>
              </div>
            </section>

            {/* Offers List */}
            <section className="flex flex-col gap-gutter-sm lg:col-span-7">
              {loading ? (
                <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-16 shadow-sm">
                  <span
                    className="material-symbols-outlined animate-spin text-headline-md text-primary"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                </div>
              ) : offers.length === 0 ? (
                <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
                  لا توجد عروض مضافة في جدول العروض الجديد بعد (البيانات الطبية التأسيسية تظهر للمهندسين تلقائياً).
                </div>
              ) : (
                offers.map((item) => {
                  const isExpired = Boolean(item.expiresAt && item.expiresAt < today);
                  const isActive = item.status === "active";
                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                              {item.category}
                            </span>
                            <span className="rounded-full border border-secondary/30 bg-secondary-container/75 px-2.5 py-0.5 font-label text-label-sm text-on-secondary-container">
                              {item.discountText}
                            </span>
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                                isActive
                                  ? "border-primary/25 bg-primary-tint text-on-primary-tint"
                                  : "border-outline-variant bg-surface-container text-on-surface-variant"
                              }`}
                            >
                              {isActive ? "سارٍ" : "موقوف"}
                            </span>
                            {isExpired && (
                              <span className="rounded-full border border-error/35 bg-error-container px-2.5 py-0.5 font-label text-label-sm text-on-error-container">
                                انتهى التاريخ
                              </span>
                            )}
                          </div>
                          <h3 className="mt-gutter-sm font-headline text-title-md text-on-surface">
                            {item.providerName}
                          </h3>
                          <p className="mt-0.5 font-body text-body-md text-on-surface-variant">
                            {item.offerTitle}
                          </p>
                        </div>
                      </div>

                      <div className="mt-gutter-sm flex flex-wrap items-center gap-gutter-xs border-t border-outline-variant/60 pt-gutter-sm">
                        <button
                          type="button"
                          onClick={() => setOfferStatus(item.id, isActive ? "inactive" : "active")}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            {isActive ? "pause" : "play_arrow"}
                          </span>
                          <span>{isActive ? "إيقاف" : "تفعيل"}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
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
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            edit
                          </span>
                          <span>تعديل</span>
                        </button>

                        {confirmDelete.kind === "offer" && confirmDelete.id === item.id ? (
                          <div className="mr-auto flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteConfirmed("offer", item.id)}
                              className="inline-flex min-h-8 items-center rounded-md bg-error px-gutter-sm font-label text-label-md text-on-error"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: "", id: null })}
                              className="inline-flex min-h-8 items-center rounded-md border border-outline-variant px-gutter-sm font-label text-label-md text-on-surface-variant"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ kind: "offer", id: item.id })}
                            className="mr-auto inline-flex min-h-8 items-center gap-1 rounded-md border border-error/35 bg-error-container px-gutter-sm font-label text-label-md text-on-error-container transition-opacity hover:opacity-90"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              delete
                            </span>
                            <span>حذف</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          </div>
        ) : (
          <div className="grid gap-gutter-lg lg:grid-cols-12">
            {/* Job Form */}
            <section className="lg:col-span-5">
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-gutter-xs font-headline text-title-md text-on-surface">
                    <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                      add_circle
                    </span>
                    <span>{editingJobId ? "تعديل إعلان" : "إضافة وظيفة أو تدريب"}</span>
                  </h2>
                  {editingJobId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingJobId(null);
                        setJobForm(EMPTY_JOB);
                        setJobAiReview(null);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-outline-variant px-2 py-1 font-label text-label-sm text-on-surface-variant hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        close
                      </span>
                      <span>إلغاء</span>
                    </button>
                  )}
                </div>

                <p className="mt-gutter-sm rounded-md border border-primary/25 bg-primary-tint px-gutter-sm py-gutter-xs font-label text-label-sm text-on-primary-tint">
                  تُحفظ الإعلانات الجديدة كمسودة لمراجعتها واعتمادها قبل النشر وفق سياسة النقابة.
                </p>

                <form onSubmit={handleSaveJob} className="mt-gutter-md flex flex-col gap-gutter-sm">
                  <div>
                    <label className="mb-1 block font-label text-label-md text-on-surface">
                      عنوان الفرصة
                    </label>
                    <input
                      type="text"
                      required
                      value={jobForm.title}
                      onChange={(e) => setJobForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="مهندس موقع مدني / تدريب صيفي شبكات"
                      className={INPUT_CLS}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <div>
                      <label className="mb-1 block font-label text-label-md text-on-surface">
                        النوع
                      </label>
                      <select
                        value={jobForm.type}
                        onChange={(e) => setJobForm((f) => ({ ...f, type: e.target.value }))}
                        className={INPUT_CLS}
                      >
                        <option value="job">وظيفة</option>
                        <option value="training">تدريب</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block font-label text-label-md text-on-surface">
                        آخر موعد للتقديم
                      </label>
                      <input
                        type="date"
                        value={jobForm.deadline}
                        onChange={(e) => setJobForm((f) => ({ ...f, deadline: e.target.value }))}
                        className={`${INPUT_CLS} tabular-nums`}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <div>
                      <label className="mb-1 block font-label text-label-md text-on-surface">
                        جهة العمل
                      </label>
                      <input
                        type="text"
                        required
                        value={jobForm.organization}
                        onChange={(e) => setJobForm((f) => ({ ...f, organization: e.target.value }))}
                        placeholder="شركة المقاولات..."
                        className={INPUT_CLS}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block font-label text-label-md text-on-surface">
                        التخصص المطلوب
                      </label>
                      <input
                        type="text"
                        required
                        value={jobForm.specialization}
                        onChange={(e) => setJobForm((f) => ({ ...f, specialization: e.target.value }))}
                        placeholder="هندسة مدنية"
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block font-label text-label-md text-on-surface">
                      المكان / نظام العمل
                    </label>
                    <input
                      type="text"
                      value={jobForm.location}
                      onChange={(e) => setJobForm((f) => ({ ...f, location: e.target.value }))}
                      placeholder="دمنهور / هجين / عن بُعد"
                      className={INPUT_CLS}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-label text-label-md text-on-surface">
                      الشروط والمتطلبات
                    </label>
                    <textarea
                      rows={3}
                      value={jobForm.requirements}
                      onChange={(e) => setJobForm((f) => ({ ...f, requirements: e.target.value }))}
                      placeholder="سنوات الخبرة، البرامج المطلوبة، إلخ..."
                      className={`${INPUT_CLS} resize-none`}
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-label text-label-md text-on-surface">
                      طريقة التقديم (رابط أو بريد أو عنوان)
                    </label>
                    <input
                      type="text"
                      required
                      value={jobForm.applyMethod}
                      onChange={(e) => setJobForm((f) => ({ ...f, applyMethod: e.target.value }))}
                      placeholder="hr@company.com أو https://..."
                      className={INPUT_CLS}
                    />
                  </div>

                  <button
                    type="button"
                    disabled={reviewingJobAi}
                    onClick={handleReviewJobWithAi}
                    className="inline-flex min-h-10 w-full items-center justify-center gap-gutter-xs rounded-md border border-primary/30 bg-primary-tint px-gutter-md font-label text-label-md text-on-primary-tint transition-colors hover:bg-primary/15 disabled:opacity-60"
                  >
                    <span
                      className={`material-symbols-outlined text-title-md ${
                        reviewingJobAi ? "animate-spin" : ""
                      }`}
                      aria-hidden="true"
                    >
                      {reviewingJobAi ? "progress_activity" : "auto_awesome"}
                    </span>
                    <span>{reviewingJobAi ? "جارٍ الفحص الذكي..." : "فحص ذكي وكشف التكرار"}</span>
                  </button>

                  <AiReviewCard review={jobAiReview} onDismiss={() => setJobAiReview(null)} />

                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
                  >
                    {saving && (
                      <span className="material-symbols-outlined animate-spin text-title-md" aria-hidden="true">
                        progress_activity
                      </span>
                    )}
                    <span>{editingJobId ? "حفظ التعديلات" : "حفظ كمسودة للمراجعة"}</span>
                  </button>
                </form>
              </div>
            </section>

            {/* Jobs List */}
            <section className="flex flex-col gap-gutter-sm lg:col-span-7">
              {loading ? (
                <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-16 shadow-sm">
                  <span
                    className="material-symbols-outlined animate-spin text-headline-md text-primary"
                    aria-hidden="true"
                  >
                    progress_activity
                  </span>
                </div>
              ) : jobs.length === 0 ? (
                <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
                  لا توجد إعلانات وظائف أو تدريب بعد.
                </div>
              ) : (
                jobs.map((item) => {
                  const st = item.status || "published";
                  const isPublished = ["published", "active", "open"].includes(st);
                  return (
                    <article
                      key={item.id}
                      className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                          {item.type === "training" ? "تدريب" : "وظيفة"}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                            isPublished
                              ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                              : st === "archived"
                              ? "border-outline-variant bg-surface-container text-on-surface-variant"
                              : "border-tertiary/30 bg-tertiary-container text-on-tertiary-container"
                          }`}
                        >
                          {isPublished
                            ? "معتمد ومنشور"
                            : st === "archived"
                            ? "مؤرشف"
                            : "مسودة بانتظار الاعتماد"}
                        </span>
                      </div>

                      <h3 className="mt-gutter-sm font-headline text-title-md text-on-surface">
                        {item.title}
                      </h3>
                      <p className="mt-0.5 font-label text-label-md text-on-surface-variant">
                        {item.organization || item.company || "—"} —{" "}
                        {item.specialization || item.track || "—"}
                        {item.deadline ? ` — حتى ${item.deadline}` : ""}
                      </p>

                      <div className="mt-gutter-sm flex flex-wrap items-center gap-gutter-xs border-t border-outline-variant/60 pt-gutter-sm">
                        {!isPublished && (
                          <button
                            type="button"
                            onClick={() => setOpportunityStatus(item.id, "published", adminName)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-md bg-secondary px-gutter-sm font-label text-label-md text-on-secondary transition-opacity hover:opacity-95"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              check_circle
                            </span>
                            <span>اعتماد ونشر</span>
                          </button>
                        )}
                        {isPublished && (
                          <button
                            type="button"
                            onClick={() => setOpportunityStatus(item.id, "archived", adminName)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              archive
                            </span>
                            <span>أرشفة</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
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
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container-low"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            edit
                          </span>
                          <span>تعديل</span>
                        </button>

                        {confirmDelete.kind === "job" && confirmDelete.id === item.id ? (
                          <div className="mr-auto flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteConfirmed("job", item.id)}
                              className="inline-flex min-h-8 items-center rounded-md bg-error px-gutter-sm font-label text-label-md text-on-error"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: "", id: null })}
                              className="inline-flex min-h-8 items-center rounded-md border border-outline-variant px-gutter-sm font-label text-label-md text-on-surface-variant"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ kind: "job", id: item.id })}
                            className="mr-auto inline-flex min-h-8 items-center gap-1 rounded-md border border-error/35 bg-error-container px-gutter-sm font-label text-label-md text-on-error-container transition-opacity hover:opacity-90"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              delete
                            </span>
                            <span>حذف</span>
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
