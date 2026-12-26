import { useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Award,
  BadgeCheck,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  CreditCard,
  ExternalLink,
  FileCheck2,
  FileEdit,
  FilePlus2,
  FileText,
  History,
  Info,
  Loader2,
  QrCode,
  RefreshCw,
  Stethoscope,
  Ticket,
  Trash2,
  UserCog,
} from "lucide-react";
import AppShell from "../components/AppShell";
import RequestStepper from "../components/RequestStepper";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
import { RequestCardsSkeleton } from "../components/ui/SkeletonLoaders";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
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

const STATUS_PILL_STYLES = {
  draft: "border-[#DCDDF0] bg-[#F3F2FE] text-[#3B3E4D]",
  pending_review: "border-[#C4CEFF] bg-[#EFEFFF] text-[#002682]",
  needs_info: "border-[#F2CFA0] bg-[#FFF7EB] text-[#8A4B08]",
  awaiting_payment: "border-[#C4CEFF] bg-[#EFEFFF] text-[#0037B0]",
  issued: "border-[#B4E8D0] bg-[#EAFBF3] text-[#005238]",
  rejected: "border-[#F5C2C7] bg-[#FFF1F2] text-[#9F1239]",
};

function getServiceIcon(req) {
  const text = `${req?.serviceId || ""} ${req?.serviceCategory || ""} ${req?.serviceTitle || ""}`.toLowerCase();
  if (/كارنيه|كارنية|card|بدل فاقد/.test(text)) return CreditCard;
  if (/طب|روشت|صح|health|medical/.test(text)) return Stethoscope;
  if (/اشتراك|تجديد|مالي|رسوم|renew|sub/.test(text)) return RefreshCw;
  if (/شهاد[ةه]|قيد|cert/.test(text)) return Award;
  if (/تحديث|بيانات|ملف|عضوي|update|profile/.test(text)) return UserCog;
  if (/إفاد[ةه]|افاد[ةه]|خطاب/.test(text)) return FileCheck2;
  return FileText;
}

