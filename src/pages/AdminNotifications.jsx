import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Bell,
  Calendar,
  CheckCircle2,
  Loader2,
  Send,
  Trash2,
  Users,
} from "lucide-react";
import AppShell from "../components/AppShell";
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
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <Bell className="h-4 w-4 text-blue-700" aria-hidden="true" />
              إرسال إشعار جديد
            </h2>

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

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label htmlFor="notif-target" className="mb-1 block text-xs font-bold text-slate-700">
                  المستهدف
                </label>
                <select
                  id="notif-target"
                  value={form.target}
                  onChange={(e) => setForm((f) => ({ ...f, target: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                >
                  <option value="all">جميع المهندسين (إشعار عام)</option>
                  {engineers.map((eng) => (
                    <option key={eng.id} value={eng.id}>
                      {eng.fullName} — قيد: {eng.syndicateId || "—"}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="notif-type" className="mb-1 block text-xs font-bold text-slate-700">
                    نوع التنبيه
                  </label>
                  <select
                    id="notif-type"
                    value={form.type}
                    onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                  >
                    {TYPE_OPTIONS.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="notif-exp" className="mb-1 block text-xs font-bold text-slate-700">
                    ينتهي في (اختياري)
                  </label>
                  <input
                    id="notif-exp"
                    type="date"
                    value={form.expiresAt}
                    onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
                    className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50/50 px-2.5 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="notif-title" className="mb-1 block text-xs font-bold text-slate-700">
                  عنوان الإشعار
                </label>
                <input
                  id="notif-title"
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                  placeholder="مثال: موعد مسابقة رواد الهندسة الرقمية"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-semibold outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="notif-body" className="mb-1 block text-xs font-bold text-slate-700">
                  نص التنبيه
                </label>
                <textarea
                  id="notif-body"
                  rows={3}
                  required
                  value={form.body}
                  onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
                  placeholder="اكتب الرسالة المختصرة التي ستظهر في جرس الإشعارات..."
                  className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-blue-800 disabled:opacity-60"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                إرسال الإشعار
              </button>
            </form>
          </div>
        </section>

        <section className="lg:col-span-7">
          <h2 className="mb-3 text-sm font-extrabold text-slate-900">
            الإشعارات المرسلة ({items.length})
          </h2>

          {loading ? (
            <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
              <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs font-semibold text-slate-500">
              لم يتم إرسال أي إشعارات بعد.
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const isExpired = Boolean(item.expiresAt && item.expiresAt < today);
                const targetLabel =
                  item.target === "all"
                    ? "جميع المهندسين"
                    : engineerLabelMap[item.target] || "مهندس محدد";

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">
                          <Users className="h-3 w-3" aria-hidden="true" />
                          {targetLabel}
                        </span>
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {TYPE_OPTIONS.find((t) => t.value === item.type)?.label || "تنبيه"}
                        </span>
                        {isExpired && (
                          <span className="rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                            منتهي الصلاحية
                          </span>
                        )}
                      </div>

                      {confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            تأكيد
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-bold text-slate-600"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label="حذف الإشعار"
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>

                    <h3 className="mt-2 text-sm font-extrabold text-slate-900">{item.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{item.body}</p>
                    <div className="tabular-nums mt-2 flex flex-wrap gap-3 text-[11px] font-semibold text-slate-500">
                      <span>أُرسل: {(item.createdAt || "").slice(0, 10)}</span>
                      {item.expiresAt && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3 w-3" aria-hidden="true" />
                          ينتهي: {item.expiresAt}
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