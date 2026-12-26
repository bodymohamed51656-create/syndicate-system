import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
import { useAuth } from "../context/AuthContext";
import { recordSystemAuditSafe } from "../services/auditService";
import {
  oneYearFromNowIso,
  revokeCertificate,
  subscribeAllCertificates,
} from "../services/certificatesService";
import {
  backfillUniqueEngineerIndexes,
  subscribeEngineersList,
  updateEngineerAdminFields,
} from "../services/engineersService";
import { sendNotification } from "../services/notificationsService";
import { todayCairoIso } from "../utils/date";

function isSubscriptionCurrentlyActive(eng, today) {
  if (!eng) return false;
  if (eng.subscriptionStatus !== "active") return false;
  if (eng.subscriptionExpiry && eng.subscriptionExpiry !== "—" && eng.subscriptionExpiry < today) {
    return false;
  }
  return true;
}

function isEngineerVerified(eng, today) {
  return Boolean(eng?.verifiedBySyndicate) || isSubscriptionCurrentlyActive(eng, today);
}

function getCertDisplayStatus(cert, today) {
  if (cert.status === "revoked") {
    return {
      key: "revoked",
      label: "ملغاة",
      cls: "border-error/35 bg-error-container text-on-error-container",
    };
  }
  if (cert.expiresAt && cert.expiresAt < today) {
    return {
      key: "expired",
      label: "منتهية الصلاحية",
      cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
    };
  }
  if (cert.status === "valid") {
    return {
      key: "valid",
      label: "سارية وموثّقة",
      cls: "border-secondary/30 bg-secondary-container text-on-secondary-container",
    };
  }
  return {
    key: "invalid",
    label: "غير صالحة",
    cls: "border-error/35 bg-error-container text-on-error-container",
  };
}

