import { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { useAuth } from "../context/AuthContext";
import { recordSystemAuditSafe } from "../services/auditService";
import { subscribeEngineersList } from "../services/engineersService";
import {
  deleteNotification,
  sendNotification,
  subscribeAllNotifications,
} from "../services/notificationsService";
import { todayCairoIso } from "../utils/date";

const TYPE_OPTIONS = [
  { value: "event", label: "فعالية / رحلة / مسابقة" },
  { value: "alert", label: "تنبيه مهم" },
  { value: "request", label: "تحديث خدمات وطلبات" },
  { value: "info", label: "إشعار عام" },
];

const INPUT_CLS =
  "w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20";

const todayIso = todayCairoIso;

export default function AdminNotifications() {
  const { user, profile } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const [items, setItems] = useState([]);
  const [engineers, setEngineers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [form, setForm] = useState({
    title: "",
    body: "",
    type: "event",
    target: "all",
    expiresAt: "",
  });

  useEffect(() => {
    const u1 = subscribeAllNotifications(
      (list) => {
        setItems(list);
        setLoading(false);
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل الإشعارات: ${err.message}` });
        setLoading(false);
      }
    );
    const u2 = subscribeEngineersList(setEngineers, () => setEngineers([]));
    return () => {
      u1();
      u2();
    };
  }, []);

  const engineerLabelMap = Object.fromEntries(
    engineers.map((eng) => [eng.id, eng.fullName || eng.email || eng.id])
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    if (!form.title.trim() || !form.body.trim()) {
      setFeedback({ type: "error", text: "اكتب عنوان الإشعار ونصه أولاً." });
      return;
    }

    setSaving(true);
    try {
      const notifId = await sendNotification({
        ...form,
        createdBy: adminName,
      });
      await recordSystemAuditSafe({
        action: "إرسال إشعار",
        entity: "notification",
        entityId: notifId || "",
        summary: `${form.title.trim()} (${form.target === "all" ? "الجميع" : "مستهدف"})`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setForm({ title: "", body: "", type: "event", target: "all", expiresAt: "" });
      setFeedback({ type: "success", text: "تم إرسال الإشعار بنجاح." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الإرسال: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      const target = items.find((item) => item.id === id);
      await deleteNotification(id);
      await recordSystemAuditSafe({
        action: "حذف إشعار",
        entity: "notification",
        entityId: id,
        summary: target?.title || id,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setConfirmDeleteId(null);
      setFeedback({ type: "success", text: "تم حذف الإشعار." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الحذف: ${err.message}` });
    }
  };

  const today = todayIso();

  return (
    <AppShell
      title="إدارة الإشعارات والتنبيهات"
      subtitle="إرسال تنبيهات فورية لجميع المهندسين أو لمهندس محدد"
    >
      <div className="grid gap-gutter-lg font-body text-on-surface lg:grid-cols-12">
        <section className="lg:col-span-5">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <h2 className="flex items-center gap-gutter-xs font-headline text-title-md text-on-surface">
              <span className="material-symbols-outlined text-title-lg text-primary" aria-hidden="true">
                notifications_active
              </span>
              <span>إرسال إشعار جديد</span>
            </h2>

            <FeedbackBanner
              type={feedback.type || "info"}
              message={feedback.text}
              onDismiss={() => setFeedback({ type: "", text: "" })}
              className="mt-gutter-md"
            />

            <form onSubmit={handleSubmit} className="mt-gutter-md flex flex-col gap-gutter-sm">
              <div>
                <label htmlFor="notif-target" className="mb-1 block font-label text-label-md text-on-surface">
                  المستهدف
                </label>
                <select
                  id="notif-target"
                  value={form.target}
                  onChange={(e) => setForm((f) => ({ ...f, target: e.target.value }))}
                  className={INPUT_CLS}
                >
                  <option value="all">جميع المهندسين (إشعار عام)</option>
                  {engineers.map((eng) => (
                    <option key={eng.id} value={eng.id}>
                      {eng.fullName} — قيد: {eng.syndicateId || "—"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <div>
                  <label htmlFor="notif-type" className="mb-1 block font-label text-label-md text-on-surface">
                    نوع التنبيه
                  </label>
                  <select
                    id="notif-type"
                    value={form.type}
                    onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                    className={INPUT_CLS}
                  >
                    {TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="notif-exp" className="mb-1 block font-label text-label-md text-on-surface">
                    ينتهي في (اختياري)
                  </label>
                  <input
                    id="notif-exp"
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                    className={`${INPUT_CLS} tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="notif-title" className="mb-1 block font-label text-label-md text-on-surface">
                  عنوان الإشعار
                </label>
                <input
                  id="notif-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="مثال: موعد مسابقة رواد الهندسة الرقمية"
                  className={INPUT_CLS}
                />
              </div>

              <div>
                <label htmlFor="notif-body" className="mb-1 block font-label text-label-md text-on-surface">
                  نص التنبيه
                </label>
                <textarea
                  id="notif-body"
                  rows={3}
                  required
                  value={form.body}
                  onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                  placeholder="اكتب الرسالة المختصرة التي ستظهر في جرس الإشعارات..."
                  className={`${INPUT_CLS} resize-none`}
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
              >
                <span
                  className={`material-symbols-outlined text-title-md ${
                    saving ? "animate-spin" : "-scale-x-100"
                  }`}
                  aria-hidden="true"
                >
                  {saving ? "progress_activity" : "send"}
                </span>
                <span>إرسال الإشعار</span>
              </button>
            </form>
          </div>
        </section>

        <section className="lg:col-span-7">
          <h2 className="mb-gutter-sm font-headline text-title-lg text-on-surface">
            الإشعارات المرسلة ({items.length})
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
              لم يتم إرسال أي إشعارات بعد.
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {items.map((item) => {
                const isExpired = Boolean(item.expiresAt && item.expiresAt < today);
                const targetLabel =
                  item.target === "all"
                    ? "جميع المهندسين"
                    : engineerLabelMap[item.target] || "مهندس محدد";

                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-tint px-2.5 py-0.5 font-label text-label-sm text-on-primary-tint">
                          <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                            groups
                          </span>
                          <span>{targetLabel}</span>
                        </span>
                        <span className="rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                          {TYPE_OPTIONS.find((t) => t.value === item.type)?.label || "تنبيه"}
                        </span>
                        {isExpired && (
                          <span className="rounded-full border border-error/35 bg-error-container px-2.5 py-0.5 font-label text-label-sm text-on-error-container">
                            منتهي الصلاحية
                          </span>
                        )}
                      </div>

                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="inline-flex min-h-8 items-center rounded-md bg-error px-gutter-sm font-label text-label-sm text-on-error"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex min-h-8 items-center rounded-md border border-outline-variant px-gutter-sm font-label text-label-sm text-on-surface-variant"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label="حذف الإشعار"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-error/35 bg-error-container text-on-error-container transition-opacity hover:opacity-90"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            delete
                          </span>
                        </button>
                      )}
                    </div>

                    <h3 className="mt-gutter-sm font-headline text-title-md text-on-surface">
                      {item.title}
                    </h3>
                    <p className="mt-1 font-body text-body-md leading-relaxed text-on-surface-variant">
                      {item.body}
                    </p>
                    <div className="mt-gutter-sm flex flex-wrap gap-gutter-md font-label text-label-sm text-outline">
                      <span>
                        أُرسل:{" "}
                        <span dir="ltr" className="tabular-nums inline-block">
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
