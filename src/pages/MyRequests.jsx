import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import RequestStepper from "../components/RequestStepper";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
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
          className="inline-flex min-h-10 items-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-primary-container"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            post_add
          </span>
          <span className="hidden sm:inline">طلب جديد</span>
        </Link>
      }
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {/* Filters */}
        <div className="flex flex-wrap gap-1.5 rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-sm shadow-sm">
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
              className={`rounded-md border px-gutter-md py-1.5 font-label text-label-md transition-colors duration-state-change ${
                filter === item.value
                  ? "border-primary bg-primary-tint text-on-primary-tint"
                  : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* List */}
        {loading ? (
          <div className="flex flex-col items-center justify-center gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest py-20 text-on-surface-variant shadow-sm">
            <span
              className="material-symbols-outlined animate-spin text-headline-md text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
            <p className="font-label text-label-md">جارٍ تحميل طلباتك...</p>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
            <span className="material-symbols-outlined text-headline-lg text-outline" aria-hidden="true">
              assignment
            </span>
            <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
              لا توجد طلبات في هذا التصنيف
            </p>
            <Link
              to="/engineer/new"
              className="mt-gutter-md inline-flex min-h-10 items-center gap-gutter-xs rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                post_add
              </span>
              <span>تقديم طلب جديد</span>
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {filtered.map((req) => {
              const st = REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.pending_review;
              const isFree = Number(req.fee || 0) <= 0;
              const activeSlot = isFree ? null : slotByRequestId[req.id];

              return (
                <article
                  key={req.id}
                  className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
                    <div>
                      <div className="flex flex-wrap items-center gap-gutter-xs">
                        <span className="tabular-nums rounded border border-outline-variant bg-surface-container-low px-2 py-0.5 font-mono text-label-sm font-bold text-on-surface">
                          {req.referenceCode || req.id.slice(-6).toUpperCase()}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 font-label text-label-sm ${st.cls}`}
                        >
                          {st.label}
                        </span>
                      </div>
                      <h2 className="mt-gutter-sm font-headline text-title-lg text-on-surface">
                        {req.serviceTitle}
                      </h2>
                      <p className="tabular-nums mt-0.5 font-label text-label-sm text-on-surface-variant">
                        الرسوم: {isFree ? "مجانية (بدون خزينة)" : `${req.fee} جنيه`} — آخر تحديث:{" "}
                        {(req.updatedAt || req.createdAt || "").slice(0, 10)}
                      </p>
                    </div>
                  </div>

                  {/* Stepper */}
                  <div className="mt-gutter-md">
                    <RequestStepper status={req.status} isFree={isFree} />
                  </div>

                  {/* Admin Feedback Note */}
                  {req.adminNote && (
                    <div
                      className={`mt-gutter-md rounded-lg border p-gutter-md font-body text-body-md leading-relaxed ${
                        req.status === "rejected"
                          ? "border-error/35 bg-error-container text-on-error-container"
                          : req.status === "needs_info"
                          ? "border-tertiary/35 bg-tertiary-container text-on-tertiary-container"
                          : "border-primary/25 bg-primary-tint text-on-primary-tint"
                      }`}
                    >
                      <span className="font-title font-bold">ملاحظة النقابة: </span>
                      {req.adminNote}
                    </div>
                  )}

                  {/* Booked Treasury Slot Card */}
                  {activeSlot && req.status !== "issued" && (
                    <div className="mt-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm rounded-lg border border-primary/25 bg-primary-tint/70 p-gutter-md">
                      <div className="flex items-center gap-gutter-sm">
                        <span
                          className="material-symbols-outlined shrink-0 text-headline-sm text-primary"
                          aria-hidden="true"
                        >
                          confirmation_number
                        </span>
                        <div>
                          <p className="font-title text-label-lg text-on-primary-tint">
                            موعد الخزينة محجوز — كود الدور:{" "}
                            <span dir="ltr" className="font-mono">
                              {activeSlot.ticketCode}
                            </span>
                          </p>
                          <p className="tabular-nums font-label text-label-sm text-on-surface-variant">
                            {activeSlot.date} — {activeSlot.timeSlot}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full border border-primary/25 bg-surface-container-lowest px-2.5 py-0.5 font-label text-label-sm text-primary">
                        {activeSlot.status === "paid" ? "تم السداد" : "بانتظار الحضور"}
                      </span>
                    </div>
                  )}

                  {/* Issued Certificate Card */}
                  {req.status === "issued" && req.certCode && (
                    <div className="mt-gutter-md flex flex-wrap items-center justify-between gap-gutter-sm rounded-lg border border-secondary/30 bg-secondary-container/60 p-gutter-md">
                      <div className="flex items-center gap-gutter-sm">
                        <span
                          className="material-symbols-outlined shrink-0 text-headline-sm text-secondary"
                          aria-hidden="true"
                        >
                          qr_code_2
                        </span>
                        <div>
                          <p className="font-title text-label-lg text-on-secondary-container">
                            صدرت الوثيقة الموثقة برمز QR
                          </p>
                          <p className="tabular-nums font-mono text-label-sm font-bold text-on-secondary-container">
                            كود التحقق: {req.certCode}
                            {!isFree && req.receiptNumber ? ` — إيصال: ${req.receiptNumber}` : ""}
                          </p>
                        </div>
                      </div>
                      <Link
                        to={`/verify/${encodeURIComponent(req.certCode)}`}
                        className="inline-flex min-h-9 items-center gap-gutter-xs rounded-md bg-secondary px-gutter-md font-label text-label-md text-on-secondary transition-opacity hover:opacity-95"
                      >
                        <span>فتح الشهادة والتحقق</span>
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          open_in_new
                        </span>
                      </Link>
                    </div>
                  )}

                  {/* Contextual Actions */}
                  <div className="mt-gutter-md flex flex-wrap items-center gap-gutter-xs border-t border-outline-variant/60 pt-gutter-sm">
                    {req.status === "draft" && (
                      <>
                        <button
                          type="button"
                          onClick={() => navigate(`/engineer/new?draft=${req.id}`)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-md bg-primary px-gutter-md font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-primary-container"
                        >
                          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                            edit
                          </span>
                          <span>استكمال المسودة</span>
                        </button>
                        {confirmDeleteId === req.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteDraft(req.id)}
                              className="inline-flex min-h-9 items-center rounded-md bg-error px-gutter-sm font-label text-label-md text-on-error"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex min-h-9 items-center rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-md text-on-surface-variant hover:bg-surface-container-low"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(req.id)}
                            className="inline-flex min-h-9 items-center gap-1 rounded-md border border-error/35 bg-error-container px-gutter-md font-label text-label-md text-on-error-container transition-opacity hover:opacity-90"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              delete
                            </span>
                            <span>حذف المسودة</span>
                          </button>
                        )}
                      </>
                    )}

                    {req.status === "needs_info" && (
                      <button
                        type="button"
                        onClick={() => navigate(`/engineer/new?edit=${req.id}`)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-md bg-tertiary px-gutter-md font-label text-label-md text-on-tertiary transition-opacity hover:opacity-95"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          edit_note
                        </span>
                        <span>تعديل وإعادة الإرسال</span>
                      </button>
                    )}

                    {!isFree && req.status === "awaiting_payment" && !activeSlot && (
                      <button
                        type="button"
                        onClick={() => {
                          setBookingReq(req);
                          setBookingForm({ date: todayIso(), timeSlot: TREASURY_PERIODS[0] });
                        }}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-md bg-primary px-gutter-md font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-primary-container"
                      >
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          calendar_month
                        </span>
                        <span>حجز موعد الخزينة واستلام رقم دور</span>
                      </button>
                    )}

                    <span className="tabular-nums mr-auto inline-flex items-center gap-1 font-label text-label-sm text-outline">
                      <span className="material-symbols-outlined text-body-lg" aria-hidden="true">
                        history
                      </span>
                      <span>{req.auditLog?.length || 0} إجراء مسجل</span>
                    </span>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Treasury Booking Modal */}
      <ModalDialog
        open={Boolean(bookingReq)}
        onClose={() => !bookingBusy && setBookingReq(null)}
        title="حجز موعد الخزينة"
        subtitle={bookingReq?.serviceTitle || ""}
        size="md"
      >
        {bookingReq && (
          <form onSubmit={handleBookSlot} className="flex flex-col gap-gutter-md font-body">
            <div className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
              <p className="font-label text-label-md text-on-surface-variant">
                قيمة الرسوم المقررة عند السداد:
              </p>
              <p className="tabular-nums mt-0.5 font-headline text-headline-sm text-primary">
                {bookingReq.fee} جنيه
              </p>
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="book-date" className="font-label text-label-lg text-on-surface">
                التاريخ المناسب
              </label>
              <input
                id="book-date"
                type="date"
                required
                min={todayIso()}
                value={bookingForm.date}
                onChange={(e) => setBookingForm((f) => ({ ...f, date: e.target.value }))}
                className="tabular-nums w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="book-slot" className="font-label text-label-lg text-on-surface">
                الفترة الزمنية
              </label>
              <select
                id="book-slot"
                value={bookingForm.timeSlot}
                onChange={(e) => setBookingForm((f) => ({ ...f, timeSlot: e.target.value }))}
                className="w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-label text-label-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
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
              className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  bookingBusy ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              >
                {bookingBusy ? "progress_activity" : "confirmation_number"}
              </span>
              <span>تأكيد الحجز وإصدار كود الدور</span>
            </button>
          </form>
        )}
      </ModalDialog>
    </AppShell>
  );
}
