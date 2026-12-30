import { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { useAuth } from "../context/AuthContext";
import { submitComplaint, subscribeMyComplaints } from "../services/complaintsService";

const TYPES = [
  { value: "inquiry", label: "استفسار" },
  { value: "complaint", label: "شكوى" },
  { value: "suggestion", label: "مقترح تطوير" },
];

const STATUS_META = {
  open: {
    label: "تم الاستلام",
    cls: "border-primary/25 bg-primary-tint text-on-primary-tint",
    icon: "schedule",
  },
  in_progress: {
    label: "قيد المراجعة",
    cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
    icon: "pending",
  },
  resolved: {
    label: "تم الرد",
    cls: "border-secondary/30 bg-secondary-container text-on-secondary-container",
    icon: "check_circle",
  },
};

function loadLandingComplaintDraft() {
  try {
    const raw = sessionStorage.getItem("syndicate_draft_complaint");
    if (!raw) return { type: "inquiry", subject: "", message: "" };
    sessionStorage.removeItem("syndicate_draft_complaint");
    const parsed = JSON.parse(raw);
    const rawType = String(parsed?.type || "");
    const type = rawType.includes("شكوى")
      ? "complaint"
      : rawType.includes("مقترح")
      ? "suggestion"
      : "inquiry";
    return {
      type,
      subject: String(parsed?.subject || ""),
      message: String(parsed?.details || parsed?.message || ""),
    };
  } catch {
    return { type: "inquiry", subject: "", message: "" };
  }
}

export default function ComplaintsPage() {
  const { user, profile } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(loadLandingComplaintDraft);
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
      <div className="grid gap-gutter-lg font-body text-on-surface lg:grid-cols-12">
        {/* Form */}
        <section className="lg:col-span-5">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <div className="flex items-center gap-gutter-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-primary/20 bg-primary-tint text-primary">
                <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                  chat_bubble_outline
                </span>
              </div>
              <div>
                <h2 className="font-headline text-title-md text-on-surface">إرسال رسالة جديدة</h2>
                <p className="font-label text-label-sm text-on-surface-variant">
                  استفسار، شكوى، أو مقترح للنقابة
                </p>
              </div>
            </div>

            <FeedbackBanner
              type={feedback.type || "info"}
              message={feedback.text}
              onDismiss={() => setFeedback({ type: "", text: "" })}
              className="mt-gutter-md"
            />

            <form onSubmit={handleSubmit} className="mt-gutter-md flex flex-col gap-gutter-md">
              <div>
                <label className="mb-1.5 block font-label text-label-lg text-on-surface">
                  نوع الرسالة
                </label>
                <div className="grid grid-cols-3 gap-gutter-xs">
                  {TYPES.map((t) => (
                    <button
                      key={t.value}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, type: t.value }))}
                      className={`rounded-md border px-2 py-2 font-label text-label-md transition-colors duration-state-change ${
                        form.type === t.value
                          ? "border-primary bg-primary-tint text-on-primary-tint"
                          : "border-outline-variant bg-surface-container-low text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="complaint-subject"
                  className="font-label text-label-lg text-on-surface"
                >
                  الموضوع
                </label>
                <input
                  id="complaint-subject"
                  type="text"
                  required
                  value={form.subject}
                  onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                  placeholder="مثال: استفسار عن طلب شهادة قيد أو حجز رحلة"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="complaint-message"
                  className="font-label text-label-lg text-on-surface"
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
                  className="w-full resize-none rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
              >
                <span
                  className={`material-symbols-outlined text-title-md ${
                    submitting ? "animate-spin" : "-scale-x-100"
                  }`}
                  aria-hidden="true"
                >
                  {submitting ? "progress_activity" : "send"}
                </span>
                <span>{submitting ? "جارٍ الإرسال..." : "إرسال للإدارة"}</span>
              </button>
            </form>
          </div>
        </section>

        {/* History */}
        <section className="lg:col-span-7">
          <h2 className="mb-gutter-sm font-headline text-title-lg text-on-surface">
            سجل رسائلي وردود الإدارة
          </h2>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest py-16 text-on-surface-variant shadow-sm">
              <span
                className="material-symbols-outlined animate-spin text-headline-md text-primary"
                aria-hidden="true"
              >
                progress_activity
              </span>
              <p className="font-label text-label-md">جارٍ التحميل...</p>
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
              <span className="material-symbols-outlined text-headline-lg text-outline" aria-hidden="true">
                forum
              </span>
              <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
                لا توجد رسائل سابقة
              </p>
              <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">
                أرسل أول استفسار أو مقترح وستتمكن من متابعة حالة الرد هنا لحظياً.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {items.map((item) => {
                const st = STATUS_META[item.status] || STATUS_META.open;
                const typeLabel = TYPES.find((t) => t.value === item.type)?.label || "رسالة";

                return (
                  <article
                    key={item.id}
                    className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <span className="inline-block rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                          {typeLabel}
                        </span>
                        <h3 className="mt-1.5 font-headline text-title-md text-on-surface">
                          {item.subject}
                        </h3>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label text-label-sm ${st.cls}`}
                      >
                        <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                          {st.icon}
                        </span>
                        <span>{st.label}</span>
                      </span>
                    </div>

                    <p className="mt-gutter-sm font-body text-body-md leading-relaxed text-on-surface-variant">
                      {item.message}
                    </p>
                    <p className="mt-gutter-sm font-label text-label-sm text-outline">
                      تاريخ الإرسال:{" "}
                      <span dir="ltr" className="tabular-nums inline-block">
                        {(item.createdAt || "").slice(0, 10)}
                      </span>
                    </p>

                    {item.adminReply && (
                      <div className="mt-gutter-md rounded-lg border border-secondary/30 bg-secondary-container/50 p-gutter-md">
                        <p className="flex items-center gap-1.5 font-title text-label-md text-on-secondary-container">
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            reply
                          </span>
                          <span>رد الإدارة ({item.repliedBy || "مسؤول النقابة"})</span>
                        </p>
                        <p className="mt-1 font-body text-body-md leading-relaxed text-on-secondary-container">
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
