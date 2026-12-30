import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import AiReviewCard from "../components/ui/AiReviewCard";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { logAiInteraction, reviewContentWithAi } from "../services/aiService";
import { recordSystemAuditSafe } from "../services/auditService";
import { subscribeCommittees } from "../services/committeesService";
import {
  exportEventAttendeesExcel,
  isEventRegistrable,
  subscribeAllEventRegistrations,
  toggleAttendeeCheckIn,
} from "../services/eventRegistrationsService";
import {
  deleteNewsItem,
  saveNewsItem,
  setNewsStatus,
  subscribeAllNews,
} from "../services/newsService";
import { sendContentBroadcastSafe } from "../services/notificationsService";
import { todayCairoIso } from "../utils/date";

const CATEGORIES = ["أخبار النقابة", "فعاليات ومؤتمرات", "رحلات", "مسابقات", "لجان", "إعلان إداري"];
const EVENT_CATEGORIES = new Set(["فعاليات ومؤتمرات", "رحلات", "مسابقات"]);

const STATUS_META = {
  draft: {
    label: "مسودة بانتظار الاعتماد",
    cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
  },
  published: {
    label: "معتمد ومنشور",
    cls: "border-secondary/30 bg-secondary-container text-on-secondary-container",
  },
  archived: {
    label: "مؤرشف",
    cls: "border-outline-variant bg-surface-container text-on-surface-variant",
  },
};

const INPUT_CLS =
  "w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20";

const EMPTY_FORM = {
  title: "",
  category: CATEGORIES[0],
  committeeId: "",
  committeeName: "",
  summary: "",
  content: "",
  expiresAt: "",
  registrationEnabled: false,
  capacity: "",
  eventDate: "",
  eventLocation: "",
};

const todayIso = todayCairoIso;

