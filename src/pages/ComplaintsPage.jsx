import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CornerDownLeft,
  Loader2,
  MessageSquare,
  Send,
} from "lucide-react";
import AppShell from "../components/AppShell";
import { useAuth } from "../context/AuthContext";
import { submitComplaint, subscribeMyComplaints } from "../services/complaintsService";

const TYPES = [
  { value: "inquiry", label: "استفسار" },
  { value: "complaint", label: "شكوى" },
  { value: "suggestion", label: "مقترح تطوير" },
];

const STATUS_META = {
  open: { label: "تم الاستلام", cls: "border-blue-200 bg-blue-50 text-blue-700", icon: Clock },
  in_progress: {
    label: "قيد المراجعة",
    cls: "border-amber-200 bg-amber-50 text-amber-800",
    icon: Clock,
  },
  resolved: {
    label: "تم الرد",
    cls: "border-emerald-200 bg-emerald-50 text-emerald-700",
    icon: CheckCircle2,
  },
};

export default function ComplaintsPage() {
  const { user, profile } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ type: "inquiry", subject: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    if (!user?.uid) return undefined;
    const unsub = subscribeMyComplaints(
      user.uid,
      (list) => {
        setItems(list);
        setLoading(false);
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل الرسائل: ${err.message}` });
        setLoading(false);
      }
    );
    return () => unsub();
  }, [user?.uid]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFeedback({ type: "", text: "" });
    if (!form.subject.trim() || !form.message.trim()) {
      setFeedback({ type: "error", text: "اكتب عنوان الرسالة وتفاصيلها أولاً." });
      return;
    }

    setSubmitting(true);
    try {
      await submitComplaint({
        engineerId: user.uid,
        engineerName: profile?.fullName || user.displayName || user.email,
        syndicateId: profile?.syndicateId || "—",
        type: form.type,
        subject: form.subject,
        message: form.message,
      });
      setForm({ type: "inquiry", subject: "", message: "" });
      setFeedback({
        type: "success",
        text: "تم إرسال رسالتك بنجاح إلى إدارة النقابة وستظهر لك حالة الرد هنا.",
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الإرسال: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell title="الشكاوى والمقترحات" subtitle="قناة تواصل موثقة مع إدارة النقابة">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Form */}
        <section className="lg:col-span-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-700">
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-slate-900">إرسال رسالة جديدة</h2>
                <p className="text-[11px] text-slate-500">استفسار، شكوى، أو مقترح للنقابة</p>
              </div>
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

            <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">نوع الرسالة</label>
                <div className="grid grid-cols-3 gap-2">
                  {TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, type: t.value }))}
                      className={`rounded-lg border px-2 py-2 text-xs font-bold transition ${
                        form.type === t.value
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="complaint-subject"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  الموضوع
                </label>
                <input
                  id="complaint-subject"
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                  placeholder="مثال: استفسار عن تجديد الاشتراك"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-semibold outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="complaint-message"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  التفاصيل
                </label>
                <textarea
                  id="complaint-message"
                  rows={4}
                  required
                  value={form.message}
                  onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                  placeholder="اكتب رسالتك بوضوح ليتمكن فريق النقابة من الرد عليك..."
                  className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-blue-800 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    جاري الإرسال...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    إرسال للإدارة
                  </>
                )}
              </button>
            </form>
          </div>
        </section>

        {/* History */}
        <section className="lg:col-span-7">
          <h2 className="mb-3 text-sm font-extrabold text-slate-900">سجل رسائلي وردود الإدارة</h2>

          {loading ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-slate-500">
              <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
              <p className="mt-2 text-xs font-semibold">جاري التحميل...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
              <MessageSquare className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-bold text-slate-800">لا توجد رسائل سابقة</p>
              <p className="mt-1 text-xs text-slate-500">
                أرسل أول استفسار أو مقترح وستتمكن من متابعة حالة الرد هنا لحظياً.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const st = STATUS_META[item.status] || STATUS_META.open;
                const StatusIcon = st.icon;
                const typeLabel = TYPES.find((t) => t.value === item.type)?.label || "رسالة";

                return (
                  <article
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                          {typeLabel}
                        </span>
                        <h3 className="mt-1.5 text-sm font-extrabold text-slate-900">
                          {item.subject}
                        </h3>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold ${st.cls}`}
                      >
                        <StatusIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        {st.label}
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-700">{item.message}</p>
                    <p className="tabular-nums mt-2 text-[11px] font-semibold text-slate-400">
                      تاريخ الإرسال: {(item.createdAt || "").slice(0, 10)}
                    </p>

                    {item.adminReply && (
                      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                        <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-emerald-800">
                          <CornerDownLeft className="h-3.5 w-3.5" aria-hidden="true" />
                          رد الإدارة ({item.repliedBy || "مسؤول النقابة"})
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-emerald-900">
                          {item.adminReply}
                        </p>
                      </div>
                    )}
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