export default function MyRequests() {
  const { user, profile } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const [requests, setRequests] = useState([]);
  const [slots, setSlots] = useState([]);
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
          className="hidden min-h-[40px] items-center gap-2 rounded-lg bg-[#0037B0] px-4 py-2 font-['IBM_Plex_Sans_Arabic',sans-serif] text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] sm:inline-flex"
        >
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />
          <span>طلب جديد</span>
        </Link>
      }
    >
      <div className="flex flex-col gap-5 font-['IBM_Plex_Sans_Arabic',sans-serif] text-[#1A1B23]">
        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {/* Filter Bar (Horizontal Swipe on Mobile) */}
        <div
          role="tablist"
          aria-label="تصفية الطلبات"
          className="scrollbar-none flex flex-nowrap items-center gap-2 overflow-x-auto rounded-2xl border border-[#DCDDF0] bg-white p-2 shadow-[0_2px_10px_-4px_rgba(0,38,130,0.05)] sm:flex-wrap sm:p-2.5"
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
                    ? "bg-[#0037B0] text-white shadow-sm"
                    : "text-[#3B3E4D] hover:bg-[#F3F2FE] hover:text-[#002682]"
                }`}
              >
                <span>{item.label}</span>
                <span
                  className={`tabular-nums rounded-full px-2 py-0.5 text-xs font-bold ${
                    active ? "bg-white/20 text-white" : "bg-[#EFEFFF] text-[#002682]"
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
            icon={FileText}
            title="لا توجد طلبات في هذا التصنيف"
            description="يمكنك بدء طلب خدمة نقابية جديدة ومتابعة جميع مراحل تنفيذه من هنا."
            action={
              <Link
                to="/engineer/new"
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#0037B0] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
              >
                <FilePlus2 className="h-4 w-4" aria-hidden="true" />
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
              const ServiceIcon = getServiceIcon(req);
              const updatedDate = (req.updatedAt || req.createdAt || "").slice(0, 10) || "—";
              const refCode = req.referenceCode || req.id.slice(-6).toUpperCase();
              const auditCount = req.auditLog?.length || 0;
              const isAuditOpen = expandedAuditId === req.id;

              return (
                <article
                  key={req.id}
                  className="rounded-2xl border border-[#DCDDF0] bg-white p-4 shadow-[0_2px_12px_-6px_rgba(0,38,130,0.06)] transition-colors hover:border-[#C4C5D7] sm:p-6"
                >
                  {/* Balanced Card Header */}
                  <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EFEFFF] text-[#002682]">
                        <ServiceIcon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                      </div>
                      <div className="flex min-w-0 flex-col gap-1">
                        <h2 className="font-['Cairo',sans-serif] text-[18px] font-bold leading-snug text-[#1A1B23] sm:text-[19px]">
                          {req.serviceTitle}
                        </h2>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#3B3E4D]">
                          <span
                            className={`font-semibold ${
                              isFree ? "text-[#006C4A]" : "tabular-nums text-[#1A1B23]"
                            }`}
                          >
                            {isFree ? "خدمة مجانية (بدون خزينة)" : `الرسوم: ${req.fee} جنيه`}
                          </span>
                          <span aria-hidden="true" className="text-[#C4C5D7]">
                            •
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span>آخر تحديث:</span>
                            <span dir="ltr" className="tabular-nums font-medium text-[#1A1B23]">
                              {updatedDate}
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Reference Code & Status Pill (aligned cleanly on left in RTL) */}
                    <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
                      <span
                        dir="ltr"
                        className="tabular-nums rounded-lg border border-[#E4E5F4] bg-[#FAF8FF] px-2.5 py-1 font-['JetBrains_Mono',monospace] text-xs font-medium text-[#3B3E4D]"
                      >
                        {refCode}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-semibold ${pillCls}`}
                      >
                        {req.status === "issued" && (
                          <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{st.label}</span>
                      </span>
                    </div>
                  </div>

                  {/* Redesigned Continuous Stepper */}
                  <div className="mt-5">
                    <RequestStepper status={req.status} isFree={isFree} />
                  </div>

                  {/* Admin Feedback Note */}
                  {req.adminNote && (
                    <div
                      className={`mt-4 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm leading-[1.8] ${
                        req.status === "rejected"
                          ? "border-[#F5C2C7] bg-[#FFF1F2] text-[#881337]"
                          : req.status === "needs_info"
                          ? "border-[#F2CFA0] bg-[#FFF7EB] text-[#78350F]"
                          : "border-[#D4DCFF] bg-[#F3F5FF] text-[#1E2A5E]"
                      }`}
                    >
                      <Info className="mt-1 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div>
                        <span className="font-['Cairo',sans-serif] font-bold">ملاحظة النقابة: </span>
                        <span>{req.adminNote}</span>
                      </div>
                    </div>
                  )}

                  {/* Booked Treasury Slot Card */}
                  {activeSlot && req.status !== "issued" && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#C8D3FF] bg-[#F3F5FF] px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#E4EAFF] text-[#0037B0]">
                          <Ticket className="h-5 w-5" aria-hidden="true" />
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <p className="font-['Cairo',sans-serif] text-sm font-bold text-[#002682]">
                            موعد الخزينة محجوز — كود الدور:{" "}
                            <span
                              dir="ltr"
                              className="inline-block rounded bg-white px-2 py-0.5 font-['JetBrains_Mono',monospace] text-xs font-semibold text-[#0037B0]"
                            >
                              {activeSlot.ticketCode}
                            </span>
                          </p>
                          <p className="text-xs text-[#3B3E4D]">
                            <span dir="ltr" className="tabular-nums font-medium">
                              {activeSlot.date}
                            </span>{" "}
                            • {activeSlot.timeSlot}
                          </p>
                        </div>
                      </div>
                      <span className="rounded-full border border-[#C8D3FF] bg-white px-3 py-1 text-xs font-semibold text-[#0037B0]">
                        {activeSlot.status === "paid" ? "تم السداد" : "بانتظار الحضور"}
                      </span>
                    </div>
                  )}

                  {/* Issued Certificate Bar (Calm, Brand-Aligned) */}
                  {req.status === "issued" && req.certCode && (
                    <div className="mt-4 flex flex-col justify-between gap-3.5 rounded-xl border border-[#C2EBDA] bg-[#F3FCF8] px-4 py-3.5 sm:flex-row sm:items-center">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#DFF7EC] text-[#006C4A]">
                          <QrCode className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
                        </div>
                        <div className="flex min-w-0 flex-col gap-1">
                          <p className="font-['Cairo',sans-serif] text-[14.5px] font-bold text-[#003825]">
                            صدرت الوثيقة الموثّقة برمز QR
                          </p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#2B4C3F]">
                            <span className="inline-flex items-center gap-1.5">
                              <span>كود التحقق:</span>
                              <span
                                dir="ltr"
                                className="tabular-nums rounded-md border border-[#B8E5D1] bg-white px-2 py-0.5 font-['JetBrains_Mono',monospace] text-[12px] font-semibold text-[#003825]"
                              >
                                {req.certCode}
                              </span>
                            </span>
                            {!isFree && req.receiptNumber && (
                              <span className="inline-flex items-center gap-1.5">
                                <span>الإيصال:</span>
                                <span
                                  dir="ltr"
                                  className="tabular-nums rounded-md border border-[#B8E5D1] bg-white px-2 py-0.5 font-['JetBrains_Mono',monospace] text-[12px] font-medium text-[#1A1B23]"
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
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#B8E5D1] bg-white px-3 py-1.5 text-xs font-semibold text-[#004D35] transition-colors hover:bg-[#EAFBF3] sm:min-h-[38px] sm:flex-initial sm:rounded-lg"
                        >
                          {copiedCode === req.certCode ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-[#006C4A]" aria-hidden="true" />
                              <span>تم النسخ</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>نسخ الكود</span>
                            </>
                          )}
                        </button>
                        <Link
                          to={`/verify/${encodeURIComponent(req.certCode)}`}
                          className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0037B0] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] sm:min-h-[38px] sm:flex-initial sm:rounded-lg"
                        >
                          <span>فتح الشهادة والتحقق</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                  )}

                  {/* Footer Actions & Expandable Audit Log */}
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#EFEFFF] pt-3.5">
                    {req.status === "draft" && (
                      <>
                        <button
                          type="button"
                          onClick={() => navigate(`/engineer/new?draft=${req.id}`)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0037B0] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                        >
                          <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>استكمال المسودة</span>
                        </button>
                        {confirmDeleteId === req.id ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteDraft(req.id)}
                              className="inline-flex min-h-[38px] items-center rounded-lg bg-error px-3.5 py-1.5 text-xs font-semibold text-white"
                            >
                              تأكيد الحذف
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex min-h-[38px] items-center rounded-lg border border-[#DCDDF0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#3B3E4D] hover:bg-[#FAF8FF]"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(req.id)}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#F5C2C7] bg-[#FFF1F2] px-3.5 py-1.5 text-xs font-semibold text-[#9F1239] transition-colors hover:bg-[#FFE4E6]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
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
                        <FileEdit className="h-3.5 w-3.5" aria-hidden="true" />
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
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0037B0] px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8]"
                      >
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>حجز موعد الخزينة واستلام رقم دور</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={auditCount === 0}
                      onClick={() => setExpandedAuditId(isAuditOpen ? null : req.id)}
                      className="mr-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#434655] transition-colors hover:bg-[#F3F2FE] hover:text-[#002682] disabled:cursor-default disabled:hover:bg-transparent"
                    >
                      <History className="h-3.5 w-3.5 text-[#0037B0]" aria-hidden="true" />
                      <span className="tabular-nums">سجل الإجراءات ({auditCount})</span>
                      {auditCount > 0 &&
                        (isAuditOpen ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        ))}
                    </button>
                  </div>

                  {/* Expanded Audit Timeline */}
                  {isAuditOpen && auditCount > 0 && (
                    <ol className="mt-3 flex flex-col gap-2 rounded-xl border border-[#E4E5F4] bg-[#FAF8FF] p-3.5 text-xs">
                      {req.auditLog.map((entry, idx) => (
                        <li
                          key={`${entry.at || idx}-${idx}`}
                          className="flex flex-col justify-between gap-1 border-b border-[#EFEFFF] pb-2 last:border-b-0 last:pb-0 sm:flex-row sm:items-center"
                        >
                          <div className="flex flex-col gap-0.5">
                            <span className="font-semibold text-[#1A1B23]">{entry.action}</span>
                            {entry.note && <span className="text-[#3B3E4D]">{entry.note}</span>}
                          </div>
                          <div className="flex shrink-0 items-center gap-2 text-[#5A5D70]">
                            <span>{entry.by || "النظام"}</span>
                            <span aria-hidden="true">•</span>
                            <span dir="ltr" className="tabular-nums font-['JetBrains_Mono',monospace] text-[11px]">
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
            <div className="rounded-xl border border-[#DCDDF0] bg-[#FAF8FF] p-4">
              <p className="text-xs font-semibold text-[#3B3E4D]">
                قيمة الرسوم المقررة عند السداد:
              </p>
              <p className="tabular-nums mt-1 font-['Cairo',sans-serif] text-2xl font-bold text-[#0037B0]">
                {bookingReq.fee} جنيه
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="book-date" className="text-sm font-semibold text-[#1A1B23]">
                التاريخ المناسب
              </label>
              <input
                id="book-date"
                type="date"
                required
                min={todayIso()}
                value={bookingForm.date}
                onChange={(e) => setBookingForm((f) => ({ ...f, date: e.target.value }))}
                className="tabular-nums w-full rounded-lg border border-[#C4C5D7] bg-white px-3.5 py-2.5 text-sm text-[#1A1B23] outline-none focus:border-[#0037B0] focus:ring-2 focus:ring-[#EFEFFF]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="book-slot" className="text-sm font-semibold text-[#1A1B23]">
                الفترة الزمنية
              </label>
              <select
                id="book-slot"
                value={bookingForm.timeSlot}
                onChange={(e) => setBookingForm((f) => ({ ...f, timeSlot: e.target.value }))}
                className="w-full rounded-lg border border-[#C4C5D7] bg-white px-3.5 py-2.5 text-sm text-[#1A1B23] outline-none focus:border-[#0037B0] focus:ring-2 focus:ring-[#EFEFFF]"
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
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#0037B0] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60"
            >
              {bookingBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Ticket className="h-4 w-4" aria-hidden="true" />
              )}
              <span>تأكيد الحجز وإصدار كود الدور</span>
            </button>
          </form>
        )}
      </ModalDialog>
    </AppShell>
  );
}