export default function AdminNews() {
  const { user, profile } = useAuth();
  const toast = useToast();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const [items, setItems] = useState([]);
  const [committees, setCommittees] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [rosterEvent, setRosterEvent] = useState(null);
  const [exportingRoster, setExportingRoster] = useState(false);
  const [togglingRegId, setTogglingRegId] = useState("");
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
    const unsubRegs = subscribeAllEventRegistrations(
      setRegistrations,
      () => setRegistrations([])
    );
    return () => {
      unsub();
      unsubCommittees();
      unsubRegs();
    };
  }, []);

  const attendeesByEvent = useMemo(() => {
    const map = new Map();
    registrations.forEach((reg) => {
      if (!reg.eventId) return;
      const list = map.get(reg.eventId) || [];
      list.push(reg);
      map.set(reg.eventId, list);
    });
    return map;
  }, [registrations]);

  const activeRosterList = useMemo(
    () => (rosterEvent ? attendeesByEvent.get(rosterEvent.id) || [] : []),
    [rosterEvent, attendeesByEvent]
  );

  const checkedInCount = useMemo(
    () => activeRosterList.filter((r) => r.status === "checked_in").length,
    [activeRosterList]
  );

  const handleToggleCheckIn = async (reg) => {
    if (!reg?.id || togglingRegId) return;
    setTogglingRegId(reg.id);
    try {
      const nextCheckedIn = reg.status !== "checked_in";
      await toggleAttendeeCheckIn({ regId: reg.id, checkedIn: nextCheckedIn, adminName });
      toast.success(nextCheckedIn ? `تم تأكيد حضور ${reg.engineerName}` : "تم إلغاء تأكيد الحضور");
    } catch (err) {
      toast.error(err?.message || "تعذر تحديث حالة الحضور.");
    } finally {
      setTogglingRegId("");
    }
  };

  const handleExportRosterExcel = async () => {
    if (!rosterEvent || exportingRoster) return;
    setExportingRoster(true);
    try {
      const result = await exportEventAttendeesExcel(rosterEvent, activeRosterList);
      toast.success(`تم تصدير كشف الحضور (${result.count} مهندس)`);
    } catch (err) {
      toast.error(err?.message || "تعذر تصدير ملف Excel.");
    } finally {
      setExportingRoster(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    if (!form.title.trim() || !form.summary.trim()) {
      setFeedback({ type: "error", text: "أدخل عنوان الخبر والملخص أولاً." });
      return;
    }

    setSaving(true);
    try {
      const isNew = !editingId;
      const savedId = await saveNewsItem(
        { ...form, status: isNew ? "published" : undefined, createdBy: adminName },
        editingId
      );
      let notifResult = null;
      if (isNew) {
        notifResult = await sendContentBroadcastSafe("news", form, adminName);
      }
      await recordSystemAuditSafe({
        action: editingId ? "تعديل خبر / فعالية" : "نشر خبر / فعالية",
        entity: "news",
        entityId: savedId || editingId || "",
        summary: form.title.trim(),
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      if (notifResult && !notifResult.sent) {
        setFeedback({
          type: "warning",
          text: `تم النشر بنجاح، لكن تعذر إرسال الإشعار للمهندسين (${notifResult.error}).`,
        });
      } else {
        setFeedback({
          type: "success",
          text: editingId
            ? "تم حفظ تعديلات الخبر بنجاح."
            : "تم نشر الخبر وإرسال إشعار للمهندسين بنجاح.",
        });
      }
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
      registrationEnabled: isEventRegistrable(item),
      capacity: item.capacity ? String(item.capacity) : "",
      eventDate: item.eventDate || "",
      eventLocation: item.eventLocation || "",
    });
    setFeedback({ type: "", text: "" });
  };

  const handleStatusChange = async (id, status) => {
    try {
      const target = items.find((item) => item.id === id);
      const isFirstPublish =
        status === "published" && target?.status !== "published" && !target?.publishedAt;
      await setNewsStatus(id, status, adminName);
      let notifResult = null;
      if (isFirstPublish && target) {
        notifResult = await sendContentBroadcastSafe("news", target, adminName);
      }
      await recordSystemAuditSafe({
        action:
          status === "published"
            ? "نشر خبر / فعالية"
            : status === "archived"
            ? "أرشفة خبر"
            : "تحديث حالة خبر",
        entity: "news",
        entityId: id,
        summary: target?.title || id,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      if (notifResult && !notifResult.sent) {
        setFeedback({
          type: "warning",
          text: `تم النشر، لكن تعذر إرسال الإشعار للمهندسين (${notifResult.error}).`,
        });
      } else {
        setFeedback({
          type: "success",
          text: isFirstPublish
            ? "تم النشر وإرسال إشعار للمهندسين بنجاح."
            : "تم تحديث حالة الخبر بنجاح.",
        });
      }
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
      subtitle="نشر الأخبار والفعاليات مباشرة مع إمكانية التعديل والأرشفة وإدارة المسجلين"
    >
      <div className="grid gap-gutter-lg font-body text-on-surface lg:grid-cols-12">
        {/* Form */}
        <section className="lg:col-span-5">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-gutter-xs font-headline text-title-md text-on-surface">
                <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                  add_circle
                </span>
                <span>{editingId ? "تعديل الخبر / الفعالية" : "إضافة خبر / فعالية جديدة"}</span>
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                    setAiReview(null);
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-outline-variant px-2 py-1 font-label text-label-sm text-on-surface-variant hover:bg-surface-container-low"
                >
                  <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                    close
                  </span>
                  <span>إلغاء التعديل</span>
                </button>
              )}
            </div>

            <FeedbackBanner
              type={feedback.type || "info"}
              message={feedback.text}
              onDismiss={() => setFeedback({ type: "", text: "" })}
              className="mt-gutter-md"
            />

            <form onSubmit={handleSave} className="mt-gutter-md flex flex-col gap-gutter-sm">
              <div>
                <label htmlFor="news-title" className="mb-1 block font-label text-label-md text-on-surface">
                  العنوان
                </label>
                <input
                  id="news-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="مثال: فتح باب الاشتراك في رحلة..."
                  className={INPUT_CLS}
                />
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <div>
                  <label htmlFor="news-cat" className="mb-1 block font-label text-label-md text-on-surface">
                    التصنيف
                  </label>
                  <select
                    id="news-cat"
                    value={form.category}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setForm((f) => ({
                        ...f,
                        category: nextCat,
                        registrationEnabled: editingId
                          ? f.registrationEnabled
                          : EVENT_CATEGORIES.has(nextCat),
                      }));
                    }}
                    className={INPUT_CLS}
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="news-exp" className="mb-1 block font-label text-label-md text-on-surface">
                    ينتهي في (اختياري)
                  </label>
                  <input
                    id="news-exp"
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                    className={`${INPUT_CLS} tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="news-committee" className="mb-1 block font-label text-label-md text-on-surface">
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
                  className={INPUT_CLS}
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
                <label htmlFor="news-sum" className="mb-1 block font-label text-label-md text-on-surface">
                  ملخص قصير (يظهر في الكارت)
                </label>
                <textarea
                  id="news-sum"
                  rows={2}
                  required
                  value={form.summary}
                  onChange={(e) => setForm((f) => ({ ...f, summary: e.target.value }))}
                  placeholder="سطر أو سطرين يوضحان أهم تفاصيل الإعلان..."
                  className={`${INPUT_CLS} resize-none`}
                />
              </div>

              <div>
                <label htmlFor="news-body" className="mb-1 block font-label text-label-md text-on-surface">
                  التفاصيل الكاملة (اختياري)
                </label>
                <textarea
                  id="news-body"
                  rows={4}
                  value={form.content}
                  onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                  placeholder="المواعيد، مكان الانعقاد، خطوات الاشتراك..."
                  className={`${INPUT_CLS} resize-none`}
                />
              </div>

              {/* Event Registration & QR Ticket Settings */}
              <div className="rounded-lg border border-outline-variant bg-surface-container-low/60 p-3">
                <label className="flex cursor-pointer items-center gap-2 font-label text-label-md text-on-surface">
                  <input
                    type="checkbox"
                    checked={form.registrationEnabled}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, registrationEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 rounded border-outline-variant accent-primary"
                  />
                  <span>إتاحة تسجيل الحضور وإصدار تذكرة QR للمهندسين</span>
                </label>

                {form.registrationEnabled && (
                  <div className="mt-3 grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="news-event-date"
                        className="mb-1 block font-label text-label-sm text-on-surface-variant"
                      >
                        تاريخ الفعالية
                      </label>
                      <input
                        id="news-event-date"
                        type="date"
                        value={form.eventDate}
                        onChange={(e) => setForm((f) => ({ ...f, eventDate: e.target.value }))}
                        className={`${INPUT_CLS} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="news-capacity"
                        className="mb-1 block font-label text-label-sm text-on-surface-variant"
                      >
                        الحد الأقصى للمقاعد (اختياري)
                      </label>
                      <input
                        id="news-capacity"
                        type="number"
                        min="0"
                        value={form.capacity}
                        onChange={(e) => setForm((f) => ({ ...f, capacity: e.target.value }))}
                        placeholder="مثال: 50 (أو فارغ لمفتوح)"
                        className={`${INPUT_CLS} tabular-nums`}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="news-location"
                        className="mb-1 block font-label text-label-sm text-on-surface-variant"
                      >
                        مكان الانعقاد (اختياري)
                      </label>
                      <input
                        id="news-location"
                        type="text"
                        value={form.eventLocation}
                        onChange={(e) => setForm((f) => ({ ...f, eventLocation: e.target.value }))}
                        placeholder="مثال: قاعة المؤتمرات — مقر النقابة بدمنهور"
                        className={INPUT_CLS}
                      />
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={reviewingAi}
                onClick={handleReviewWithAi}
                className="inline-flex min-h-10 w-full items-center justify-center gap-gutter-xs rounded-md border border-primary/30 bg-primary-tint px-gutter-md font-label text-label-md text-on-primary-tint transition-colors hover:bg-primary/15 disabled:opacity-60"
              >
                <span
                  className={`material-symbols-outlined text-title-md ${
                    reviewingAi ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                >
                  {reviewingAi ? "progress_activity" : "auto_awesome"}
                </span>
                <span>{reviewingAi ? "جارٍ الفحص الذكي..." : "فحص ذكي وكشف التكرار"}</span>
              </button>

              <AiReviewCard review={aiReview} onDismiss={() => setAiReview(null)} />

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
                <span>{editingId ? "حفظ التعديلات" : "نشر الآن"}</span>
              </button>
            </form>
          </div>
        </section>

        {/* List */}
        <section className="lg:col-span-7">
          <h2 className="mb-gutter-sm font-headline text-title-lg text-on-surface">
            سجل الأخبار والإعلانات ({items.length})
          </h2>

          {loading ? (
            <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-16 shadow-sm">
              <span
                className="material-symbols-outlined animate-spin text-headline-md text-primary"
                aria-hidden="true"
              >
                progress_activity
              </span>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
              لا توجد أخبار بعد. أضف أول خبر أو فعالية من النموذج الجانبي ليُنشر مباشرة.
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {items.map((item) => {
                const st = STATUS_META[item.status] || STATUS_META.draft;
                const isExpired = Boolean(item.expiresAt && item.expiresAt < today);
                const eventAttendees = attendeesByEvent.get(item.id) || [];
                const showAttendeesBtn = isEventRegistrable(item) || eventAttendees.length > 0;

                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                            {item.category}
                          </span>
                          <span className={`rounded-full border px-2.5 py-0.5 font-label text-label-sm ${st.cls}`}>
                            {st.label}
                          </span>
                          {isExpired && (
                            <span className="rounded-full border border-error/35 bg-error-container px-2.5 py-0.5 font-label text-label-sm text-on-error-container">
                              منتهي الصلاحية
                            </span>
                          )}
                        </div>
                        <h3 className="mt-gutter-sm font-headline text-title-md text-on-surface">
                          {item.title}
                        </h3>
                        <p className="mt-1 font-body text-body-md text-on-surface-variant">
                          {item.summary}
                        </p>
                        <div className="tabular-nums mt-gutter-sm flex flex-wrap gap-x-gutter-md gap-y-1 font-label text-label-sm text-outline">
                          <span className="inline-flex items-center gap-1">
                            <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                              schedule
                            </span>
                            <span>أُنشئ:</span>
                            <span dir="ltr" className="tabular-nums">
                              {(item.createdAt || "").slice(0, 10)}
                            </span>
                          </span>
                          {item.expiresAt && (
                            <span className="inline-flex items-center gap-1">
                              <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                                calendar_today
                              </span>
                              <span>ينتهي:</span>
                              <span dir="ltr" className="tabular-nums">
                                {item.expiresAt}
                              </span>
                            </span>
                          )}
                          {item.approvedBy && <span>اعتماد: {item.approvedBy}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="mt-gutter-sm flex flex-wrap items-center gap-gutter-xs border-t border-outline-variant/60 pt-gutter-sm">
                      {item.status !== "published" && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item.id, "published")}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md bg-secondary px-gutter-sm font-label text-label-md text-on-secondary transition-opacity hover:opacity-95"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            check_circle
                          </span>
                          <span>{item.status === "archived" ? "إعادة النشر" : "نشر الآن"}</span>
                        </button>
                      )}
                      {item.status === "published" && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item.id, "archived")}
                          className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-low px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            archive
                          </span>
                          <span>أرشفة</span>
                        </button>
                      )}

                      {showAttendeesBtn && (
                        <button
                          type="button"
                          onClick={() => setRosterEvent(item)}
                          className="tabular-nums inline-flex min-h-8 items-center gap-1 rounded-md border border-primary/30 bg-primary-tint px-gutter-sm font-label text-label-md text-on-primary-tint transition-colors hover:bg-primary hover:text-on-primary"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            groups
                          </span>
                          <span>
                            المسجلون ({eventAttendees.length}
                            {Number(item.capacity || 0) > 0 ? ` / ${item.capacity}` : ""})
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container-low"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          edit
                        </span>
                        <span>تعديل</span>
                      </button>

                      {confirmDeleteId === item.id ? (
                        <div className="mr-auto flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="inline-flex min-h-8 items-center rounded-md bg-error px-gutter-sm font-label text-label-md text-on-error"
                          >
                            تأكيد الحذف
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex min-h-8 items-center rounded-md border border-outline-variant px-gutter-sm font-label text-label-md text-on-surface-variant"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label="حذف الخبر"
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
              })}
            </div>
          )}
        </section>
      </div>

      {/* Event Attendees & Check-in Roster Modal */}
      <ModalDialog
        open={Boolean(rosterEvent)}
        onClose={() => setRosterEvent(null)}
        title={`كشف المسجلين — ${rosterEvent?.title || ""}`}
        subtitle={
          rosterEvent
            ? `المسجلون: ${activeRosterList.length}${
                Number(rosterEvent.capacity || 0) > 0 ? ` / ${rosterEvent.capacity}` : ""
              } • تم تأكيد حضورهم: ${checkedInCount}`
            : ""
        }
        size="lg"
        footer={
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              disabled={exportingRoster || activeRosterList.length === 0}
              onClick={handleExportRosterExcel}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-gutter-md font-label text-label-md text-on-primary hover:bg-primary-container disabled:opacity-50"
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  exportingRoster ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              >
                {exportingRoster ? "progress_activity" : "table_view"}
              </span>
              <span>تصدير كشف الحضور (Excel)</span>
            </button>
            <button
              type="button"
              onClick={() => setRosterEvent(null)}
              className="inline-flex min-h-9 items-center rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-md text-on-surface hover:bg-surface-container-low"
            >
              إغلاق
            </button>
          </div>
        }
      >
        {activeRosterList.length === 0 ? (
          <p className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-lg text-center font-label text-label-md text-on-surface-variant">
            لم يسجّل أي مهندس في هذه الفعالية حتى الآن.
          </p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-outline-variant">
            <table className="w-full min-w-[560px] border-collapse text-right font-body text-body-md">
              <thead className="border-b border-outline-variant bg-surface-container-low font-label text-label-sm text-on-surface-variant">
                <tr>
                  <th className="px-3 py-2.5">المهندس</th>
                  <th className="px-3 py-2.5">رقم القيد</th>
                  <th className="px-3 py-2.5">كود التذكرة</th>
                  <th className="px-3 py-2.5">الحالة</th>
                  <th className="px-3 py-2.5 text-left">تأكيد الحضور</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {activeRosterList.map((reg) => {
                  const isChecked = reg.status === "checked_in";
                  const busy = togglingRegId === reg.id;
                  return (
                    <tr key={reg.id} className="hover:bg-surface-container-low/40">
                      <td className="px-3 py-2.5">
                        <p className="font-title text-label-lg text-on-surface">{reg.engineerName}</p>
                        <p className="font-label text-label-sm text-on-surface-variant">
                          {reg.division}
                        </p>
                      </td>
                      <td dir="ltr" className="tabular-nums px-3 py-2.5 text-right font-mono text-xs">
                        {reg.syndicateId}
                      </td>
                      <td
                        dir="ltr"
                        className="tabular-nums px-3 py-2.5 text-right font-mono text-xs font-semibold text-primary"
                      >
                        {reg.ticketCode}
                      </td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-label text-[11px] font-semibold ${
                            isChecked
                              ? "bg-secondary-container text-on-secondary-container"
                              : "bg-primary-tint text-on-primary-tint"
                          }`}
                        >
                          {isChecked ? "حضر" : "مسجّل"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-left">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleCheckIn(reg)}
                          className={`inline-flex min-h-8 items-center gap-1 rounded-md px-2.5 font-label text-label-sm transition-colors disabled:opacity-60 ${
                            isChecked
                              ? "border border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container"
                              : "bg-secondary text-on-secondary hover:opacity-95"
                          }`}
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            {isChecked ? "undo" : "how_to_reg"}
                          </span>
                          <span>{isChecked ? "إلغاء التأكيد" : "تأكيد الحضور"}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