export default function AdminMembers() {
  const { user, profile, adminRole } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const [tab, setTab] = useState("members");
  const [engineers, setEngineers] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  // Filters
  const [memberQuery, setMemberQuery] = useState("");
  const [subFilter, setSubFilter] = useState("all");
  const [verifyFilter, setVerifyFilter] = useState("all");
  const [certQuery, setCertQuery] = useState("");
  const [certStatusFilter, setCertStatusFilter] = useState("all");

  // Edit Member Modal
  const [editingMember, setEditingMember] = useState(null);
  const [memberForm, setMemberForm] = useState({
    verifiedBySyndicate: false,
    subscriptionStatus: "due",
    subscriptionExpiry: oneYearFromNowIso(),
    adminNotes: "",
    notifyEngineer: true,
  });
  const [savingMember, setSavingMember] = useState(false);

  // Revoke Certificate Modal
  const [revokingCert, setRevokingCert] = useState(null);
  const [revokeReason, setRevokeReason] = useState("");
  const [revokingBusy, setRevokingBusy] = useState(false);

  useEffect(() => {
    let doneEng = false;
    let doneCert = false;
    const checkDone = () => {
      if (doneEng && doneCert) setLoading(false);
    };

    const u1 = subscribeEngineersList(
      (list) => {
        setEngineers(list);
        if (adminRole === "super_admin") {
          backfillUniqueEngineerIndexes(list);
        }
        doneEng = true;
        checkDone();
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل سجل المهندسين: ${err.message}` });
        doneEng = true;
        checkDone();
      }
    );

    const u2 = subscribeAllCertificates(
      (list) => {
        setCertificates(list);
        doneCert = true;
        checkDone();
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل سجل الشهادات: ${err.message}` });
        doneCert = true;
        checkDone();
      }
    );

    return () => {
      u1();
      u2();
    };
  }, [adminRole]);

  const today = todayCairoIso();

  const metrics = useMemo(() => {
    const activeSubs = engineers.filter((e) => isSubscriptionCurrentlyActive(e, today)).length;
    const unverifiedCount = engineers.filter((e) => !isEngineerVerified(e, today)).length;
    const revokedCerts = certificates.filter((c) => c.status === "revoked").length;
    return {
      totalEngineers: engineers.length,
      activeSubs,
      unverifiedCount,
      totalCerts: certificates.length,
      revokedCerts,
    };
  }, [engineers, certificates, today]);

  const filteredEngineers = useMemo(() => {
    const q = memberQuery.trim().toLowerCase();
    return engineers.filter((eng) => {
      const isActive = isSubscriptionCurrentlyActive(eng, today);
      const isVerified = isEngineerVerified(eng, today);
      const subOk =
        subFilter === "all" ||
        (subFilter === "active" && isActive) ||
        (subFilter === "due" && !isActive);
      const verOk =
        verifyFilter === "all" ||
        (verifyFilter === "verified" && isVerified) ||
        (verifyFilter === "unverified" && !isVerified);
      const textOk =
        !q ||
        (eng.fullName || "").toLowerCase().includes(q) ||
        (eng.syndicateId || "").toLowerCase().includes(q) ||
        (eng.email || "").toLowerCase().includes(q) ||
        (eng.division || "").toLowerCase().includes(q) ||
        (eng.branch || "").toLowerCase().includes(q);
      return subOk && verOk && textOk;
    });
  }, [engineers, memberQuery, subFilter, verifyFilter, today]);

  const filteredCertificates = useMemo(() => {
    const q = certQuery.trim().toLowerCase();
    return certificates.filter((cert) => {
      const st = getCertDisplayStatus(cert, today);
      const stOk = certStatusFilter === "all" || st.key === certStatusFilter;
      const textOk =
        !q ||
        (cert.certCode || "").toLowerCase().includes(q) ||
        (cert.engineerName || "").toLowerCase().includes(q) ||
        (cert.syndicateId || "").toLowerCase().includes(q) ||
        (cert.receiptNumber || "").toLowerCase().includes(q);
      return stOk && textOk;
    });
  }, [certificates, certQuery, certStatusFilter, today]);

  const openMemberModal = (eng) => {
    const activeSub = eng.subscriptionStatus === "active";
    setEditingMember(eng);
    setMemberForm({
      verifiedBySyndicate: Boolean(eng.verifiedBySyndicate) || activeSub,
      subscriptionStatus: activeSub ? "active" : "due",
      subscriptionExpiry:
        eng.subscriptionExpiry && eng.subscriptionExpiry !== "—"
          ? eng.subscriptionExpiry
          : oneYearFromNowIso(),
      adminNotes: eng.adminNotes || "",
      notifyEngineer: true,
    });
    setFeedback({ type: "", text: "" });
  };

  const handleSaveMember = async (e) => {
    e.preventDefault();
    if (!editingMember) return;
    setSavingMember(true);
    setFeedback({ type: "", text: "" });
    const effectiveVerified =
      memberForm.subscriptionStatus === "active" ? true : memberForm.verifiedBySyndicate;
    try {
      await updateEngineerAdminFields(editingMember.id, {
        verifiedBySyndicate: effectiveVerified,
        subscriptionStatus: memberForm.subscriptionStatus,
        subscriptionExpiry:
          memberForm.subscriptionStatus === "active" ? memberForm.subscriptionExpiry : "—",
        adminNotes: memberForm.adminNotes.trim(),
      });

      await recordSystemAuditSafe({
        action: "تحديث بيانات عضوية مهندس",
        entity: "member",
        entityId: editingMember.id,
        summary: `${editingMember.fullName} (قيد: ${editingMember.syndicateId || "—"}) — توثيق: ${
          effectiveVerified ? "موثّق" : "غير موثّق"
        } | اشتراك: ${memberForm.subscriptionStatus === "active" ? "سارٍ" : "مستحق"}`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });

      if (memberForm.notifyEngineer) {
        try {
          await sendNotification({
            title: "تحديث حالة العضوية النقابية",
            body: `تم تحديث بيانات عضويتك (${
              effectiveVerified ? "رقم القيد موثّق" : "قيد المراجعة"
            }) — حالة الاشتراك: ${
              memberForm.subscriptionStatus === "active"
                ? `سارٍ حتى ${memberForm.subscriptionExpiry}`
                : "مستحق التجديد"
            }.`,
            type: "info",
            target: editingMember.id,
            createdBy: adminName,
            link: "/engineer/profile",
          });
        } catch (err) {
          console.error("Optional member notification skipped:", err);
        }
      }

      setEditingMember(null);
      setFeedback({ type: "success", text: "تم تحديث بيانات عضوية المهندس بنجاح." });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر تحديث العضوية: ${err.message}` });
    } finally {
      setSavingMember(false);
    }
  };

  const handleConfirmRevoke = async (e) => {
    e.preventDefault();
    if (!revokingCert) return;
    if (!revokeReason.trim()) {
      setFeedback({ type: "error", text: "يرجى كتابة سبب إلغاء الشهادة لتوثيقه." });
      return;
    }

    setRevokingBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      await revokeCertificate(revokingCert.certCode, revokeReason.trim());

      await recordSystemAuditSafe({
        action: "إلغاء شهادة رقمية",
        entity: "certificate",
        entityId: revokingCert.certCode,
        summary: `${revokingCert.certCode} — ${revokingCert.engineerName || "—"} | السبب: ${revokeReason.trim()}`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });

      if (revokingCert.engineerId) {
        try {
          await sendNotification({
            title: `إلغاء وثيقة رقمية: ${revokingCert.certCode}`,
            body: `سبب الإلغاء: ${revokeReason.trim()}`,
            type: "alert",
            target: revokingCert.engineerId,
            createdBy: adminName,
            link: `/verify/${encodeURIComponent(revokingCert.certCode)}`,
          });
        } catch (err) {
          console.error("Optional revoke notification skipped:", err);
        }
      }

      const code = revokingCert.certCode;
      setRevokingCert(null);
      setRevokeReason("");
      setFeedback({ type: "success", text: `تم إلغاء الشهادة ${code} وتحديث صفحة التحقق العام فوراً.` });
    } catch (err) {
      setFeedback({ type: "error", text: `تعذر إلغاء الشهادة: ${err.message}` });
    } finally {
      setRevokingBusy(false);
    }
  };

  return (
    <AppShell
      title="إدارة الأعضاء والشهادات"
      subtitle="التحقق من أرقام القيد، حالة الاشتراكات، وإدارة أو إلغاء الشهادات الرقمية"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        {/* Metrics */}
        <section className="grid grid-cols-2 gap-3 sm:gap-gutter-md xl:grid-cols-4">
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm sm:p-gutter-lg">
            <p className="font-label text-xs text-on-surface-variant sm:text-label-md">إجمالي المهندسين</p>
            <p className="tabular-nums mt-1 font-headline text-headline-md text-on-surface sm:text-headline-lg">
              {metrics.totalEngineers}
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm sm:p-gutter-lg">
            <p className="font-label text-xs text-on-surface-variant sm:text-label-md">اشتراكات سارية</p>
            <p className="tabular-nums mt-1 font-headline text-headline-md text-secondary sm:text-headline-lg">
              {metrics.activeSubs}
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm sm:p-gutter-lg">
            <p className="font-label text-xs text-on-surface-variant sm:text-label-md">بانتظار التوثيق</p>
            <p className="tabular-nums mt-1 font-headline text-headline-md text-tertiary sm:text-headline-lg">
              {metrics.unverifiedCount}
            </p>
          </div>
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm sm:p-gutter-lg">
            <p className="font-label text-xs text-on-surface-variant sm:text-label-md">الشهادات الصادرة</p>
            <p className="tabular-nums mt-1 font-headline text-headline-md text-primary sm:text-headline-lg">
              {metrics.totalCerts}{" "}
              <span className="font-label text-xs text-error sm:text-label-lg">({metrics.revokedCerts} ملغاة)</span>
            </p>
          </div>
        </section>

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="grid w-full grid-cols-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-1 shadow-sm sm:inline-flex sm:w-auto sm:rounded-lg">
            <button
              type="button"
              onClick={() => setTab("members")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-gutter-xs rounded-lg px-gutter-md font-label text-label-lg transition-colors duration-state-change sm:min-h-9 sm:rounded-md ${
                tab === "members"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                groups
              </span>
              <span>الأعضاء ({engineers.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("certificates")}
              className={`inline-flex min-h-[40px] items-center justify-center gap-gutter-xs rounded-lg px-gutter-md font-label text-label-lg transition-colors duration-state-change sm:min-h-9 sm:rounded-md ${
                tab === "certificates"
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                verified
              </span>
              <span>الشهادات ({certificates.length})</span>
            </button>
          </div>
        </div>

        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {loading ? (
          <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-20 shadow-sm">
            <span
              className="material-symbols-outlined animate-spin text-headline-md text-primary"
              aria-hidden="true"
            >
              progress_activity
            </span>
          </div>
        ) : tab === "members" ? (
          <>
            {/* Members Filters */}
            <div className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <span
                  className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-title-md text-outline"
                  aria-hidden="true"
                >
                  search
                </span>
                <input
                  type="text"
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="ابحث بالاسم، رقم القيد، البريد الإلكتروني، الشعبة أو الفرع..."
                  className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="flex flex-wrap gap-gutter-xs">
                <select
                  aria-label="تصفية بحالة الاشتراك"
                  value={subFilter}
                  onChange={(e) => setSubFilter(e.target.value)}
                  className="rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md text-on-surface outline-none focus:border-primary"
                >
                  <option value="all">جميع الاشتراكات</option>
                  <option value="active">سارٍ</option>
                  <option value="due">مستحق / منتهي</option>
                </select>
                <select
                  aria-label="تصفية بحالة التوثيق"
                  value={verifyFilter}
                  onChange={(e) => setVerifyFilter(e.target.value)}
                  className="rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md text-on-surface outline-none focus:border-primary"
                >
                  <option value="all">جميع حالات التوثيق</option>
                  <option value="verified">موثّق القيد</option>
                  <option value="unverified">بانتظار التوثيق</option>
                </select>
              </div>
            </div>

            {filteredEngineers.length === 0 ? (
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
                لا يوجد مهندسون مطابقون للبحث الحالي.
              </div>
            ) : (
              <>
                {/* Mobile Member Cards */}
                <div className="flex flex-col gap-3 md:hidden">
                  {filteredEngineers.map((eng) => {
                    const isActive = isSubscriptionCurrentlyActive(eng, today);
                    const isVerified = isEngineerVerified(eng, today);
                    return (
                      <article
                        key={eng.id}
                        className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate font-title text-sm font-bold text-on-surface">
                              {eng.fullName || "مهندس"}
                            </p>
                            <p dir="ltr" className="truncate text-right font-mono text-[11px] text-on-surface-variant">
                              {eng.email || "—"}
                            </p>
                          </div>
                          <span dir="ltr" className="tabular-nums shrink-0 rounded-lg bg-primary-tint px-2.5 py-1 font-mono text-xs font-bold text-primary">
                            {eng.syndicateId || "—"}
                          </span>
                        </div>

                        <p className="text-xs text-on-surface-variant">
                          {eng.division || "—"} • {eng.branch || "—"}
                        </p>

                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label text-[11px] ${
                              isVerified
                                ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                                : "border-tertiary/30 bg-tertiary-container text-on-tertiary-container"
                            }`}
                          >
                            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
                              {isVerified ? "verified" : "pending"}
                            </span>
                            {isVerified ? "موثّق" : "بانتظار التوثيق"}
                          </span>
                          <span
                            className={`inline-block rounded-full border px-2.5 py-0.5 font-label text-[11px] ${
                              isActive
                                ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                                : "border-outline-variant bg-surface-container text-on-surface-variant"
                            }`}
                          >
                            {isActive ? `سارٍ حتى ${eng.subscriptionExpiry || "—"}` : "مستحق التجديد"}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => openMemberModal(eng)}
                          className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-primary/30 bg-primary-tint px-3 py-2 font-label text-xs font-bold text-on-primary-tint transition-colors hover:bg-primary hover:text-on-primary"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            manage_accounts
                          </span>
                          <span>إدارة العضوية والاشتراك</span>
                        </button>
                      </article>
                    );
                  })}
                </div>

                {/* Desktop Members Table */}
                <div className="hidden overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-right font-body text-body-md">
                    <thead className="border-b border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant">
                      <tr>
                        <th className="px-gutter-md py-gutter-sm font-semibold">المهندس</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">رقم القيد</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">الشعبة / الفرع</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">توثيق القيد</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">الاشتراك</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/60">
                      {filteredEngineers.map((eng) => {
                        const isActive = isSubscriptionCurrentlyActive(eng, today);
                        return (
                          <tr key={eng.id} className="hover:bg-surface-container-low/40">
                            <td className="px-gutter-md py-gutter-sm">
                              <p className="font-title text-body-md text-on-surface">
                                {eng.fullName || "مهندس"}
                              </p>
                              <p dir="ltr" className="text-right font-mono text-[11px] text-on-surface-variant">
                                {eng.email || "—"}
                              </p>
                            </td>
                            <td className="tabular-nums px-gutter-md py-gutter-sm font-mono text-mono-md font-bold text-primary">
                              {eng.syndicateId || "—"}
                            </td>
                            <td className="px-gutter-md py-gutter-sm text-on-surface-variant">
                              <p>{eng.division || "—"}</p>
                              <p className="font-label text-label-sm">{eng.branch || "—"}</p>
                            </td>
                            <td className="px-gutter-md py-gutter-sm">
                              {(() => {
                                const isVerified = isEngineerVerified(eng, today);
                                return (
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                                      isVerified
                                        ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                                        : "border-tertiary/30 bg-tertiary-container text-on-tertiary-container"
                                    }`}
                                  >
                                    <span className="material-symbols-outlined text-[14px]" aria-hidden="true">
                                      {isVerified ? "verified" : "pending"}
                                    </span>
                                    {isVerified ? "موثّق" : "بانتظار التوثيق"}
                                  </span>
                                );
                              })()}
                            </td>
                            <td className="px-gutter-md py-gutter-sm">
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 font-label text-label-sm ${
                                  isActive
                                    ? "border-secondary/30 bg-secondary-container text-on-secondary-container"
                                    : "border-outline-variant bg-surface-container text-on-surface-variant"
                                }`}
                              >
                                {isActive ? "سارٍ" : "مستحق التجديد"}
                              </span>
                              <p className="tabular-nums mt-0.5 font-label text-label-sm text-on-surface-variant">
                                حتى: {eng.subscriptionExpiry || "—"}
                              </p>
                            </td>
                            <td className="px-gutter-md py-gutter-sm">
                              <button
                                type="button"
                                onClick={() => openMemberModal(eng)}
                                className="inline-flex min-h-8 items-center gap-1 rounded-md border border-primary/30 bg-primary-tint px-gutter-sm font-label text-label-md text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary"
                              >
                                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                  manage_accounts
                                </span>
                                <span>إدارة العضوية</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            {/* Certificates Filters */}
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
                  value={certQuery}
                  onChange={(e) => setCertQuery(e.target.value)}
                  placeholder="ابحث بكود الشهادة، اسم المهندس، رقم القيد، أو رقم الإيصال..."
                  className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { value: "all", label: "الكل" },
                  { value: "valid", label: "سارية" },
                  { value: "expired", label: "منتهية" },
                  { value: "revoked", label: "ملغاة" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCertStatusFilter(opt.value)}
                    className={`rounded-md border px-gutter-sm py-1.5 font-label text-label-md transition-colors duration-state-change ${
                      certStatusFilter === opt.value
                        ? "border-primary bg-primary-tint text-on-primary-tint"
                        : "border-outline-variant bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container-low"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredCertificates.length === 0 ? (
              <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center font-label text-label-md text-on-surface-variant shadow-sm">
                لا توجد شهادات مطابقة للبحث الحالي.
              </div>
            ) : (
              <>
                {/* Mobile Certificates Cards */}
                <div className="flex flex-col gap-3 md:hidden">
                  {filteredCertificates.map((cert) => {
                    const st = getCertDisplayStatus(cert, today);
                    return (
                      <article
                        key={cert.certCode}
                        className="flex flex-col gap-3 rounded-2xl border border-outline-variant bg-surface-container-lowest p-4 shadow-sm"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              to={`/verify/${encodeURIComponent(cert.certCode)}`}
                              dir="ltr"
                              className="inline-block font-mono text-sm font-bold text-primary underline underline-offset-4"
                            >
                              {cert.certCode}
                            </Link>
                            <p className="mt-0.5 truncate font-title text-sm font-bold text-on-surface">
                              {cert.engineerName || "—"}
                            </p>
                          </div>
                          <span className={`shrink-0 rounded-full border px-2.5 py-0.5 font-label text-[11px] ${st.cls}`}>
                            {st.label}
                          </span>
                        </div>

                        <p className="text-xs text-on-surface-variant">
                          {cert.type || cert.serviceTitle || "شهادة نقابية"} • قيد: {cert.syndicateId || "—"}
                        </p>

                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-surface-container-low/70 px-3 py-2 text-xs text-on-surface-variant">
                          <span>
                            إصدار: <span dir="ltr" className="tabular-nums font-mono text-on-surface">{cert.issuedAt || "—"}</span>
                          </span>
                          <span>
                            انتهاء: <span dir="ltr" className="tabular-nums font-mono text-on-surface">{cert.expiresAt || "—"}</span>
                          </span>
                        </div>

                        {cert.status !== "revoked" && (
                          <button
                            type="button"
                            onClick={() => {
                              setRevokingCert(cert);
                              setRevokeReason("");
                            }}
                            className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-xl border border-error/40 bg-error-container px-3 py-2 font-label text-xs font-bold text-on-error-container"
                          >
                            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                              block
                            </span>
                            <span>إلغاء الشهادة</span>
                          </button>
                        )}
                      </article>
                    );
                  })}
                </div>

                {/* Desktop Certificates Table */}
                <div className="hidden overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-right font-body text-body-md">
                    <thead className="border-b border-outline-variant bg-surface-container-low font-label text-label-md text-on-surface-variant">
                      <tr>
                        <th className="px-gutter-md py-gutter-sm font-semibold">كود التحقق</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">المهندس / القيد</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">نوع الوثيقة</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">الإصدار / الانتهاء</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">الحالة</th>
                        <th className="px-gutter-md py-gutter-sm font-semibold">الإجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-outline-variant/60">
                      {filteredCertificates.map((cert) => {
                        const st = getCertDisplayStatus(cert, today);
                        return (
                          <tr key={cert.certCode} className="hover:bg-surface-container-low/40">
                            <td className="px-gutter-md py-gutter-sm">
                              <Link
                                to={`/verify/${encodeURIComponent(cert.certCode)}`}
                                dir="ltr"
                                className="inline-flex items-center gap-1 font-mono text-mono-md font-bold text-primary underline underline-offset-4"
                              >
                                {cert.certCode}
                              </Link>
                              {cert.receiptNumber && (
                                <p dir="ltr" className="text-right font-mono text-[10px] text-on-surface-variant">
                                  {cert.receiptNumber}
                                </p>
                              )}
                            </td>
                            <td className="px-gutter-md py-gutter-sm">
                              <p className="font-title text-body-md text-on-surface">
                                {cert.engineerName || "—"}
                              </p>
                              <p className="tabular-nums font-label text-label-sm text-on-surface-variant">
                                قيد: {cert.syndicateId || "—"}
                              </p>
                            </td>
                            <td className="px-gutter-md py-gutter-sm font-label text-label-md text-on-surface">
                              {cert.type || cert.serviceTitle || "شهادة نقابية"}
                            </td>
                            <td className="tabular-nums px-gutter-md py-gutter-sm font-label text-label-sm text-on-surface-variant">
                              <p>إصدار: {cert.issuedAt || "—"}</p>
                              <p>انتهاء: {cert.expiresAt || "—"}</p>
                            </td>
                            <td className="px-gutter-md py-gutter-sm">
                              <span
                                className={`inline-block rounded-full border px-2.5 py-0.5 font-label text-label-sm ${st.cls}`}
                              >
                                {st.label}
                              </span>
                              {cert.revokeReason && (
                                <p className="mt-0.5 max-w-[180px] truncate font-label text-[10px] text-on-error-container">
                                  {cert.revokeReason}
                                </p>
                              )}
                            </td>
                            <td className="px-gutter-md py-gutter-sm">
                              {cert.status !== "revoked" ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRevokingCert(cert);
                                    setRevokeReason("");
                                  }}
                                  className="inline-flex min-h-8 items-center gap-1 rounded-md border border-error/40 bg-error-container px-gutter-sm font-label text-label-md text-on-error-container transition-opacity hover:opacity-90"
                                >
                                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                                    block
                                  </span>
                                  <span>إلغاء الشهادة</span>
                                </button>
                              ) : (
                                <span className="font-label text-label-sm text-on-surface-variant">
                                  ملغاة نهائياً
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                </div>
              </>
            )}
          </>
        )}
      </div>

      {/* Edit Member Modal */}
      <ModalDialog
        open={Boolean(editingMember)}
        onClose={() => !savingMember && setEditingMember(null)}
        title="إدارة عضوية المهندس"
        subtitle={
          editingMember
            ? `${editingMember.fullName || ""} — قيد: ${editingMember.syndicateId || "—"}`
            : ""
        }
        size="md"
      >
        {editingMember && (
          <form onSubmit={handleSaveMember} className="flex flex-col gap-gutter-md">
            <label className="flex cursor-pointer items-start gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md font-label text-label-md text-on-surface">
              <input
                type="checkbox"
                checked={
                  memberForm.subscriptionStatus === "active"
                    ? true
                    : memberForm.verifiedBySyndicate
                }
                disabled={memberForm.subscriptionStatus === "active"}
                onChange={(e) =>
                  setMemberForm((f) => ({ ...f, verifiedBySyndicate: e.target.checked }))
                }
                className="mt-0.5 h-4 w-4 rounded border-outline-variant accent-secondary disabled:opacity-70"
              />
              <span>
                رقم القيد النقابي موثّق ومطابق لسجلات النقابة
                {memberForm.subscriptionStatus === "active" && (
                  <span className="mt-0.5 block text-label-sm text-secondary">
                    يُفعَّل التوثيق تلقائياً طالما الاشتراك السنوي سارٍ ومفعّل.
                  </span>
                )}
              </span>
            </label>

            <div>
              <label
                htmlFor="member-sub-status"
                className="mb-1 block font-label text-label-lg text-on-surface"
              >
                حالة الاشتراك السنوي
              </label>
              <select
                id="member-sub-status"
                value={memberForm.subscriptionStatus}
                onChange={(e) => {
                  const nextSub = e.target.value;
                  setMemberForm((f) => ({
                    ...f,
                    subscriptionStatus: nextSub,
                    verifiedBySyndicate: nextSub === "active" ? true : f.verifiedBySyndicate,
                  }));
                }}
                className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-label text-label-lg text-on-surface outline-none focus:border-primary"
              >
                <option value="due">مستحق التجديد</option>
                <option value="active">سارٍ ومفعّل</option>
              </select>
            </div>

            {memberForm.subscriptionStatus === "active" && (
              <div>
                <label
                  htmlFor="member-sub-expiry"
                  className="mb-1 block font-label text-label-lg text-on-surface"
                >
                  تاريخ انتهاء الاشتراك
                </label>
                <input
                  id="member-sub-expiry"
                  type="date"
                  required
                  value={memberForm.subscriptionExpiry}
                  onChange={(e) =>
                    setMemberForm((f) => ({ ...f, subscriptionExpiry: e.target.value }))
                  }
                  className="tabular-nums w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface outline-none focus:border-primary"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="member-admin-notes"
                className="mb-1 block font-label text-label-lg text-on-surface"
              >
                ملاحظات إدارية داخلية (اختياري)
              </label>
              <textarea
                id="member-admin-notes"
                rows={2}
                value={memberForm.adminNotes}
                onChange={(e) => setMemberForm((f) => ({ ...f, adminNotes: e.target.value }))}
                placeholder="مثال: تم الاطلاع على أصل الكارنيه بتاريخ..."
                className="w-full resize-none rounded-md border border-outline-variant bg-surface px-3.5 py-2 font-body text-body-md text-on-surface outline-none focus:border-primary"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 font-label text-label-md text-on-surface-variant">
              <input
                type="checkbox"
                checked={memberForm.notifyEngineer}
                onChange={(e) =>
                  setMemberForm((f) => ({ ...f, notifyEngineer: e.target.checked }))
                }
                className="h-4 w-4 rounded border-outline-variant accent-primary"
              />
              <span>إرسال إشعار للمهندس بهذا التحديث</span>
            </label>

            <button
              type="submit"
              disabled={savingMember}
              className="inline-flex min-h-11 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:opacity-60"
            >
              <span
                className={`material-symbols-outlined text-title-md ${
                  savingMember ? "animate-spin" : ""
                }`}
                aria-hidden="true"
              >
                {savingMember ? "progress_activity" : "save"}
              </span>
              <span>حفظ التعديلات</span>
            </button>
          </form>
        )}
      </ModalDialog>

      {/* Revoke Certificate Modal */}
      <ModalDialog
        open={Boolean(revokingCert)}
        onClose={() => !revokingBusy && setRevokingCert(null)}
        title="إلغاء شهادة رقمية"
        subtitle={revokingCert ? `${revokingCert.certCode} — ${revokingCert.engineerName || ""}` : ""}
        size="md"
      >
        {revokingCert && (
          <form onSubmit={handleConfirmRevoke} className="flex flex-col gap-gutter-md">
            <FeedbackBanner
              type="warning"
              message="سيؤدي هذا الإجراء إلى إظهار الوثيقة كـ «ملغاة» فوراً في صفحة التحقق العام (QR) ولن يمكن التراجع عنه."
            />

            <div>
              <label
                htmlFor="revoke-reason"
                className="mb-1 block font-label text-label-lg text-on-surface"
              >
                سبب الإلغاء (إجباري — يظهر للموثق والمهندس)
              </label>
              <textarea
                id="revoke-reason"
                rows={3}
                required
                value={revokeReason}
                onChange={(e) => setRevokeReason(e.target.value)}
                placeholder="مثال: خطأ في البيانات المطبوعة وتم إصدار شهادة بديلة برقم..."
                className="w-full resize-none rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md text-on-surface outline-none focus:border-error focus:ring-2 focus:ring-error/20"
              />
            </div>

            <div className="flex flex-wrap justify-end gap-gutter-sm">
              <button
                type="button"
                disabled={revokingBusy}
                onClick={() => setRevokingCert(null)}
                className="inline-flex min-h-10 items-center rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface hover:bg-surface-container-low"
              >
                تراجع
              </button>
              <button
                type="submit"
                disabled={revokingBusy}
                className="inline-flex min-h-10 items-center gap-gutter-xs rounded-md bg-error px-gutter-md font-label text-label-lg text-on-error transition-opacity hover:opacity-90 disabled:opacity-60"
              >
                <span
                  className={`material-symbols-outlined text-title-md ${
                    revokingBusy ? "animate-spin" : ""
                  }`}
                  aria-hidden="true"
                >
                  {revokingBusy ? "progress_activity" : "block"}
                </span>
                <span>تأكيد إلغاء الشهادة</span>
              </button>
            </div>
          </form>
        )}
      </ModalDialog>
    </AppShell>
  );
}
