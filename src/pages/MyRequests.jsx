import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FilePlus2,
  FolderKanban,
  Loader2,
  Pencil,
  QrCode,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import AppShell from "../components/AppShell";
import RequestStepper from "../components/RequestStepper";
import { useAuth } from "../context/AuthContext";
import {
  REQUEST_STATUS_META,
  deleteDraftRequest,
  subscribeMyRequests,
} from "../services/requestsService";
import {
  TREASURY_PERIODS,
  bookTreasurySlot,
  subscribeMyTreasurySlots,
} from "../services/treasuryService";
import { todayCairoIso } from "../utils/date";

const todayIso = todayCairoIso;

export default function MyRequests() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [requests, setRequests] = useState([]);
  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);
  const [bookingReq, setBookingReq] = useState(null);
  const [bookingForm, setBookingForm] = useState({
    date: todayIso(),
    timeSlot: TREASURY_PERIODS[0],
  });
  const [bookingBusy, setBookingBusy] = useState(false);
  const [feedback, setFeedback] = useState({
    type: location.state?.flash ? "success" : "",
    text: location.state?.flash || "",
  });

  useEffect(() => {
    if (!user?.uid) return undefined;
    let doneReq = false;
    let doneSlot = false;
    const finish = () => {
      if (doneReq && doneSlot) setLoading(false);
    };

    const u1 = subscribeMyRequests(
      user.uid,
      (list) => {
        setRequests(list);
        doneReq = true;
        finish();
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل الطلبات: ${err.message}` });
        doneReq = true;
        finish();
      }
    );

    const u2 = subscribeMyTreasurySlots(
      user.uid,
      (list) => {
        setSlots(list);
        doneSlot = true;
        finish();
      },
      () => {
        doneSlot = true;
        finish();
      }
    );

    return () => {
      u1();
      u2();
    };
  }, [user?.uid]);

  const slotByRequestId = useMemo(() => {
    const map = {};
    slots.forEach((slot) => {
      if (slot.requestId && slot.status !== "cancelled") {
        map[slot.requestId] = slot;
      }
    });
    return map;
  }, [slots]);

  const filtered = useMemo(() => {
    if (filter === "all") return requests;
    if (filter === "active") {
      return requests.filter((r) =>
        ["pending_review", "needs_info", "awaiting_payment"].includes(r.status)
      );
    }
    return requests.filter((r) => r.status === filter);
  }, [requests, filter]);

  const handleDeleteDraft = async (reqId) => {
    try {
      await deleteDraftRequest(reqId);
      setConfirmDeleteId(null);
      setFeedback({ type: "success", text: "تم حذف المسودة." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر حذف المسودة: ${err.message}` });
    }
  };

  const handleBookSlot = async (e) => {
    e.preventDefault();
    if (!bookingReq) return;
    setBookingBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const created = await bookTreasurySlot({
        request: bookingReq,
        engineer: {
          id: user.uid,
          fullName: profile?.fullName || user.displayName || user.email,
          email: user.email,
          syndicateId: profile?.syndicateId || "—",
          division: profile?.division || "—",
          branch: profile?.branch || "—",
        },
        date: bookingForm.date,
        timeSlot: bookingForm.timeSlot,
      });
      setBookingReq(null);
      setFeedback({
        type: "success",
        text: `تم حجز موعد الخزينة بنجاح — كود الدور: ${created.ticketCode} بتاريخ ${created.date}.`,
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر حجز الموعد: ${err.message}` });
    } finally {
      setBookingBusy(false);
    }
  };

  return (
    <AppShell
      title="طلباتي ومتابعة الحالة"
      subtitle="تتبع لحظي لمراحل التنفيذ وحجز موعد الخزينة"
      headerAction={
        <Link
          to="/engineer/new"
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-700 px-3 text-xs font-extrabold text-white hover:bg-blue-800"
        >
          <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">طلب جديد</span>
        </Link>
      }
    >
      <div className="space-y-5">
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
            <span className="flex-1">{feedback.text}</span>
            <button
              type="button"
              onClick={() => setFeedback({ type: "", text: "" })}
              aria-label="إغلاق التنبيه"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { value: "all", label: `الكل (${requests.length})` },
            { value: "active", label: "قيد المتابعة" },
            { value: "draft", label: "مسودات" },
            { value: "issued", label: "صادرة" },
          ].map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => setFilter(item.value)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition ${
                filter === item.value
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* List */}
        {loading ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-slate-500">
            <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
            <p className="mt-2 text-xs font-semibold">جاري تحميل طلباتك...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <FolderKanban className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-slate-800">لا توجد طلبات في هذا التصنيف</p>
            <Link
              to="/engineer/new"
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-extrabold text-white hover:bg-blue-800"
            >
              <FilePlus2 className="h-3.5 w-3.5" aria-hidden="true" />
              تقديم طلب جديد
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((req) => {
              const st = REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.pending_review;
              const activeSlot = slotByRequestId[req.id];

              return (
                <article
                  key={req.id}
                  className="rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="tabular-nums rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                          {req.referenceCode || req.id.slice(-6).toUpperCase()}
                        </span>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>
                      <h2 className="mt-2 text-base font-extrabold text-slate-900">
                        {req.serviceTitle}
                      </h2>
                      <p className="tabular-nums mt-0.5 text-[11px] font-semibold text-slate-500">
                        الرسوم: {req.fee > 0 ? `${req.fee} جنيه` : "مجانية"} — آخر تحديث:{" "}
                        {(req.updatedAt || req.createdAt || "").slice(0, 10)}
                      </p>
                    </div>
                  </div>

                  {/* Stepper */}
                  <div className="mt-4">
                    <RequestStepper status={req.status} />
                  </div>

                  {/* Admin Feedback Note */}
                  {req.adminNote && (
                    <div
                      className={`mt-3 rounded-xl border p-3 text-xs leading-relaxed ${
                        req.status === "rejected"
                          ? "border-rose-200 bg-rose-50 text-rose-900"
                          : req.status === "needs_info"
                          ? "border-amber-200 bg-amber-50 text-amber-900"
                          : "border-blue-100 bg-blue-50 text-blue-900"
                      }`}
                    >
                      <span className="font-extrabold">ملاحظة النقابة: </span>
                      {req.adminNote}
                    </div>
                  )}

                  {/* Booked Treasury Slot Card */}
                  {activeSlot && req.status !== "issued" && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/70 p-3.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <Ticket className="h-5 w-5 shrink-0 text-indigo-700" aria-hidden="true" />
                        <div>
                          <p className="font-extrabold text-indigo-900">
                            موعد الخزينة محجوز — كود الدور:{" "}
                            <span dir="ltr" className="font-mono">
                              {activeSlot.ticketCode}
                            </span>
                          </p>
                          <p className="tabular-nums text-[11px] font-semibold text-indigo-800">
                            {activeSlot.date} — {activeSlot.timeSlot}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full border border-indigo-200 bg-white px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
                        {activeSlot.status === "paid" ? "تم السداد" : "بانتظار الحضور"}
                      </span>
                    </div>
                  )}

                  {/* Issued Certificate Card */}
                  {req.status === "issued" && req.certCode && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs">
                      <div className="flex items-center gap-2.5">
                        <QrCode className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
                        <div>
                          <p className="font-extrabold text-emerald-900">
                            صدرت الوثيقة الموثقة برمز QR
                          </p>
                          <p className="tabular-nums font-mono text-[11px] font-bold text-emerald-800">
                            كود التحقق: {req.certCode}
                            {req.receiptNumber ? ` — إيصال: ${req.receiptNumber}` : ""}
                          </p>
                        </div>
                      </div>
                      <Link
                        to={`/verify/${encodeURIComponent(req.certCode)}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                      >
                        فتح الشهادة والتحقق
                        <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  )}

                  {/* Contextual Actions */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                    {req.status === "draft" && (
                      <>
                        <button
                          type="button"
                          onClick={() => navigate(`/engineer/new?draft=${req.id}`)}
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          استكمال المسودة
                        </button>
                        {confirmDeleteId === req.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteDraft(req.id)}
                              className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-bold text-white"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-bold text-slate-600"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(req.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            حذف المسودة
                          </button>
                        )}
                      </>
                    )}

                    {req.status === "needs_info" && (
                      <button
                        type="button"
                        onClick={() => navigate(`/engineer/new?edit=${req.id}`)}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        تعديل وإعادة الإرسال
                      </button>
                    )}

                    {req.status === "awaiting_payment" && !activeSlot && (
                      <button
                        type="button"
                        onClick={() => {
                          setBookingReq(req);
                          setBookingForm({ date: todayIso(), timeSlot: TREASURY_PERIODS[0] });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-indigo-800"
                      >
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        حجز موعد الخزينة واستلام رقم دور
                      </button>
                    )}

                    <span className="tabular-nums mr-auto inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                      <Clock className="h-3 w-3" aria-hidden="true" />
                      {req.auditLog?.length || 0} إجراء مسجل
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Treasury Booking Modal */}
      {bookingReq && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setBookingReq(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">حجز موعد الخزينة</h2>
                <p className="mt-0.5 text-xs text-slate-600">{bookingReq.serviceTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setBookingReq(null)}
                aria-label="إغلاق نافذة الحجز"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleBookSlot} className="mt-4 space-y-3.5">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                <p className="font-semibold text-slate-600">قيمة الرسوم المقررة عند السداد:</p>
                <p className="tabular-nums mt-0.5 text-lg font-extrabold text-slate-900">
                  {bookingReq.fee} جنيه
                </p>
              </div>

              <div>
                <label htmlFor="book-date" className="mb-1 block text-xs font-bold text-slate-700">
                  التاريخ المناسب
                </label>
                <input
                  id="book-date"
                  type="date"
                  required
                  min={todayIso()}
                  value={bookingForm.date}
                  onChange={(e) => setBookingForm((f) => ({ ...f, date: e.target.value }))}
                  className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-bold outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>

              <div>
                <label htmlFor="book-slot" className="mb-1 block text-xs font-bold text-slate-700">
                  الفترة الزمنية
                </label>
                <select
                  id="book-slot"
                  value={bookingForm.timeSlot}
                  onChange={(e) => setBookingForm((f) => ({ ...f, timeSlot: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
                >
                  {TREASURY_PERIODS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={bookingBusy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-indigo-800 disabled:opacity-60"
              >
                {bookingBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Ticket className="h-4 w-4" aria-hidden="true" />
                )}
                تأكيد الحجز وإصدار كود الدور
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}