import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AppShell from "../components/AppShell";
import RequestStepper from "../components/RequestStepper";
import RequestRatingBar from "../components/requests/RequestRatingBar";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
import { RequestCardsSkeleton } from "../components/ui/SkeletonLoaders";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import {
  submitServiceRating,
  subscribeMyServiceRatings,
} from "../services/ratingsService";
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
import { getServiceIcon } from "../utils/serviceVisuals";

const todayIso = todayCairoIso;

const STATUS_PILL_STYLES = {
  draft: "border-border-subtle bg-surface-container-low text-ink-secondary",
  pending_review: "border-primary-soft bg-primary-tint text-on-primary-tint",
  needs_info: "border-warning-border bg-warning-surface text-warning-ink",
  awaiting_payment: "border-primary-soft bg-primary-tint text-primary",
  issued: "border-success-border bg-success-tint text-success-ink",
  rejected: "border-danger-border bg-danger-surface text-danger-ink",
};

export default function MyRequests() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [requests, setRequests] = useState([]);
  const [slots, setSlots] = useState([]);
  const [ratingsMap, setRatingsMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [expandedAuditId, setExpandedAuditId] = useState(null);
  const [copiedCode, setCopiedCode] = useState("");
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

    const u3 = subscribeMyServiceRatings(
      user.uid,
      setRatingsMap,
      () => setRatingsMap({})
    );

    return () => {
      u1();
      u2();
      u3();
    };
  }, [user?.uid]);

  const handleSubmitRating = async ({ request, rating, comment }) => {
    try {
      await submitServiceRating({
        request,
        engineerId: user.uid,
        rating,
        comment,
      });
      toast.success("شكراً لتقييمك! تم تسجيل رأيك بنجاح.");
    } catch (err) {
      toast.error(err?.message || "تعذر حفظ التقييم حالياً.");
    }
  };

  const slotByRequestId = useMemo(() => {
    const map = {};
    slots.forEach((slot) => {
      if (slot.requestId && slot.status !== "cancelled") {
        map[slot.requestId] = slot;
      }
    });
    return map;
  }, [slots]);

  const counts = useMemo(() => {
    let active = 0;
    let draft = 0;
    let issued = 0;
    requests.forEach((r) => {
      if (["pending_review", "needs_info", "awaiting_payment"].includes(r.status)) active += 1;
      else if (r.status === "draft") draft += 1;
      else if (r.status === "issued") issued += 1;
    });
    return { all: requests.length, active, draft, issued };
  }, [requests]);

  const filtered = useMemo(() => {
    if (filter === "all") return requests;
    if (filter === "active") {
      return requests.filter((r) =>
        ["pending_review", "needs_info", "awaiting_payment"].includes(r.status)
      );
    }
    return requests.filter((r) => r.status === filter);
  }, [requests, filter]);

  const handleCopyCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      toast.success(`تم نسخ كود التحقق ${code}`);
      window.setTimeout(() => setCopiedCode(""), 2000);
    } catch {
      toast.warning(`كود التحقق: ${code}`);
    }
  };

  const handleDeleteDraft = async (reqId) => {
    try {
      await deleteDraftRequest(reqId);
      setConfirmDeleteId(null);
      toast.success("تم حذف المسودة بنجاح.");
      setFeedback({ type: "success", text: "تم حذف المسودة." });
    } catch (err) {
      toast.error(`تعذر حذف المسودة: ${err.message}`);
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
      const msg = `تم حجز موعد الخزينة بنجاح — كود الدور: ${created.ticketCode} بتاريخ ${created.date}.`;
      toast.success(msg);
      setFeedback({ type: "success", text: msg });
    } catch (err) {
      toast.error(`تعذر حجز الموعد: ${err.message}`);
      setFeedback({ type: "error", text: `تعذر حجز الموعد: ${err.message}` });
    } finally {
      setBookingBusy(false);
    }
  };

  return (
    <AppShell
      title="طلباتي ومتابعة الحالة"
      subtitle="تتبع لحظي لمراحل تنفيذ معاملاتك وحجز مواعيد الخزينة"
      headerAction={
        <Link
          to="/engineer/new"
          className="hidden min-h-[40px] items-center gap-2 rounded-lg bg-primary px-4 py-2 font-body text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container sm:inline-flex"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
            note_add
          </span>
          <span>طلب جديد</span>
        </Link>
      }
    >
      <div className="flex flex-col gap-5 font-body text-on-surface">
        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {/* Filter Bar (Horizontal Swipe on Mobile) */}
        <div
          role="tablist"
          aria-label="تصفية الطلبات"
          className="scrollbar-none flex flex-nowrap items-center gap-2 overflow-x-auto rounded-2xl border border-border-subtle bg-white p-2 shadow-[0_2px_10px_-4px_rgba(var(--theme-primary-dark-rgb),0.05)] sm:flex-wrap sm:p-2.5"
        >
          {[
            { value: "all", label: "الكل", count: counts.all },
            { value: "active", label: "قيد المتابعة", count: counts.active },
            { value: "draft", label: "مسودات", count: counts.draft },
            { value: "issued", label: "صادرة", count: counts.issued },
          ].map((item) => {
            const active = filter === item.value;
            return (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.value)}
                className={`inline-flex min-h-[38px] shrink-0 items-center gap-2 rounded-xl px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active
                    ? "bg-primary text-on-primary shadow-sm"
                    : "text-ink-secondary hover:bg-surface-container-low hover:text-on-primary-tint"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`tabular-nums rounded-full px-2 py-0.5 text-xs font-bold ${
                    active ? "bg-white/20 text-white" : "bg-primary-tint text-on-primary-tint"
                  }`}
                >
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* List */}
        {loading ? (
          <RequestCardsSkeleton count={3} />
        ) : filtered.length === 0 ? (
          <EmptyStateVisual
            icon="description"
            title="لا توجد طلبات في هذا التصنيف"
            description="يمكنك بدء طلب خدمة نقابية جديدة ومتابعة جميع مراحل تنفيذه من هنا."
            action={
              <Link
                to="/engineer/new"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  note_add
                </span>
                <span>تقديم طلب جديد</span>
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col gap-5">
            {filtered.map((req) => {
              const st = REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.pending_review;
              const pillCls = STATUS_PILL_STYLES[req.status] || STATUS_PILL_STYLES.pending_review;
              const isFree = Number(req.fee || 0) <= 0;
              const activeSlot = isFree ? null : slotByRequestId[req.id];
              const serviceIcon = getServiceIcon(req);
              const updatedDate = (req.updatedAt || req.createdAt || "").slice(0, 10) || "—";
              const refCode = req.referenceCode || req.id.slice(-6).toUpperCase();
              const auditCount = req.auditLog?.length || 0;
              const isAuditOpen = expandedAuditId === req.id;

              return (
                <article
                  key={req.id}
                  className="rounded-2xl border border-border-subtle bg-white p-4 shadow-[0_2px_12px_-6px_rgba(var(--theme-primary-dark-rgb),0.06)] transition-colors hover:border-outline-variant sm:p-6"
                >
                  {/* Balanced Card Header */}
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary-tint text-on-primary-tint">
                        <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                          {serviceIcon}
                        </span>
                      </div>
                      <div className="flex min-w-0 flex-col gap-1">
                        <h2 className="font-headline text-[18px] font-bold leading-snug text-on-surface sm:text-[19px]">
                          {req.serviceTitle}
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-ink-secondary">
                          <span
                            className={`font-semibold ${
                              isFree ? "text-secondary" : "tabular-nums text-on-surface"
                            }`}
                          >
                            {isFree ? "مجانية" : `الرسوم: ${req.fee} جنيه`}
                          </span>
                          <span aria-hidden="true" className="text-outline-variant">
                            •
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span>آخر تحديث:</span>
                            <span dir="ltr" className="tabular-nums font-medium text-on-surface">
                              {updatedDate}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Reference Code & Status Pill */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                      <span
                        dir="ltr"
                        className="tabular-nums rounded-lg border border-border-subtle bg-surface px-2.5 py-1 font-mono text-xs font-medium text-ink-secondary"
                      >
                        {refCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${pillCls}`}
                      >
                        {req.status === "issued" && (
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            verified
                          </span>
                        )}
                        <span>{st.label}</span>
                      </span>
                    </div>
                  </div>

                  {/* Continuous Stepper */}
                  <div className="mt-5">
                    <RequestStepper status={req.status} isFree={isFree} />
                  </div>

                  {/* Admin Feedback Note */}
                  {req.adminNote && (
                    <div
                      className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-[1.8] ${
                        req.status === "rejected"
                          ? "border-danger-border bg-danger-surface text-danger-ink"
                          : req.status === "needs_info"
                          ? "border-warning-border bg-warning-surface text-warning-ink"
                          : "border-primary-soft bg-surface-container-low text-on-primary-tint"
                      }`}
                    >
                      <span
                        className="material-symbols-outlined mt-0.5 shrink-0 text-[18px]"
                        aria-hidden="true"
                      >
                        info
                      </span>
                      <div>
                        <span className="font-headline font-bold">ملاحظة النقابة: </span>
                        <span>{req.adminNote}</span>
                      </div>
                    </div>
                  )}

                  {/* Booked Treasury Slot Card */}
                  {activeSlot && req.status !== "issued" && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary-soft bg-surface-container-low px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-tint text-primary">
                          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                            confirmation_number
                          </span>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <p className="font-headline text-sm font-bold text-on-primary-tint">
                            موعد الخزينة محجوز — كود الدور:{" "}
                            <span
                              dir="ltr"
                              className="inline-block rounded bg-white px-2 py-0.5 font-mono text-xs font-semibold text-primary"
                            >
                              {activeSlot.ticketCode}
                            </span>
                          </p>
                          <p className="text-xs text-ink-secondary">
                            <span dir="ltr" className="tabular-nums font-medium">
                              {activeSlot.date}
                            </span>{" "}
                            • {activeSlot.timeSlot}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full border border-primary-soft bg-white px-3 py-1 text-xs font-semibold text-primary">
                        {activeSlot.status === "paid" ? "تم السداد" : "بانتظار الحضور"}
                      </span>
                    </div>
                  )}

                  {/* Issued Certificate Bar */}
                  {req.status === "issued" && req.certCode && (
                    <div className="mt-4 flex flex-col justify-between gap-3.5 rounded-xl border border-success-border bg-success-surface px-4 py-3.5 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-success-tint text-secondary">
                          <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
                            qr_code_2
                          </span>
                        </div>
                        <div className="flex min-w-0 flex-col gap-1">
                          <p className="font-headline text-[14.5px] font-bold text-on-secondary-container">
                            صدرت الوثيقة الموثّقة برمز QR
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-success-ink">
                            <span className="inline-flex items-center gap-1.5">
                              <span>كود التحقق:</span>
                              <span
                                dir="ltr"
                                className="tabular-nums rounded-md border border-success-border bg-white px-2 py-0.5 font-mono text-[12px] font-semibold text-on-secondary-container"
                              >
                                {req.certCode}
                              </span>
                            </span>
                            {!isFree && req.receiptNumber && (
                              <span className="inline-flex items-center gap-1.5">
                                <span>الإيصال:</span>
                                <span
                                  dir="ltr"
                                  className="tabular-nums rounded-md border border-success-border bg-white px-2 py-0.5 font-mono text-[12px] font-medium text-on-surface"
                                >
                                  {req.receiptNumber}
                                </span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
                        <button
                          type="button"
                          onClick={() => handleCopyCode(req.certCode)}
                          title="نسخ كود التحقق"
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-success-border bg-white px-3 py-1.5 text-xs font-semibold text-success-ink transition-colors hover:bg-success-tint sm:min-h-[38px] sm:flex-initial sm:rounded-lg"
                        >
                          <span
                            className={`material-symbols-outlined text-[16px] ${
                              copiedCode === req.certCode ? "text-secondary" : ""
                            }`}
                            aria-hidden="true"
                          >
                            {copiedCode === req.certCode ? "check" : "content_copy"}
                          </span>
                          <span>{copiedCode === req.certCode ? "تم النسخ" : "نسخ الكود"}</span>
                        </button>
                        <Link
                          to={`/verify/${encodeURIComponent(req.certCode)}`}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container sm:min-h-[38px] sm:flex-initial sm:rounded-lg"
                        >
                          <span>فتح الشهادة والتحقق</span>
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            open_in_new
                          </span>
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Service Satisfaction Rating for Issued Requests */}
                  {req.status === "issued" && (
                    <RequestRatingBar
                      request={req}
                      existingRating={ratingsMap[req.id] || null}
                      onSubmit={handleSubmitRating}
                    />
                  )}

                  {/* Footer Actions & Expandable Audit Log */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-primary-tint pt-3.5">
                    {req.status === "draft" && (
                      <>
                        <button
                          type="button"
                          onClick={() => navigate(`/engineer/new?draft=${req.id}`)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container"
                        >
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            edit_document
                          </span>
                          <span>استكمال المسودة</span>
                        </button>
                        {confirmDeleteId === req.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteDraft(req.id)}
                              className="inline-flex min-h-[38px] items-center rounded-lg bg-error px-3.5 py-1.5 text-xs font-semibold text-on-error"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex min-h-[38px] items-center rounded-lg border border-border-subtle bg-white px-3.5 py-1.5 text-xs font-semibold text-ink-secondary hover:bg-surface"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(req.id)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-danger-border bg-danger-surface px-3.5 py-1.5 text-xs font-semibold text-danger-ink transition-colors hover:bg-error-container"
                          >
                            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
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
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-tertiary px-4 py-1.5 text-xs font-semibold text-on-tertiary transition-opacity hover:opacity-95"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          edit_document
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
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-primary px-4 py-1.5 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-container"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          calendar_today
                        </span>
                        <span>حجز موعد الخزينة واستلام رقم دور</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={auditCount === 0}
                      onClick={() => setExpandedAuditId(isAuditOpen ? null : req.id)}
                      className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-primary-tint disabled:cursor-default disabled:hover:bg-transparent"
                    >
                      <span
                        className="material-symbols-outlined text-[16px] text-primary"
                        aria-hidden="true"
                      >
                        history
                      </span>
                      <span className="tabular-nums">سجل الإجراءات ({auditCount})</span>
                      {auditCount > 0 && (
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          {isAuditOpen ? "expand_less" : "expand_more"}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Expanded Audit Timeline */}
                  {isAuditOpen && auditCount > 0 && (
                    <ol className="mt-3 flex flex-col gap-2 rounded-xl border border-border-subtle bg-surface p-3.5 text-xs">
                      {req.auditLog.map((entry, idx) => (
                        <li
                          key={`${entry.at || idx}-${idx}`}
                          className="flex flex-col justify-between gap-1 border-b border-primary-tint pb-2 last:border-b-0 last:pb-0 sm:flex-row sm:items-center"
                        >
                          <div className="flex flex-col gap-0.5">
                            <span className="font-semibold text-on-surface">{entry.action}</span>
                            {entry.note && <span className="text-ink-secondary">{entry.note}</span>}
                          </div>
                          <div className="flex shrink-0 items-center gap-2 text-ink-muted">
                            <span>{entry.by || "النظام"}</span>
                            <span aria-hidden="true">•</span>
                            <span dir="ltr" className="tabular-nums font-mono text-[11px]">
                              {(entry.at || "").slice(0, 16).replace("T", " ")}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  )}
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
            <div className="rounded-xl border border-border-subtle bg-surface p-4">
              <p className="text-xs font-semibold text-ink-secondary">
                قيمة الرسوم المقررة عند السداد:
              </p>
              <p className="tabular-nums mt-1 font-headline text-2xl font-bold text-primary">
                {bookingReq.fee} جنيه
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="book-date" className="text-sm font-semibold text-on-surface">
                التاريخ المناسب
              </label>
              <input
                id="book-date"
                type="date"
                required
                min={todayIso()}
                value={bookingForm.date}
                onChange={(e) => setBookingForm((f) => ({ ...f, date: e.target.value }))}
                className="tabular-nums w-full rounded-lg border border-outline-variant bg-white px-3.5 py-2.5 text-sm text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary-tint"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="book-slot" className="text-sm font-semibold text-on-surface">
                الفترة الزمنية
              </label>
              <select
                id="book-slot"
                value={bookingForm.timeSlot}
                onChange={(e) => setBookingForm((f) => ({ ...f, timeSlot: e.target.value }))}
                className="w-full rounded-lg border border-outline-variant bg-white px-3.5 py-2.5 text-sm text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary-tint"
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
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-on-primary transition-colors hover:bg-primary-container disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-[18px] ${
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
