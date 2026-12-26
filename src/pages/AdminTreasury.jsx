import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
import { useAuth } from "../context/AuthContext";
import { recordSystemAuditSafe } from "../services/auditService";
import { oneYearFromNowIso } from "../services/certificatesService";
import { sendNotification } from "../services/notificationsService";
import {
  cancelTreasurySlot,
  confirmTreasuryPaymentAndIssue,
  subscribeAllTreasurySlots,
} from "../services/treasuryService";
import { todayCairoIso } from "../utils/date";
import { generateSecureDigits } from "../utils/validation";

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
    const title = slot?.serviceTitle || "";
    const shouldActivateSub =
      slot?.serviceId === "srv_renew" ||
      slot?.serviceId === "srv_card" ||
      title.includes("تجديد") ||
      title.includes("اشتراك") ||
      title.includes("كارنيه");
    setActiveSlot(slot);
    setReceiptNumber(`RCP-${todayCairoIso().slice(0, 4)}-${generateSecureDigits(4)}`);
    setActivateSub(shouldActivateSub);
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

      await recordSystemAuditSafe({
        action: "تأكيد سداد بالخزينة وإصدار شهادة",
        entity: "treasury",
        entityId: activeSlot.id,
        summary: `${activeSlot.engineerName} — إيصال ${res.receiptNumber} (${res.certCode})`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });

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
      const targetSlot = slots.find((s) => s.id === slotId);
      await recordSystemAuditSafe({
        action: "إلغاء موعد خزينة",
        entity: "treasury",
        entityId: slotId,
        summary: targetSlot
          ? `${targetSlot.engineerName || "—"} — ${targetSlot.date || ""}`
          : slotId,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setFeedback({ type: "success", text: "تم إلغاء الحجز بنجاح." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر الإلغاء: ${err.message}` });
    }
  };

  return (
    <AppShell
      title="مواعيد الخزينة وإصدار الشهادات"
      subtitle="إدارة الأدوار، تأكيد السداد بعملية ذرّية، وتفعيل البطاقة الرقمية برمز QR"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        {/* Metrics */}
        <div className="grid grid-cols-1 gap-gutter-md sm:grid-cols-3">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">بانتظار السداد</p>
            <p className="tabular-nums mt-1 font-headline text-headline-lg text-primary">
              {stats.booked}
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">تم السداد والإصدار</p>
            <p className="tabular-nums mt-1 font-headline text-headline-lg text-secondary">
              {stats.paid}
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm">
            <p className="font-label text-label-md text-on-surface-variant">إجمالي المحصّل</p>
            <p className="tabular-nums mt-1 font-headline text-headline-lg text-on-surface">
              {stats.revenue} ج
            </p>
          </div>
        </div>

        {/* Date Filter */}
        <div className="flex flex-wrap items-center gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm">
          <div className="flex items-center gap-gutter-xs font-label text-label-lg text-on-surface">
            <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
              calendar_month
            </span>
            <span>تصفية بالتاريخ:</span>
          </div>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="tabular-nums rounded-md border border-outline-variant bg-surface px-gutter-sm py-1.5 font-label text-label-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
          />
          <button
            type="button"
            onClick={() => setDateFilter(todayCairoIso())}
            className="rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md py-1.5 font-label text-label-md text-on-surface transition-colors duration-state-change hover:bg-surface-container-low"
          >
            اليوم
          </button>
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter("")}
              className="rounded-md border border-primary/25 bg-primary-tint px-gutter-md py-1.5 font-label text-label-md text-on-primary-tint"
            >
              عرض جميع الأيام
            </button>
          )}
        </div>

        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {/* Table */}
        {loading ? (
          <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-20 shadow-sm">
            <span
              className="material-symbols-outlined animate-spin text-headline-md text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
            <span
              className="material-symbols-outlined text-headline-lg text-outline"
              aria-hidden="true"
            >
              confirmation_number
            </span>
            <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
              لا توجد حجوزات خزينة مطابقة
            </p>
            <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">
              عندما يعتمد الموظف طلباً ويحجز المهندس موعداً للخزينة سيظهر هنا تلقائياً بترتيب الدور.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile Treasury Cards (Zero Horizontal Scroll) */}
            <div className="flex flex-col gap-3 md:hidden">
              {filtered.map((slot) => (
                <article
                  key={slot.id}
                  className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="tabular-nums flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-tint font-headline text-sm font-bold text-primary">
                        {slot.queueNum ? `#${slot.queueNum}` : "—"}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-title text-sm font-bold text-on-surface">
                          {slot.engineerName || "—"}
                        </p>
                        <p className="tabular-nums text-xs text-on-surface-variant">
                          قيد: {slot.syndicateId || "—"} •{" "}
                          <span dir="ltr" className="font-mono font-semibold text-primary">
                            {slot.ticketCode || slot.queueNumber || "—"}
                          </span>
                        </p>
                      </div>
                    </div>

                    {slot.status === "paid" ? (
                      <span className="shrink-0 rounded-full border border-secondary/30 bg-secondary-container px-2.5 py-0.5 font-label text-[11px] text-on-secondary-container">
                        مدفوع وصادر
                      </span>
                    ) : slot.status === "cancelled" ? (
                      <span className="shrink-0 rounded-full border border-outline-variant bg-surface-container px-2.5 py-0.5 font-label text-[11px] text-on-surface-variant">
                        ملغي
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full border border-primary/25 bg-primary-tint px-2.5 py-0.5 font-label text-[11px] text-on-primary-tint">
                        محجوز
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-container-low/70 px-3 py-2.5 text-xs">
                    <span className="font-semibold text-on-surface">
                      {slot.serviceTitle || "خدمة نقابية"}
                    </span>
                    <span className="tabular-nums font-headline text-sm font-bold text-primary">
                      {Number(slot.fee || 0)} ج
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-on-surface-variant">
                    <span dir="ltr" className="tabular-nums font-mono font-medium text-on-surface">
                      {slot.date || "—"}
                    </span>
                    <span>{slot.timeSlot || slot.slot || "—"}</span>
                  </div>

                  {slot.status === "booked" ? (
                    <div className="flex items-center gap-2 border-t border-outline-variant/60 pt-3">
                      <button
                        type="button"
                        onClick={() => openPaymentModal(slot)}
                        className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-secondary px-3 py-2 font-label text-xs font-bold text-on-secondary transition-opacity active:opacity-90"
                      >
                        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                          payments
                        </span>
                        <span>تأكيد السداد وإصدار QR</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCancel(slot.id)}
                        className="inline-flex min-h-[42px] shrink-0 items-center justify-center rounded-xl border border-error/40 bg-error-container px-3.5 py-2 font-label text-xs font-semibold text-on-error-container"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : slot.certCode ? (
                    <div className="flex items-center justify-between border-t border-outline-variant/60 pt-2.5 text-xs">
                      {slot.receiptNumber && (
                        <span dir="ltr" className="font-mono text-on-surface-variant">
                          {slot.receiptNumber}
                        </span>
                      )}
                      <Link
                        to={`/verify/${encodeURIComponent(slot.certCode)}`}
                        className="inline-flex items-center gap-1 font-mono text-xs font-bold text-primary underline underline-offset-4"
                      >
                        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                          qr_code_2
                        </span>
                        <span>{slot.certCode}</span>
                      </Link>
                    </div>
                  ) : null}
                </article>
              ))}
            </div>

            {/* Desktop Table */}
            <div className="hidden overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-right font-body text-body-md">
                <thead className="border-b border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant">
                  <tr>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الدور</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">المهندس / القيد</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الخدمة</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الموعد</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الرسوم</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الحالة</th>
                    <th className="px-gutter-md py-gutter-sm font-semibold">الإجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/60">
                  {filtered.map((slot) => (
                    <tr key={slot.id} className="transition-colors hover:bg-surface-container-low/40">
                      <td className="px-gutter-md py-gutter-sm">
                        <p className="tabular-nums font-title text-body-md font-bold text-on-surface">
                          {slot.queueNum ? `#${slot.queueNum}` : "—"}
                        </p>
                        <p dir="ltr" className="text-right font-mono text-[11px] font-semibold text-on-surface-variant">
                          {slot.ticketCode || slot.queueNumber || "—"}
                        </p>
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        <p className="font-title text-body-md text-on-surface">{slot.engineerName || "—"}</p>
                        <p className="tabular-nums font-label text-label-sm text-on-surface-variant">
                          قيد: {slot.syndicateId || "—"}
                        </p>
                      </td>
                      <td className="px-gutter-md py-gutter-sm font-label text-label-lg text-on-surface">
                        {slot.serviceTitle || "خدمة نقابية"}
                      </td>
                      <td className="tabular-nums px-gutter-md py-gutter-sm">
                        <p className="font-label text-label-md text-on-surface">{slot.date || "—"}</p>
                        <p className="font-label text-label-sm text-on-surface-variant">
                          {slot.timeSlot || slot.slot || "—"}
                        </p>
                      </td>
                      <td className="tabular-nums px-gutter-md py-gutter-sm font-title text-body-md font-bold text-on-surface">
                        {Number(slot.fee || 0)} ج
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        {slot.status === "paid" ? (
                          <div>
                            <span className="inline-block rounded-full border border-secondary/30 bg-secondary-container px-2.5 py-0.5 font-label text-label-sm text-on-secondary-container">
                              مدفوع وصادر
                            </span>
                            {slot.receiptNumber && (
                              <p dir="ltr" className="mt-0.5 text-right font-mono text-[11px] text-on-surface-variant">
                                {slot.receiptNumber}
                              </p>
                            )}
                          </div>
                        ) : slot.status === "cancelled" ? (
                          <span className="inline-block rounded-full border border-outline-variant bg-surface-container px-2.5 py-0.5 font-label text-label-sm text-on-surface-variant">
                            ملغي
                          </span>
                        ) : (
                          <span className="inline-block rounded-full border border-primary/25 bg-primary-tint px-2.5 py-0.5 font-label text-label-sm text-on-primary-tint">
                            محجوز
                          </span>
                        )}
                      </td>
                      <td className="px-gutter-md py-gutter-sm">
                        {slot.status === "booked" ? (
                          <div className="flex flex-wrap items-center gap-gutter-xs">
                            <button
                              type="button"
                              onClick={() => openPaymentModal(slot)}
                              className="inline-flex min-h-8 items-center gap-1 rounded-md bg-secondary px-gutter-sm font-label text-label-md text-on-secondary transition-opacity hover:opacity-95"
                            >
                              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                payments
                              </span>
                              <span>تأكيد السداد وإصدار QR</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancel(slot.id)}
                              className="inline-flex min-h-8 items-center rounded-md border border-error/40 bg-error-container px-gutter-sm font-label text-label-md text-on-error-container transition-opacity hover:opacity-90"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : slot.certCode ? (
                          <Link
                            to={`/verify/${encodeURIComponent(slot.certCode)}`}
                            className="inline-flex items-center gap-1 font-mono text-mono-md font-bold text-primary underline underline-offset-4"
                          >
                            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                              qr_code_2
                            </span>
                            <span>{slot.certCode}</span>
                          </Link>
                        ) : (
                          <span className="text-on-surface-variant">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </div>
          </>
        )}
      </div>

      {/* Payment Settlement Modal */}
      <ModalDialog
        open={Boolean(activeSlot)}
        onClose={() => !busy && setActiveSlot(null)}
        title="تأكيد السداد وإصدار الوثيقة"
        subtitle={activeSlot ? `${activeSlot.engineerName} — ${activeSlot.serviceTitle}` : ""}
        size="md"
      >
        {activeSlot && (
          <form onSubmit={handleConfirmPayment} className="flex flex-col gap-gutter-md">
            <div className="rounded-lg border border-secondary/30 bg-secondary-container/55 p-gutter-md">
              <p className="font-label text-label-md text-on-secondary-container">
                المبلغ المستحق تحصيله بالخزينة:
              </p>
              <p className="tabular-nums mt-0.5 font-headline text-headline-md text-on-secondary-container">
                {Number(activeSlot.fee || 0)} جنيه
              </p>
            </div>

            <div>
              <label
                htmlFor="receipt-num"
                className="mb-1 block font-label text-label-lg text-on-surface"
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
                className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 text-left font-mono text-body-md font-bold text-on-surface outline-none focus:border-secondary focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/20"
              />
            </div>

            <label className="flex cursor-pointer items-start gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md font-label text-label-md text-on-surface">
              <input
                type="checkbox"
                checked={activateSub}
                onChange={(e) => setActivateSub(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-outline-variant accent-secondary"
              />
              <span>
                تفعيل اشتراك المهندس وتحديث كود QR على الكارنيه الرقمي تلقائياً
              </span>
            </label>

            <div>
              <label
                htmlFor="cert-expiry"
                className="mb-1 block font-label text-label-lg text-on-surface"
              >
                صلاحية الوثيقة / الاشتراك حتى
              </label>
              <input
                id="cert-expiry"
                type="date"
                required
                value={subExpiry}
                onChange={(e) => setSubExpiry(e.target.value)}
                className="tabular-nums w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md font-semibold text-on-surface outline-none focus:border-secondary focus:bg-surface-container-lowest focus:ring-2 focus:ring-secondary/20"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded-md bg-secondary px-gutter-md font-label text-label-lg text-on-secondary transition-opacity hover:opacity-95 disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-title-md ${busy ? "animate-spin" : ""}`}
                aria-hidden="true"
              >
                {busy ? "progress_activity" : "qr_code_2"}
              </span>
              <span>تأكيد السداد وإصدار الشهادة الموثقة</span>
            </button>
          </form>
        )}
      </ModalDialog>
    </AppShell>
  );
}