import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Briefcase,
  CheckCircle2,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import AppShell from "../components/AppShell";
import AiReviewCard from "../components/ui/AiReviewCard";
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
      <div className="space-y-5">
        {/* Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => {
                setTab("offers");
                setFeedback({ type: "", text: "" });
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold transition ${
                tab === "offers"
                  ? "bg-blue-700 text-white"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              العروض والخصومات ({offers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("jobs");
                setFeedback({ type: "", text: "" });
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-extrabold transition ${
                tab === "jobs"
                  ? "bg-blue-700 text-white"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Briefcase className="h-3.5 w-3.5" aria-hidden="true" />
              الوظائف والتدريب ({jobs.length})
            </button>
          </div>

          {tab === "offers" && expiredActiveOfferIds.length > 0 && (
            <button
              type="button"
              onClick={handleStopExpired}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-800 hover:bg-rose-100"
            >
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              إيقاف العروض المنتهية ({expiredActiveOfferIds.length})
            </button>
          )}
        </div>

        {feedback.text && (
          <div
            className={`flex items-start gap-2 rounded-xl border p-3 text-xs font-bold ${
              feedback.type === "error"
                ? "border-rose-200 bg-rose-50 text-rose-800"
                : "border-emerald-200 bg-emerald-50 text-emerald-800"
            }`}
          >
            {feedback.type === "error" ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {tab === "offers" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Offer Form */}
            <section className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                    <Plus className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    {editingOfferId ? "تعديل عرض" : "إضافة عرض أو خصم جديد"}
                  </h2>
                  {editingOfferId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingOfferId(null);
                        setOfferForm(EMPTY_OFFER);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600"
                    >
                      <X className="h-3 w-3" aria-hidden="true" /> إلغاء
                    </button>
                  )}
                </div>

                <form onSubmit={handleSaveOffer} className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">اسم مقدم الخدمة</label>
                    <input
                      type="text"
                      required
                      value={offerForm.providerName}
                      onChange={(e) => setOfferForm((f) => ({ ...f, providerName: e.target.value }))}
                      placeholder="مثال: معامل المختبر — فرع دمنهور"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">التصنيف</label>
                      <select
                        value={offerForm.category}
                        onChange={(e) => setOfferForm((f) => ({ ...f, category: e.target.value }))}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                      >
                        {OFFER_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">نسبة / قيمة الخصم</label>
                      <input
                        type="text"
                        required
                        value={offerForm.discountText}
                        onChange={(e) => setOfferForm((f) => ({ ...f, discountText: e.target.value }))}
                        placeholder="خصم 20%"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">طبيعة العرض</label>
                    <input
                      type="text"
                      required
                      value={offerForm.offerTitle}
                      onChange={(e) => setOfferForm((f) => ({ ...f, offerTitle: e.target.value }))}
                      placeholder="خصم على جميع التحاليل والأشعة للمهندس وأسرته"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">شروط الاستفادة</label>
                    <textarea
                      rows={2}
                      value={offerForm.terms}
                      onChange={(e) => setOfferForm((f) => ({ ...f, terms: e.target.value }))}
                      placeholder="إبراز كارنيه النقابة الساري..."
                      className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">سارٍ من</label>
                      <input
                        type="date"
                        value={offerForm.validFrom}
                        onChange={(e) => setOfferForm((f) => ({ ...f, validFrom: e.target.value }))}
                        className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">سارٍ حتى</label>
                      <input
                        type="date"
                        value={offerForm.expiresAt}
                        onChange={(e) => setOfferForm((f) => ({ ...f, expiresAt: e.target.value }))}
                        className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">وسيلة التواصل / العنوان</label>
                    <input
                      type="text"
                      value={offerForm.contact}
                      onChange={(e) => setOfferForm((f) => ({ ...f, contact: e.target.value }))}
                      placeholder="دمنهور — شارع الجمهورية — 045..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={reviewingOfferAi}
                    onClick={handleReviewOfferWithAi}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary-tint px-4 py-2 text-xs font-bold text-on-primary-tint transition-colors hover:bg-primary/15 disabled:opacity-60"
                  >
                    {reviewingOfferAi ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        auto_awesome
                      </span>
                    )}
                    <span>{reviewingOfferAi ? "جارٍ الفحص الذكي..." : "فحص ذكي وكشف التكرار"}</span>
                  </button>

                  <AiReviewCard review={offerAiReview} onDismiss={() => setOfferAiReview(null)} />

                  <button
                    type="submit"
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    {editingOfferId ? "حفظ تعديل العرض" : "إضافة وتفعيل العرض"}
                  </button>
                </form>
              </div>
            </section>

            {/* Offers List */}
            <section className="space-y-3 lg:col-span-7">
              {loading ? (
                <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
                </div>
              ) : offers.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs font-semibold text-slate-500">
                  لا توجد عروض مضافة في جدول العروض الجديد بعد (البيانات الطبية التأسيسية تظهر للمهندسين تلقائياً).
                </div>
              ) : (
                offers.map((item) => {
                  const isExpired = Boolean(item.expiresAt && item.expiresAt < today);
                  const isActive = item.status === "active";
                  return (
                    <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              {item.category}
                            </span>
                            <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-extrabold text-emerald-700">
                              {item.discountText}
                            </span>
                            <span
                              className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                isActive
                                  ? "border-blue-200 bg-blue-50 text-blue-700"
                                  : "border-slate-200 bg-slate-100 text-slate-600"
                              }`}
                            >
                              {isActive ? "سارٍ" : "موقوف"}
                            </span>
                            {isExpired && (
                              <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                                انتهى التاريخ
                              </span>
                            )}
                          </div>
                          <h3 className="mt-2 text-sm font-extrabold text-slate-900">
                            {item.providerName}
                          </h3>
                          <p className="mt-0.5 text-xs text-slate-600">{item.offerTitle}</p>
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        <button
                          type="button"
                          onClick={() => setOfferStatus(item.id, isActive ? "inactive" : "active")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          {isActive ? (
                            <>
                              <Pause className="h-3.5 w-3.5" aria-hidden="true" /> إيقاف
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" aria-hidden="true" /> تفعيل
                            </>
                          )}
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
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> تعديل
                        </button>

                        {confirmDelete.kind === "offer" && confirmDelete.id === item.id ? (
                          <div className="mr-auto flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteConfirmed("offer", item.id)}
                              className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: "", id: null })}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold text-slate-600"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ kind: "offer", id: item.id })}
                            className="mr-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> حذف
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
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Job Form */}
            <section className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
                    <Plus className="h-4 w-4 text-blue-700" aria-hidden="true" />
                    {editingJobId ? "تعديل إعلان" : "إضافة وظيفة أو تدريب"}
                  </h2>
                  {editingJobId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingJobId(null);
                        setJobForm(EMPTY_JOB);
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600"
                    >
                      <X className="h-3 w-3" aria-hidden="true" /> إلغاء
                    </button>
                  )}
                </div>

                <p className="mt-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-[11px] text-blue-800">
                  تُحفظ الإعلانات الجديدة كمسودة لمراجعتها واعتمادها قبل النشر وفق سياسة النقابة.
                </p>

                <form onSubmit={handleSaveJob} className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">عنوان الفرصة</label>
                    <input
                      type="text"
                      required
                      value={jobForm.title}
                      onChange={(e) => setJobForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="مهندس موقع مدني / تدريب صيفي شبكات"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">النوع</label>
                      <select
                        value={jobForm.type}
                        onChange={(e) => setJobForm((f) => ({ ...f, type: e.target.value }))}
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                      >
                        <option value="job">وظيفة</option>
                        <option value="training">تدريب</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">آخر موعد للتقديم</label>
                      <input
                        type="date"
                        value={jobForm.deadline}
                        onChange={(e) => setJobForm((f) => ({ ...f, deadline: e.target.value }))}
                        className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">جهة العمل</label>
                      <input
                        type="text"
                        required
                        value={jobForm.organization}
                        onChange={(e) => setJobForm((f) => ({ ...f, organization: e.target.value }))}
                        placeholder="شركة المقاولات..."
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-slate-700">التخصص المطلوب</label>
                      <input
                        type="text"
                        required
                        value={jobForm.specialization}
                        onChange={(e) => setJobForm((f) => ({ ...f, specialization: e.target.value }))}
                        placeholder="هندسة مدنية"
                        className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">المكان / نظام العمل</label>
                    <input
                      type="text"
                      value={jobForm.location}
                      onChange={(e) => setJobForm((f) => ({ ...f, location: e.target.value }))}
                      placeholder="دمنهور / هجين / عن بُعد"
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">الشروط والمتطلبات</label>
                    <textarea
                      rows={3}
                      value={jobForm.requirements}
                      onChange={(e) => setJobForm((f) => ({ ...f, requirements: e.target.value }))}
                      placeholder="سنوات الخبرة، البرامج المطلوبة، إلخ..."
                      className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      طريقة التقديم (رابط أو بريد أو عنوان)
                    </label>
                    <input
                      type="text"
                      required
                      value={jobForm.applyMethod}
                      onChange={(e) => setJobForm((f) => ({ ...f, applyMethod: e.target.value }))}
                      placeholder="hr@company.com أو https://..."
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-semibold outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <button
                    type="button"
                    disabled={reviewingJobAi}
                    onClick={handleReviewJobWithAi}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary-tint px-4 py-2 text-xs font-bold text-on-primary-tint transition-colors hover:bg-primary/15 disabled:opacity-60"
                  >
                    {reviewingJobAi ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        auto_awesome
                      </span>
                    )}
                    <span>{reviewingJobAi ? "جارٍ الفحص الذكي..." : "فحص ذكي وكشف التكرار"}</span>
                  </button>

                  <AiReviewCard review={jobAiReview} onDismiss={() => setJobAiReview(null)} />

                  <button
                    type="submit"
                    disabled={saving}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    {editingJobId ? "حفظ التعديلات" : "حفظ كمسودة للمراجعة"}
                  </button>
                </form>
              </div>
            </section>

            {/* Jobs List */}
            <section className="space-y-3 lg:col-span-7">
              {loading ? (
                <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
                  <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
                </div>
              ) : jobs.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs font-semibold text-slate-500">
                  لا توجد إعلانات وظائف أو تدريب بعد.
                </div>
              ) : (
                jobs.map((item) => {
                  const st = item.status || "published";
                  const isPublished = ["published", "active", "open"].includes(st);
                  return (
                    <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                          {item.type === "training" ? "تدريب" : "وظيفة"}
                        </span>
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                            isPublished
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : st === "archived"
                              ? "border-slate-200 bg-slate-100 text-slate-600"
                              : "border-amber-200 bg-amber-50 text-amber-800"
                          }`}
                        >
                          {isPublished ? "معتمد ومنشور" : st === "archived" ? "مؤرشف" : "مسودة بانتظار الاعتماد"}
                        </span>
                      </div>

                      <h3 className="mt-2 text-sm font-extrabold text-slate-900">{item.title}</h3>
                      <p className="mt-0.5 text-xs font-semibold text-slate-600">
                        {item.organization || item.company || "—"} —{" "}
                        {item.specialization || item.track || "—"}
                        {item.deadline ? ` — حتى ${item.deadline}` : ""}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        {!isPublished && (
                          <button
                            type="button"
                            onClick={() => setOpportunityStatus(item.id, "published", adminName)}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            اعتماد ونشر
                          </button>
                        )}
                        {isPublished && (
                          <button
                            type="button"
                            onClick={() => setOpportunityStatus(item.id, "archived", adminName)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                          >
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                            أرشفة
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
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" /> تعديل
                        </button>

                        {confirmDelete.kind === "job" && confirmDelete.id === item.id ? (
                          <div className="mr-auto flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteConfirmed("job", item.id)}
                              className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete({ kind: "", id: null })}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold text-slate-600"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDelete({ kind: "job", id: item.id })}
                            className="mr-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> حذف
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