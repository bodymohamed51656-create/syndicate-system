import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Search,
  Send,
} from "lucide-react";
import AppShell from "../components/AppShell";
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
  open: { label: "جديدة", cls: "border-blue-200 bg-blue-50 text-blue-700" },
  in_progress: { label: "قيد المراجعة", cls: "border-amber-200 bg-amber-50 text-amber-800" },
  resolved: { label: "تم الرد", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
};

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
            type: "info",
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
      <div className="space-y-4">
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث باسم المهندس، رقم القيد، أو موضوع الرسالة..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2 pl-3 pr-10 text-sm font-semibold outline-none focus:border-blue-600 focus:bg-white"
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
                className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === s.value
                    ? "border-blue-600 bg-blue-50 text-blue-700"
                    : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          {/* Messages List */}
          <section className="space-y-2.5 lg:col-span-5">
            {loading ? (
              <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
                <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs font-semibold text-slate-500">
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
                    className={`w-full rounded-2xl border p-4 text-right transition ${
                      isSelected
                        ? "border-blue-600 bg-blue-50/40"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {TYPE_LABELS[item.type] || "رسالة"}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <h3 className="mt-2 truncate text-sm font-extrabold text-slate-900">
                      {item.subject}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-600">{item.message}</p>
                    <p className="tabular-nums mt-2 text-[11px] font-semibold text-slate-500">
                      {item.engineerName} — قيد: {item.syndicateId || "—"} —{" "}
                      {(item.createdAt || "").slice(0, 10)}
                    </p>
                  </button>
                );
              })
            )}
          </section>

          {/* Reply Panel */}
          <section className="lg:col-span-7">
            {!selected ? (
              <div className="flex h-full min-h-[260px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <MessageSquare className="h-9 w-9 text-slate-400" aria-hidden="true" />
                <p className="mt-3 text-sm font-bold text-slate-800">اختر رسالة لعرضها والرد عليها</p>
                <p className="mt-1 text-xs text-slate-500">
                  يصل الرد فوراً لصفحة المهندس ويمكنك إرفاق إشعار تنبيهي له.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="border-b border-slate-100 pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                      {TYPE_LABELS[selected.type] || "رسالة"}
                    </span>
                    <span className="tabular-nums inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {(selected.createdAt || "").slice(0, 10)}
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-extrabold text-slate-900">
                    {selected.subject}
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-slate-600">
                    المرسل: {selected.engineerName} (رقم القيد: {selected.syndicateId || "—"})
                  </p>
                </div>

                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800">
                  {selected.message}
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

                <form onSubmit={handleReplySubmit} className="mt-4 space-y-3.5">
                  <div>
                    <label
                      htmlFor="reply-status"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      تحديث الحالة
                    </label>
                    <select
                      id="reply-status"
                      value={replyStatus}
                      onChange={(e) => setReplyStatus(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                    >
                      <option value="open">جديدة (مفتوحة)</option>
                      <option value="in_progress">قيد المراجعة</option>
                      <option value="resolved">تم الرد والإغلاق</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="reply-text"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      رد إدارة النقابة
                    </label>
                    <textarea
                      id="reply-text"
                      rows={4}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="اكتب الرد الرسمي الذي سيظهر للمهندس..."
                      className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-medium outline-none focus:border-blue-600 focus:bg-white"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                    <input
                      type="checkbox"
                      checked={notifyEngineer}
                      onChange={(e) => setNotifyEngineer(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-blue-700"
                    />
                    إرسال إشعار تلقائي في جرس تنبيهات المهندس بالرد
                  </label>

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
                    حفظ الرد والتحديث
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