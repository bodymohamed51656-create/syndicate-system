import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Archive,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import AppShell from "../components/AppShell";
import AiReviewCard from "../components/ui/AiReviewCard";
import { useAuth } from "../context/AuthContext";
import { logAiInteraction, reviewContentWithAi } from "../services/aiService";
import { recordSystemAuditSafe } from "../services/auditService";
import { subscribeCommittees } from "../services/committeesService";
import {
  deleteNewsItem,
  saveNewsItem,
  setNewsStatus,
  subscribeAllNews,
} from "../services/newsService";
import { todayCairoIso } from "../utils/date";

const CATEGORIES = ["أخبار النقابة", "فعاليات ومؤتمرات", "رحلات", "مسابقات", "لجان", "إعلان إداري"];

const STATUS_META = {
  draft: { label: "مسودة بانتظار الاعتماد", cls: "border-amber-200 bg-amber-50 text-amber-800" },
  published: { label: "معتمد ومنشور", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  archived: { label: "مؤرشف", cls: "border-slate-200 bg-slate-100 text-slate-600" },
};

const EMPTY_FORM = {
  title: "",
  category: CATEGORIES[0],
  committeeId: "",
  committeeName: "",
  summary: "",
  content: "",
  expiresAt: "",
};

const todayIso = todayCairoIso;

export default function AdminNews() {
  const { user, profile } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const [items, setItems] = useState([]);
  const [committees, setCommittees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [reviewingAi, setReviewingAi] = useState(false);
  const [aiReview, setAiReview] = useState(null);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    const unsub = subscribeAllNews(
      (list) => {
        setItems(list);
        setLoading(false);
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل الأخبار: ${err.message}` });
        setLoading(false);
      }
    );
    const unsubCommittees = subscribeCommittees(
      (list) => setCommittees(list.filter((c) => c.active !== false)),
      () => setCommittees([])
    );
    return () => {
      unsub();
      unsubCommittees();
    };
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    if (!form.title.trim() || !form.summary.trim()) {
      setFeedback({ type: "error", text: "أدخل عنوان الخبر والملخص أولاً." });
      return;
    }

    setSaving(true);
    try {
      const savedId = await saveNewsItem({ ...form, createdBy: adminName }, editingId);
      await recordSystemAuditSafe({
        action: editingId ? "تعديل خبر / فعالية" : "إضافة مسودة خبر",
        entity: "news",
        entityId: savedId || editingId || "",
        summary: form.title.trim(),
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setFeedback({
        type: "success",
        text: editingId
          ? "تم حفظ تعديلات الخبر بنجاح."
          : "تم حفظ الخبر كمسودة — اضغط «اعتماد ونشر» ليظهر للزوار والمهندسين.",
      });
      setForm(EMPTY_FORM);
      setEditingId(null);
      setAiReview(null);
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الحفظ: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  const handleReviewWithAi = async () => {
    setFeedback({ type: "", text: "" });
    if (!form.title.trim() && !form.summary.trim()) {
      setFeedback({ type: "error", text: "أدخل عنوان الخبر أو الملخص أولاً لتشغيل الفحص الذكي." });
      return;
    }
    setReviewingAi(true);
    try {
      const existingTitles = items
        .filter((i) => i.id !== editingId)
        .map((i) => i.title)
        .filter(Boolean);
      const result = await reviewContentWithAi({
        contentType: "خبر / فعالية",
        draft: {
          title: form.title.trim(),
          summary: form.summary.trim(),
          content: form.content.trim(),
        },
        existingTitles,
      });
      setAiReview(result);
      await logAiInteraction({
        engineerId: user?.uid || "admin",
        moduleType: "content_review",
        queryInput: form.title.trim() || form.summary.trim(),
        aiResponse: result?.summary || "",
        meta: {
          contentType: "news",
          duplicateRisk: result?.duplicateRisk || "low",
          clarityScore: result?.clarityScore ?? null,
        },
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الفحص الذكي: ${err.message}` });
    } finally {
      setReviewingAi(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);
    setAiReview(null);
    setForm({
      title: item.title || "",
      category: item.category || CATEGORIES[0],
      committeeId: item.committeeId || "",
      committeeName: item.committeeName || "",
      summary: item.summary || "",
      content: item.content || "",
      expiresAt: item.expiresAt || "",
    });
    setFeedback({ type: "", text: "" });
  };

  const handleStatusChange = async (id, status) => {
    try {
      await setNewsStatus(id, status, adminName);
      const target = items.find((item) => item.id === id);
      await recordSystemAuditSafe({
        action:
          status === "published"
            ? "اعتماد ونشر خبر"
            : status === "archived"
            ? "أرشفة خبر"
            : "تحديث حالة خبر",
        entity: "news",
        entityId: id,
        summary: target?.title || id,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setFeedback({ type: "success", text: "تم تحديث حالة الخبر بنجاح." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر تغيير الحالة: ${err.message}` });
    }
  };

  const handleDelete = async (id) => {
    try {
      const target = items.find((item) => item.id === id);
      await deleteNewsItem(id);
      await recordSystemAuditSafe({
        action: "حذف خبر / فعالية",
        entity: "news",
        entityId: id,
        summary: target?.title || id,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setConfirmDeleteId(null);
      if (editingId === id) {
        setEditingId(null);
        setForm(EMPTY_FORM);
      }
      setFeedback({ type: "success", text: "تم حذف الخبر." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الحذف: ${err.message}` });
    }
  };

  const today = todayIso();

  return (
    <AppShell
      title="إدارة الأخبار والفعاليات"
      subtitle="دورة مراجعة واعتماد قبل النشر مع تحديد تاريخ انتهاء الصلاحية"
    >
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form */}
        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
                <Plus className="h-4 w-4 text-blue-700" aria-hidden="true" />
                {editingId ? "تعديل الخبر / الفعالية" : "إضافة مسودة جديدة"}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                    setAiReview(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-50"
                >
                  <X className="h-3 w-3" aria-hidden="true" /> إلغاء التعديل
                </button>
              )}
            </div>

            {feedback.text && (
              <div
                className={`mt-4 flex items-start gap-2 rounded-xl border p-3 text-xs font-bold ${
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

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="news-title" className="mb-1 block text-xs font-bold text-slate-700">
                  العنوان
                </label>
                <input
                  id="news-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="مثال: فتح باب الاشتراك في رحلة..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-semibold outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="news-cat" className="mb-1 block text-xs font-bold text-slate-700">
                    التصنيف
                  </label>
                  <select
                    id="news-cat"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="news-exp" className="mb-1 block text-xs font-bold text-slate-700">
                    ينتهي في (اختياري)
                  </label>
                  <input
                    id="news-exp"
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                    className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="news-committee" className="mb-1 block text-xs font-bold text-slate-700">
                  اللجنة المنظمة (اختياري)
                </label>
                <select
                  id="news-committee"
                  value={form.committeeId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const found = committees.find((c) => c.id === id);
                    setForm((f) => ({
                      ...f,
                      committeeId: id,
                      committeeName: found?.name || "",
                    }));
                  }}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                >
                  <option value="">إعلان عام (إدارة النقابة)</option>
                  {committees.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="news-sum" className="mb-1 block text-xs font-bold text-slate-700">
                  ملخص قصير (يظهر في الكارت)
                </label>
                <textarea
                  id="news-sum"
                  rows={2}
                  required
                  value={form.summary}
                  onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                  placeholder="سطر أو سطرين يوضحان أهم تفاصيل الإعلان..."
                  className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="news-body" className="mb-1 block text-xs font-bold text-slate-700">
                  التفاصيل الكاملة (اختياري)
                </label>
                <textarea
                  id="news-body"
                  rows={4}
                  value={form.content}
                  onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                  placeholder="المواعيد، مكان الانعقاد، خطوات الاشتراك..."
                  className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <button
                type="button"
                disabled={reviewingAi}
                onClick={handleReviewWithAi}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary/30 bg-primary-tint px-4 py-2 text-xs font-bold text-on-primary-tint transition-colors hover:bg-primary/15 disabled:opacity-60"
              >
                {reviewingAi ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    auto_awesome
                  </span>
                )}
                <span>{reviewingAi ? "جارٍ الفحص الذكي..." : "فحص ذكي وكشف التكرار"}</span>
              </button>

              <AiReviewCard review={aiReview} onDismiss={() => setAiReview(null)} />

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {editingId ? "حفظ التعديلات" : "حفظ كمسودة"}
              </button>
            </form>
          </div>
        </section>

        {/* List */}
        <section className="lg:col-span-7">
          <h2 className="mb-3 text-sm font-extrabold text-slate-900">
            سجل الأخبار والإعلانات ({items.length})
          </h2>

          {loading ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs font-semibold text-slate-500">
              لا توجد أخبار بعد. أضف أول مسودة من النموذج الجانبي ثم اعتمدها للنشر.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const st = STATUS_META[item.status] || STATUS_META.draft;
                const isExpired = Boolean(item.expiresAt && item.expiresAt < today);

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            {item.category}
                          </span>
                          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                            {st.label}
                          </span>
                          {isExpired && (
                            <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              منتهي الصلاحية
                            </span>
                          )}
                        </div>
                        <h3 className="mt-2 text-sm font-extrabold text-slate-900">{item.title}</h3>
                        <p className="mt-1 text-xs text-slate-600">{item.summary}</p>
                        <div className="tabular-nums mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" aria-hidden="true" />
                            أُنشئ: {(item.createdAt || "").slice(0, 10)}
                          </span>
                          {item.expiresAt && (
                            <span className="inline-flex items-center gap-1">
                              <Calendar className="h-3 w-3" aria-hidden="true" />
                              ينتهي: {item.expiresAt}
                            </span>
                          )}
                          {item.approvedBy && <span>اعتماد: {item.approvedBy}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      {item.status !== "published" && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item.id, "published")}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          اعتماد ونشر
                        </button>
                      )}
                      {item.status === "published" && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item.id, "archived")}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                        >
                          <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          أرشفة
                        </button>
                      )}
                      {item.status === "archived" && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item.id, "draft")}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                        >
                          إرجاع لمسودة
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        تعديل
                      </button>

                      {confirmDeleteId === item.id ? (
                        <div className="mr-auto flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold text-slate-600"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label="حذف الخبر"
                          className="mr-auto inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          حذف
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}