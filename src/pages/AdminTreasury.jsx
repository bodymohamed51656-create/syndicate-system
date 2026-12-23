import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  Banknote,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Loader2,
  QrCode,
  Ticket,
  X,
} from "lucide-react";
import AppShell from "../components/AppShell";
import { useAuth } from "../context/AuthContext";
import { oneYearFromNowIso } from "../services/certificatesService";
import { sendNotification } from "../services/notificationsService";
import {
  cancelTreasurySlot,
  confirmTreasuryPaymentAndIssue,
  subscribeAllTreasurySlots,
} from "../services/treasuryService";

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function AdminTreasury() {
  const { user, profile } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const [slots, setSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dateFilter, setDateFilter] = useState("");
  const [activeSlot, setActiveSlot] = useState(null);
  const [receiptNumber, setReceiptNumber] = useState("");
  const [activateSub, setActivateSub] = useState(true);
  const [subExpiry, setSubExpiry] = useState(oneYearFromNowIso());
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    const unsub = subscribeAllTreasurySlots(
      (list) => {
        setSlots(list);
        setLoading(false);
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل مواعيد الخزينة: ${err.message}` });
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Compute sequential daily queue numbers (#1, #2...) for non-cancelled bookings
  const enrichedSlots = useMemo(() => {
    const counters = {};
    return slots.map((slot) => {
      if (slot.status === "cancelled") return { ...slot, queueNum: null };
      const key = slot.date || "undated";
      counters[key] = (counters[key] || 0) + 1;
      return { ...slot, queueNum: counters[key] };
    });
  }, [slots]);

  const filtered = useMemo(() => {
    if (!dateFilter) return enrichedSlots;
    return enrichedSlots.filter((s) => s.date === dateFilter);
  }, [enrichedSlots, dateFilter]);

  const stats = useMemo(() => {
    let booked = 0;
    let paid = 0;
    let revenue = 0;
    filtered.forEach((s) => {
      if (s.status === "booked") booked += 1;
      if (s.status === "paid") {
        paid += 1;
        revenue += Number(s.fee || 0);
      }
    });
    return { booked, paid, revenue };
  }, [filtered]);

  const openPaymentModal = (slot) => {
    setActiveSlot(slot);
    setReceiptNumber(`RCP-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`);
    setActivateSub(true);
    setSubExpiry(oneYearFromNowIso());
    setFeedback({ type: "", text: "" });
  };

  const handleConfirmPayment = async (e) => {
    e.preventDefault();
    if (!activeSlot || !receiptNumber.trim()) return;
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await confirmTreasuryPaymentAndIssue({
        slot: activeSlot,
        receiptNumber,
        adminName,
        activateSubscription: activateSub,
        subscriptionExpiry: subExpiry,
      });

      if (activeSlot.engineerId) {
        try {
          await sendNotification({
            title: `تم تأكيد السداد وإصدار وثيقتك: ${activeSlot.serviceTitle}`,
            body: `إيصال ${res.receiptNumber} — كود التحقق QR: ${res.certCode}`,
            type: "request",
            target: activeSlot.engineerId,
            createdBy: adminName,
            link: "/engineer/requests",
          });
        } catch (err) {
          console.error("Optional notification skipped:", err);
        }
      }

      setActiveSlot(null);
      setFeedback({
        type: "success",
        text: `تم تأكيد السداد (إيصال ${res.receiptNumber}) وإصدار الشهادة ${res.certCode} بنجاح.`,
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر إتمام التسوية: ${err.message}` });
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async (slotId) => {
    try {
      await cancelTreasurySlot(slotId);
      setFeedback({ type: "success", text: "تم إلغاء الحجز." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الإلغاء: ${err.message}` });
    }
  };

  return (
    <AppShell
      title="مواعيد الخزينة وإصدار الشهادات"
      subtitle="إدارة الأدوار، تأكيد السداد، وتفعيل البطاقة الرقمية برمز QR"
    >
      <div className="space-y-5">
        {/* Metrics */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">بانتظار السداد</p>
            <p className="tabular-nums mt-1 text-2xl font-extrabold text-indigo-700">
              {stats.booked}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">تم السداد والإصدار</p>
            <p className="tabular-nums mt-1 text-2xl font-extrabold text-emerald-700">
              {stats.paid}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-semibold text-slate-500">إجمالي المحصّل</p>
            <p className="tabular-nums mt-1 text-2xl font-extrabold text-slate-900">
              {stats.revenue} ج
            </p>
          </div>
        </div>

        {/* Date Filter */}
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <Calendar className="h-4 w-4 text-blue-700" aria-hidden="true" />
            تصفية بالتاريخ:
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="tabular-nums rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-1.5 text-xs font-bold outline-none focus:border-blue-600 focus:bg-white"
          />
          <button
            type="button"
            onClick={() => setDateFilter(todayIso())}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            اليوم
          </button>
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter("")}
              className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700"
            >
              عرض جميع الأيام
            </button>
          )}
        </div>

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
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Table / Cards */}
        {loading ? (
          <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-20">
            <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
            <Ticket className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-bold text-slate-800">لا توجد حجوزات خزينة مطابقة</p>
            <p className="mt-1 text-xs text-slate-500">
              عندما يعتمد الموظف طلباً ويحجز المهندس موعداً للخزينة سيظهر هنا تلقائياً بترتيب الدور.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-right text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-extrabold">الدور</th>
                    <th className="px-4 py-3 font-extrabold">المهندس / القيد</th>
                    <th className="px-4 py-3 font-extrabold">الخدمة</th>
                    <th className="px-4 py-3 font-extrabold">الموعد</th>
                    <th className="px-4 py-3 font-extrabold">الرسوم</th>
                    <th className="px-4 py-3 font-extrabold">الحالة</th>
                    <th className="px-4 py-3 font-extrabold">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map((slot) => (
                    <tr key={slot.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <p className="tabular-nums font-extrabold text-slate-900">
                          {slot.queueNum ? `#${slot.queueNum}` : "—"}
                        </p>
                        <p dir="ltr" className="text-right font-mono text-[10px] font-bold text-slate-500">
                          {slot.ticketCode || slot.queueNumber || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-extrabold text-slate-900">{slot.engineerName || "—"}</p>
                        <p className="tabular-nums text-[11px] font-semibold text-slate-500">
                          قيد: {slot.syndicateId || "—"}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-bold text-slate-800">
                        {slot.serviceTitle || "خدمة نقابية"}
                      </td>
                      <td className="tabular-nums px-4 py-3">
                        <p className="font-bold text-slate-800">{slot.date || "—"}</p>
                        <p className="text-[11px] text-slate-500">{slot.timeSlot || slot.slot || "—"}</p>
                      </td>
                      <td className="tabular-nums px-4 py-3 font-extrabold text-slate-900">
                        {Number(slot.fee || 0)} ج
                      </td>
                      <td className="px-4 py-3">
                        {slot.status === "paid" ? (
                          <div>
                            <span className="inline-block rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                              مدفوع وصادر
                            </span>
                            {slot.receiptNumber && (
                              <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                                {slot.receiptNumber}
                              </p>
                            )}
                          </div>
                        ) : slot.status === "cancelled" ? (
                          <span className="inline-block rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
                            ملغي
                          </span>
                        ) : (
                          <span className="inline-block rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold text-indigo-700">
                            محجوز
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {slot.status === "booked" ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openPaymentModal(slot)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-800"
                            >
                              <Banknote className="h-3.5 w-3.5" aria-hidden="true" />
                              تأكيد السداد وإصدار QR
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancel(slot.id)}
                              className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-1.5 text-[11px] font-bold text-rose-700 hover:bg-rose-100"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : slot.certCode ? (
                          <Link
                            to={`/verify/${encodeURIComponent(slot.certCode)}`}
                            className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-blue-700 underline underline-offset-4"
                          >
                            <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                            {slot.certCode}
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Payment Settlement Modal */}
      {activeSlot && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
          onClick={() => setActiveSlot(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">
                  تأكيد السداد وإصدار الوثيقة
                </h2>
                <p className="mt-0.5 text-xs text-slate-600">
                  {activeSlot.engineerName} — {activeSlot.serviceTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveSlot(null)}
                aria-label="إغلاق النافذة"
                className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleConfirmPayment} className="mt-4 space-y-3.5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
                <p className="font-semibold text-emerald-800">المبلغ المستحق تحصيله بالخزينة:</p>
                <p className="tabular-nums mt-0.5 text-xl font-extrabold text-emerald-900">
                  {Number(activeSlot.fee || 0)} جنيه
                </p>
              </div>

              <div>
                <label
                  htmlFor="receipt-num"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  رقم الإيصال المالي
                </label>
                <input
                  id="receipt-num"
                  type="text"
                  dir="ltr"
                  required
                  value={receiptNumber}
                  onChange={(e) => setReceiptNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-left font-mono text-sm font-bold outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={activateSub}
                  onChange={(e) => setActivateSub(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
                />
                <span>
                  تفعيل اشتراك المهندس وتحديث كود QR على الكارنيه الرقمي تلقائياً
                </span>
              </label>

              <div>
                <label
                  htmlFor="cert-expiry"
                  className="mb-1 block text-xs font-bold text-slate-700"
                >
                  صلاحية الوثيقة / الاشتراك حتى
                </label>
                <input
                  id="cert-expiry"
                  type="date"
                  required
                  value={subExpiry}
                  onChange={(e) => setSubExpiry(e.target.value)}
                  className="tabular-nums w-full rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm font-bold outline-none focus:border-emerald-600 focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-extrabold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <QrCode className="h-4 w-4" aria-hidden="true" />
                )}
                تأكيد السداد وإصدار الشهادة الموثقة
              </button>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}