import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { useAuth } from "../context/AuthContext";
import { recordSystemAuditSafe } from "../services/auditService";
import { replyToComplaint, subscribeAllComplaints } from "../services/complaintsService";
import { sendNotification } from "../services/notificationsService";

const TYPE_LABELS = {
  inquiry: "استفسار",
  complaint: "شكوى",
  suggestion: "مقترح تطوير",
};

const STATUS_META = {
  open: {
    label: "جديدة",
    cls: "border-primary/25 bg-primary-tint text-on-primary-tint",
  },
  in_progress: {
    label: "قيد المراجعة",
    cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
  },
  resolved: {
    label: "تم الرد",
    cls: "border-secondary/30 bg-secondary-container text-on-secondary-container",
  },
};

const INPUT_CLS =
  "w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20";

export default function AdminComplaints() {
  const { user, profile } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");
  const [queryText, setQueryText] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [replyStatus, setReplyStatus] = useState("resolved");
  const [replyText, setReplyText] = useState("");
  const [notifyEngineer, setNotifyEngineer] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    const unsub = subscribeAllComplaints(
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
  }, []);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      const stOk = statusFilter === "all" || item.status === statusFilter;
      const textOk =
        !q ||
        (item.subject || "").toLowerCase().includes(q) ||
        (item.message || "").toLowerCase().includes(q) ||
        (item.engineerName || "").toLowerCase().includes(q) ||
        (item.syndicateId || "").toLowerCase().includes(q);
      return stOk && textOk;
    });
  }, [items, statusFilter, queryText]);

  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) || null,
    [items, selectedId]
  );

  const openItem = (item) => {
    setSelectedId(item.id);
    setReplyStatus(item.status === "open" ? "resolved" : item.status);
    setReplyText(item.adminReply || "");
    setFeedback({ type: "", text: "" });
  };

  const handleReplySubmit = async (e) => {
    e.preventDefault();
    if (!selected) return;
    if (replyStatus === "resolved" && !replyText.trim()) {
      setFeedback({ type: "error", text: "اكتب نص الرد قبل إغلاق الرسالة." });
      return;
    }

    setSaving(true);
    setFeedback({ type: "", text: "" });
    try {
      await replyToComplaint(selected.id, {
        status: replyStatus,
        adminReply: replyText,
        repliedBy: adminName,
      });

      if (notifyEngineer && selected.engineerId && replyText.trim()) {
        try {
          await sendNotification({
            title: `رد الإدارة: ${selected.subject}`,
            body: replyText.trim().slice(0, 180),
            type: "complaint",
            link: "/engineer/complaints",
            target: selected.engineerId,
            createdBy: adminName,
          });
        } catch (notifErr) {
          console.error("Optional reply notification failed:", notifErr);
        }
      }

      await recordSystemAuditSafe({
        action: replyStatus === "resolved" ? "الرد وإغلاق شكوى/مقترح" : "تحديث حالة شكوى/مقترح",
        entity: "complaint",
        entityId: selected.id,
        summary: `${selected.subject} (${selected.engineerName || "—"})`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });

      setFeedback({ type: "success", text: "تم حفظ الرد وتحديث حالة الرسالة." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر حفظ الرد: ${err.message}` });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="صندوق الشكاوى والمقترحات"
      subtitle="مراجعة رسائل المهندسين والرد الرسمي وتوثيق الحالة"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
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
              placeholder="ابحث باسم المهندس، رقم القيد، أو موضوع الرسالة..."
              className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none transition-colors duration-state-change focus:border-primary focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { value: "all", label: `الكل (${items.length})` },
              { value: "open", label: "جديدة" },
              { value: "in_progress", label: "قيد المراجعة" },
              { value: "resolved", label: "تم الرد" },
            ].map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setStatusFilter(s.value)}
                className={`rounded-md border px-gutter-sm py-1.5 font-label text-label-md transition-colors duration-state-change ${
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
          {/* Messages List */}
          <section className="flex flex-col gap-gutter-sm lg:col-span-5">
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
                لا توجد رسائل مطابقة حالياً.
              </div>
            ) : (
              filtered.map((item) => {
                const st = STATUS_META[item.status] || STATUS_META.open;
                const isSelected = selectedId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openItem(item)}
                    className={`w-full rounded-xl border p-gutter-md text-right shadow-sm transition-colors duration-state-change ${
                      isSelected
                        ? "border-primary bg-primary-tint/50"
                        : "border-outline-variant bg-surface-container-lowest hover:border-primary/50 hover:bg-surface-container-low/50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded-md border border-outline-variant bg-surface-container-low px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                        {TYPE_LABELS[item.type] || "رسالة"}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 font-label text-label-sm ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <h3 className="mt-gutter-sm truncate font-headline text-title-md text-on-surface">
                      {item.subject}
                    </h3>
                    <p className="mt-1 line-clamp-2 font-body text-body-md text-on-surface-variant">
                      {item.message}
                    </p>
                    <p className="mt-gutter-sm font-label text-label-sm text-outline">
                      {item.engineerName} — قيد: {item.syndicateId || "—"} —{" "}
                      <span dir="ltr" className="tabular-nums inline-block">
                        {(item.createdAt || "").slice(0, 10)}
                      </span>
                    </p>
                  </button>
                );
              })
            )}
          </section>

          {/* Reply Panel */}
          <section className="lg:col-span-7">
            {!selected ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
                <span className="material-symbols-outlined text-headline-lg text-outline" aria-hidden="true">
                  forum
                </span>
                <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
                  اختر رسالة لعرضها والرد عليها
                </p>
                <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">
                  يصل الرد فوراً لصفحة المهندس ويمكنك إرفاق إشعار تنبيهي له.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
                <div className="border-b border-outline-variant/60 pb-gutter-md">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-md border border-outline-variant bg-surface-container-low px-2.5 py-0.5 font-label text-label-sm text-on-surface-variant">
                      {TYPE_LABELS[selected.type] || "رسالة"}
                    </span>
                    <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-surface-variant">
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        schedule
                      </span>
                      <span dir="ltr" className="tabular-nums">
                        {(selected.createdAt || "").slice(0, 10)}
                      </span>
                    </span>
                  </div>
                  <h2 className="mt-gutter-sm font-headline text-title-lg text-on-surface">
                    {selected.subject}
                  </h2>
                  <p className="mt-0.5 font-label text-label-md text-on-surface-variant">
                    المرسل: {selected.engineerName} (رقم القيد: {selected.syndicateId || "—"})
                  </p>
                </div>

                <div className="mt-gutter-md rounded-lg border border-outline-variant/60 bg-surface-container-low p-gutter-md font-body text-body-md leading-relaxed text-on-surface">
                  {selected.message}
                </div>

                <FeedbackBanner
                  type={feedback.type || "info"}
                  message={feedback.text}
                  onDismiss={() => setFeedback({ type: "", text: "" })}
                  className="mt-gutter-md"
                />

                <form onSubmit={handleReplySubmit} className="mt-gutter-md flex flex-col gap-gutter-sm">
                  <div>
                    <label
                      htmlFor="reply-status"
                      className="mb-1 block font-label text-label-md text-on-surface"
                    >
                      تحديث الحالة
                    </label>
                    <select
                      id="reply-status"
                      value={replyStatus}
                      onChange={(e) => setReplyStatus(e.target.value)}
                      className={INPUT_CLS}
                    >
                      <option value="open">جديدة (مفتوحة)</option>
                      <option value="in_progress">قيد المراجعة</option>
                      <option value="resolved">تم الرد والإغلاق</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="reply-text"
                      className="mb-1 block font-label text-label-md text-on-surface"
                    >
                      رد إدارة النقابة
                    </label>
                    <textarea
                      id="reply-text"
                      rows={4}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="اكتب الرد الرسمي الذي سيظهر للمهندس..."
                      className={`${INPUT_CLS} resize-none`}
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-gutter-xs font-label text-label-md text-on-surface">
                    <input
                      type="checkbox"
                      checked={notifyEngineer}
                      onChange={(e) => setNotifyEngineer(e.target.checked)}
                      className="h-4 w-4 rounded-sm accent-primary"
                    />
                    <span>إرسال إشعار تلقائي في جرس تنبيهات المهندس بالرد</span>
                  </label>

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
                    <span>حفظ الرد والتحديث</span>
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}
