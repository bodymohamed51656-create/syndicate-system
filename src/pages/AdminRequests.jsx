import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  History,
  Loader2,
  Lock,
  QrCode,
  Search,
  Send,
  XCircle,
} from "lucide-react";
import AppShell from "../components/AppShell";
import { useAuth } from "../context/AuthContext";
import { issueCertificateForFreeRequest } from "../services/certificatesService";
import { sendNotification } from "../services/notificationsService";
import {
  REQUEST_STATUS_META,
  adminDecideRequest,
  subscribeAllRequests,
} from "../services/requestsService";

export default function AdminRequests() {
  const { user, profile } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const actionLockRef = useRef(false);

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("pending_review");
  const [queryText, setQueryText] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [adminNote, setAdminNote] = useState("");
  const [activateSub, setActivateSub] = useState(false);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    const unsub = subscribeAllRequests(
      (list) => {
        setRequests(list.filter((r) => r.status !== "draft"));
        setLoading(false);
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل الطلبات: ${err.message}` });
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return requests.filter((r) => {
      const stOk = statusFilter === "all" || r.status === statusFilter;
      const textOk =
        !q ||
        (r.engineerName || "").toLowerCase().includes(q) ||
        (r.syndicateId || "").toLowerCase().includes(q) ||
        (r.serviceTitle || "").toLowerCase().includes(q) ||
        (r.referenceCode || "").toLowerCase().includes(q);
      return stOk && textOk;
    });
  }, [requests, statusFilter, queryText]);

  const selected = useMemo(
    () => requests.find((r) => r.id === selectedId) || null,
    [requests, selectedId]
  );

  const selectRequest = (req) => {
    setSelectedId(req.id);
    setAdminNote(req.adminNote || "");
    setActivateSub(
      (req.serviceTitle || "").includes("تجديد") || (req.serviceTitle || "").includes("كارنيه")
    );
    setFeedback({ type: "", text: "" });
  };

  const notifySafe = async (engineerId, title, body, link = "/engineer/requests", type = "request") => {
    if (!engineerId) return;
    try {
      await sendNotification({
        title,
        body,
        type,
        link,
        target: engineerId,
        createdBy: adminName,
      });
    } catch (err) {
      console.error("Notification skipped:", err);
    }
  };

  const handleDecision = async (newStatus) => {
    if (!selected || selected.status !== "pending_review" || actionLockRef.current) return;

    if ((newStatus === "needs_info" || newStatus === "rejected") && !adminNote.trim()) {
      setFeedback({
        type: "error",
        text: "اكتب سبب الرفض أو البيانات المطلوب استكمالها في خانة الملاحظات أولاً.",
      });
      return;
    }

    actionLockRef.current = true;
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      await adminDecideRequest({
        reqId: selected.id,
        newStatus,
        adminNote,
        adminName,
      });

      const titleMap = {
        awaiting_payment: `تم اعتماد طلبك مبدئياً: ${selected.serviceTitle}`,
        needs_info: `مطلوب استكمال بيانات: ${selected.serviceTitle}`,
        rejected: `تحديث بخصوص طلبك: ${selected.serviceTitle}`,
      };
      const bodyMap = {
        awaiting_payment: "يمكنك الآن الدخول إلى «طلباتي» وحجز موعد الخزينة واستلام رقم الدور.",
        needs_info: adminNote.trim(),
        rejected: adminNote.trim(),
      };
      const linkMap = {
        awaiting_payment: "/engineer/requests",
        needs_info: `/engineer/new?edit=${selected.id}`,
        rejected: "/engineer/requests",
      };

      if (titleMap[newStatus]) {
        await notifySafe(
          selected.engineerId,
          titleMap[newStatus],
          bodyMap[newStatus],
          linkMap[newStatus]
        );
      }

      setFeedback({
        type: "success",
        text: "تم تسجيل القرار وقفل خيارات التعديل على هذا الطلب وتوثيقه في سجل الإجراءات.",
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر تحديث حالة الطلب: ${err.message}` });
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  const handleIssueFree = async () => {
    if (!selected || selected.status !== "pending_review" || actionLockRef.current) return;

    actionLockRef.current = true;
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const { certCode } = await issueCertificateForFreeRequest({
        request: selected,
        adminName,
        activateSubscription: activateSub,
      });

      await notifySafe(
        selected.engineerId,
        `صدرت وثيقتك الرقمية: ${selected.serviceTitle}`,
        `كود التحقق: ${certCode} — يمكنك استعراضها من صفحة طلباتي.`,
        "/engineer/requests"
      );

      setFeedback({
        type: "success",
        text: `تم إصدار الوثيقة المجانية بنجاح — كود التحقق: ${certCode}`,
      });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر إصدار الشهادة: ${err.message}` });
    } finally {
      actionLockRef.current = false;
      setBusy(false);
    }
  };

  const hasLegacyMissingFiles =
    selected &&
    Array.isArray(selected.checkedDocs) &&
    selected.checkedDocs.length > 0 &&
    (!Array.isArray(selected.attachments) || selected.attachments.length === 0);

  return (
    <AppShell
      title="مراجعة الطلبات"
      subtitle="اتخاذ قرار واحد موثّق لكل دورة مراجعة مع سجل الإجراءات (Audit Log)"
    >
      <div className="space-y-4">
        {/* Filters */}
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
              placeholder="ابحث باسم المهندس، رقم القيد، الخدمة، أو كود الطلب..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/50 py-2 pl-3 pr-10 text-sm font-semibold outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { value: "pending_review", label: "بانتظار المراجعة" },
              { value: "needs_info", label: "استكمال" },
              { value: "awaiting_payment", label: "للخزينة" },
              { value: "rejected", label: "مرفوضة" },
              { value: "issued", label: "صادرة" },
              { value: "all", label: `الكل (${requests.length})` },
            ].map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setStatusFilter(s.value)}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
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
          {/* Requests Queue */}
          <section className="space-y-2.5 lg:col-span-5">
            {loading ? (
              <div className="flex justify-center rounded-2xl border border-slate-200 bg-white py-16">
                <Loader2 className="h-6 w-6 animate-spin text-blue-700" aria-hidden="true" />
              </div>
            ) : filtered.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-xs font-semibold text-slate-500">
                لا توجد طلبات في هذا التصنيف حالياً.
              </div>
            ) : (
              filtered.map((req) => {
                const st = REQUEST_STATUS_META[req.status] || REQUEST_STATUS_META.pending_review;
                const active = selectedId === req.id;
                return (
                  <button
                    key={req.id}
                    type="button"
                    onClick={() => selectRequest(req)}
                    className={`w-full rounded-2xl border p-4 text-right transition ${
                      active
                        ? "border-blue-600 bg-blue-50/40"
                        : "border-slate-200 bg-white hover:border-slate-300"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="tabular-nums font-mono text-[11px] font-bold text-slate-600">
                        {req.referenceCode || req.id.slice(-6).toUpperCase()}
                      </span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-extrabold text-slate-900">
                      {req.serviceTitle}
                    </h3>
                    <p className="mt-0.5 text-xs font-semibold text-slate-600">
                      {req.engineerName} — قيد: {req.syndicateId || "—"}
                    </p>
                    <p className="tabular-nums mt-1 text-[11px] font-semibold text-slate-500">
                      {req.fee > 0 ? `${req.fee} جنيه` : "مجانية"} —{" "}
                      {(req.updatedAt || req.createdAt || "").slice(0, 10)}
                    </p>
                  </button>
                );
              })
            )}
          </section>

          {/* Review & Audit Log Panel */}
          <section className="lg:col-span-7">
            {!selected ? (
              <div className="flex h-full min-h-[300px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center">
                <ClipboardList className="h-9 w-9 text-slate-400" aria-hidden="true" />
                <p className="mt-3 text-sm font-bold text-slate-800">اختر طلباً لمراجعته واتخاذ القرار</p>
                <p className="mt-1 text-xs text-slate-500">
                  كل قرار يُنفَّذ مرة واحدة ويُسجل تلقائياً باسم الموظف وتاريخه داخل سجل الإجراءات.
                </p>
              </div>
            ) : (
              <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="tabular-nums rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                        {selected.referenceCode || selected.id.slice(-6).toUpperCase()}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                          (REQUEST_STATUS_META[selected.status] || REQUEST_STATUS_META.pending_review)
                            .cls
                        }`}
                      >
                        {
                          (REQUEST_STATUS_META[selected.status] || REQUEST_STATUS_META.pending_review)
                            .label
                        }
                      </span>
                    </div>
                    <h2 className="mt-2 text-base font-extrabold text-slate-900">
                      {selected.serviceTitle}
                    </h2>
                    <p className="mt-0.5 text-xs font-semibold text-slate-600">
                      {selected.engineerName} — قيد: {selected.syndicateId || "—"} —{" "}
                      {selected.division || "—"} ({selected.branch || "—"})
                    </p>
                  </div>
                  <span className="tabular-nums rounded-lg border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-extrabold text-blue-800">
                    {selected.fee > 0 ? `${selected.fee} جنيه` : "مجانية"}
                  </span>
                </div>

                {/* Engineer Details & Attachments */}
                <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:grid-cols-2">
                  <div>
                    <p className="font-semibold text-slate-500">رقم التواصل</p>
                    <p dir="ltr" className="tabular-nums mt-0.5 text-right font-bold text-slate-900">
                      {selected.contactPhone || "—"}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-500">المستندات المؤكّدة</p>
                    <p className="mt-0.5 font-bold text-slate-800">
                      {selected.checkedDocs?.length
                        ? selected.checkedDocs.join("، ")
                        : "لا توجد بنود محددة"}
                    </p>
                  </div>

                  {hasLegacyMissingFiles && (
                    <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-2.5 text-[11px] font-bold text-amber-900 sm:col-span-2">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <span>
                        تنبيه: هذا طلب قديم تم تحديد مستنداته قبل تفعيل إلزامية الإرفاق ولا توجد به
                        ملفات مرفقة — يُنصح بطلب استكمال بيانات.
                      </span>
                    </div>
                  )}

                  {selected.attachments?.length > 0 && (
                    <div className="sm:col-span-2">
                      <p className="font-semibold text-slate-500">المرفقات المقدّمة</p>
                      <ul className="mt-1.5 space-y-1.5">
                        {selected.attachments.map((f, i) => (
                          <li
                            key={`${f.docName || "extra"}-${f.name}-${i}`}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5"
                          >
                            <span className="font-bold text-slate-800">
                              {f.docName ? `${f.docName} ← ` : "مرفق إضافي ← "}
                              <span className="font-mono text-[10px] font-bold text-blue-700">
                                {f.name}
                              </span>
                            </span>
                            <span className="tabular-nums font-mono text-[10px] text-slate-500">
                              {f.sizeKb} KB
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selected.notes && (
                    <div className="sm:col-span-2">
                      <p className="font-semibold text-slate-500">ملاحظات المهندس</p>
                      <p className="mt-0.5 whitespace-pre-line font-medium text-slate-800">
                        {selected.notes}
                      </p>
                    </div>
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

                {/* Decision Area: ONLY active when pending_review */}
                {selected.status === "pending_review" ? (
                  <div className="space-y-3 border-t border-slate-100 pt-4">
                    <div>
                      <label
                        htmlFor="admin-req-note"
                        className="mb-1 block text-xs font-bold text-slate-700"
                      >
                        ملاحظات موظف النقابة (تظهر للمهندس — إجبارية عند الاستكمال أو الرفض)
                      </label>
                      <textarea
                        id="admin-req-note"
                        rows={3}
                        value={adminNote}
                        onChange={(e) => setAdminNote(e.target.value)}
                        placeholder="مثال: يرجى إرفاق صورة واضحة للبطاقة السارية، أو التوجه للخزينة لسداد الرسوم..."
                        className="w-full resize-none rounded-lg border border-slate-200 bg-slate-50/50 px-3 py-2 text-xs font-medium outline-none focus:border-blue-600 focus:bg-white"
                      />
                    </div>

                    {Number(selected.fee || 0) === 0 && (
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-slate-700">
                        <input
                          type="checkbox"
                          checked={activateSub}
                          onChange={(e) => setActivateSub(e.target.checked)}
                          className="h-4 w-4 rounded border-slate-300 text-emerald-600"
                        />
                        تفعيل اشتراك المهندس وتحديث رمز الكارنيه الرقمي تلقائياً عند الإصدار
                      </label>
                    )}

                    <div className="flex flex-wrap gap-2">
                      {Number(selected.fee || 0) > 0 ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDecision("awaiting_payment")}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-blue-800 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          اعتماد مبدئي وإحالة للخزينة
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={handleIssueFree}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-emerald-800 disabled:opacity-60"
                        >
                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                          اعتماد وإصدار الشهادة فوراً
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDecision("needs_info")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        طلب استكمال بيانات
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDecision("rejected")}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                      >
                        <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                        رفض الطلب
                      </button>
                    </div>
                  </div>
                ) : selected.status === "issued" && selected.certCode ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-emerald-900">
                      <QrCode className="h-4 w-4" aria-hidden="true" />
                      تم الإصدار وإغلاق الطلب — كود: <span className="font-mono">{selected.certCode}</span>
                    </span>
                    <Link
                      to={`/verify/${encodeURIComponent(selected.certCode)}`}
                      className="inline-flex items-center gap-1 font-bold text-emerald-800 underline underline-offset-4"
                    >
                      عرض صفحة التحقق
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                ) : (
                  <div
                    className={`rounded-xl border p-4 text-xs ${
                      selected.status === "awaiting_payment"
                        ? "border-indigo-200 bg-indigo-50 text-indigo-900"
                        : selected.status === "needs_info"
                        ? "border-amber-200 bg-amber-50 text-amber-900"
                        : "border-rose-200 bg-rose-50 text-rose-900"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2">
                        <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <div>
                          <p className="font-extrabold">
                            {selected.status === "awaiting_payment"
                              ? "القرار مقفول: تم اعتماد الطلب مبدئياً وإحالته للخزينة"
                              : selected.status === "needs_info"
                              ? "القرار مقفول: تم إرسال طلب استكمال بيانات للمهندس"
                              : "القرار مقفول: تم رفض الطلب نهائياً"}
                          </p>
                          <p className="mt-1 leading-relaxed">
                            {selected.status === "awaiting_payment"
                              ? "لا يمكن تغيير قرار المراجعة بعد الإحالة للخزينة. تابِع السداد وإصدار الشهادة من شاشة مواعيد الخزينة."
                              : selected.status === "needs_info"
                              ? "تبقى الخيارات مقفولة حتى يقوم المهندس بتعديل الطلب وإعادة إرساله للمراجعة مرة أخرى."
                              : "تم إغلاق هذا الطلب وإخطار المهندس بالسبب."}
                          </p>
                          {selected.adminNote && (
                            <p className="mt-2 rounded-lg bg-white/70 px-2.5 py-1.5 font-bold">
                              الملاحظة المسجلة: {selected.adminNote}
                            </p>
                          )}
                          {selected.reviewedBy && (
                            <p className="tabular-nums mt-1.5 text-[11px] opacity-80">
                              بواسطة: {selected.reviewedBy}
                              {selected.reviewedAt
                                ? ` — ${selected.reviewedAt.replace("T", " ").slice(0, 16)}`
                                : ""}
                            </p>
                          )}
                        </div>
                      </div>

                      {selected.status === "awaiting_payment" && (
                        <Link
                          to="/admin/treasury"
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-indigo-700 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-indigo-800"
                        >
                          الانتقال للخزينة
                          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                )}

                {/* Audit Log Timeline */}
                <div className="border-t border-slate-100 pt-4">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                    <History className="h-4 w-4 text-slate-500" aria-hidden="true" />
                    سجل الإجراءات الموثّق (Audit Log)
                  </h3>
                  {!selected.auditLog?.length ? (
                    <p className="mt-2 text-[11px] text-slate-500">لا توجد إجراءات مسجلة بعد.</p>
                  ) : (
                    <ol className="mt-3 space-y-2 border-r-2 border-slate-200 pr-3">
                      {selected.auditLog.map((entry, idx) => (
                        <li key={`${entry.at}-${idx}`} className="text-xs">
                          <p className="font-extrabold text-slate-800">{entry.action}</p>
                          <p className="tabular-nums text-[11px] text-slate-500">
                            بواسطة: {entry.by || "النظام"} — {(entry.at || "").replace("T", " ").slice(0, 16)}
                          </p>
                          {entry.note && (
                            <p className="mt-0.5 text-[11px] font-medium text-slate-700">
                              {entry.note}
                            </p>
                          )}
                        </li>
                      ))}
                    </ol>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </AppShell>
  );
}