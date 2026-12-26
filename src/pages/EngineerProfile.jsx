import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { QRCodeSVG } from "qrcode.react";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
import { mapAuthError, useAuth } from "../context/AuthContext";
import { subscribeMyRequests } from "../services/requestsService";
import { todayCairoIso } from "../utils/date";
import { readOfflineCache, writeOfflineCache } from "../utils/offlineCache";

function getSubscriptionStatus(profile) {
  const today = todayCairoIso();
  const isActive =
    profile?.subscriptionStatus === "active" &&
    (!profile?.subscriptionExpiry ||
      profile.subscriptionExpiry === "—" ||
      profile.subscriptionExpiry >= today);

  if (isActive) {
    return {
      isActive: true,
      label: "اشتراك ساري",
      badgeCls: "bg-[#82F5C1] text-[#003825]",
      expiryText:
        profile?.subscriptionExpiry && profile.subscriptionExpiry !== "—"
          ? profile.subscriptionExpiry
          : "مفعّل",
    };
  }

  return {
    isActive: false,
    label: "اشتراك مستحق / بحاجة للتجديد",
    badgeCls: "bg-tertiary-container text-on-tertiary-container",
    expiryText:
      profile?.subscriptionExpiry && profile.subscriptionExpiry !== "—"
        ? profile.subscriptionExpiry
        : "غير مجدّد",
  };
}

export default function EngineerProfile() {
  const { user, profile, resetPassword, logout } = useAuth();
  const navigate = useNavigate();

  const [requests, setRequests] = useState(() =>
    user?.uid ? readOfflineCache(`engineer_requests_${user.uid}`, []) : []
  );
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [copiedCode, setCopiedCode] = useState("");
  const [qrModalCert, setQrModalCert] = useState(null);
  const [resetBusy, setResetBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    if (!user?.uid) return undefined;
    const unsub = subscribeMyRequests(
      user.uid,
      (list) => {
        setRequests(list);
        writeOfflineCache(`engineer_requests_${user.uid}`, list);
        setLoadingDocs(false);
      },
      () => setLoadingDocs(false)
    );
    return () => unsub();
  }, [user?.uid]);

  const sub = useMemo(() => getSubscriptionStatus(profile), [profile]);
  const isVerified = Boolean(profile?.verifiedBySyndicate) || sub.isActive;
  const fullName = profile?.fullName || user?.displayName || user?.email || "عضو النقابة";
  const accountEmail = profile?.email || user?.email || "—";
  const cardCertCode = profile?.cardCertCode || "";
  const profileCreatedDate = profile?.createdAt ? profile.createdAt.slice(0, 10) : "—";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const skills = Array.isArray(profile?.skills) ? profile.skills.filter(Boolean) : [];

  const issuedDocs = useMemo(() => {
    const items = [];
    const seen = new Set();

    if (cardCertCode) {
      seen.add(cardCertCode);
      items.push({
        id: `card-${cardCertCode}`,
        title: "بطاقة العضوية النقابية الرقمية",
        certCode: cardCertCode,
        issuedAt: profileCreatedDate,
        receiptNumber: sub.isActive ? "عضوية سارية" : "بحاجة للتجديد",
        isCard: true,
      });
    }

    requests
      .filter((r) => r.status === "issued" && r.certCode)
      .forEach((req) => {
        if (seen.has(req.certCode)) return;
        seen.add(req.certCode);
        items.push({
          id: req.id,
          title: req.serviceTitle || "وثيقة نقابية",
          certCode: req.certCode,
          issuedAt: (req.issuedAt || req.updatedAt || "").slice(0, 10) || "—",
          receiptNumber: req.receiptNumber || (Number(req.fee || 0) <= 0 ? "مجانية" : "—"),
          isCard: false,
        });
      });

    return items;
  }, [cardCertCode, profileCreatedDate, requests, sub.isActive]);

  const profileFields = [
    { label: "الاسم الكامل", value: fullName, dir: "rtl" },
    { label: "رقم القيد النقابي", value: profile?.syndicateId || "—", dir: "ltr", mono: true },
    { label: "الشعبة الهندسية", value: profile?.division || "—", dir: "rtl" },
    { label: "الفرع", value: profile?.branch || "—", dir: "rtl" },
    { label: "سنة التخرج", value: profile?.gradYear ? String(profile.gradYear) : "—", dir: "ltr", mono: true },
    { label: "رقم الهاتف المسجّل", value: profile?.phone || "—", dir: "ltr", mono: true },
    { label: "البريد الإلكتروني", value: accountEmail, dir: "ltr", mono: true },
    { label: "انتهاء الاشتراك", value: sub.expiryText, dir: "ltr", mono: true },
  ];

  const handleCopyCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      window.setTimeout(() => setCopiedCode(""), 2200);
    } catch {
      setFeedback({ type: "warning", text: `تعذر النسخ التلقائي — الكود هو: ${code}` });
    }
  };

  const handleResetPassword = async () => {
    if (!user?.email || resetBusy) return;
    setResetBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      await resetPassword(user.email);
      setFeedback({
        type: "success",
        text: `تم إرسال رابط تغيير كلمة المرور إلى بريدك المسجّل (${user.email}). تفقد البريد الوارد أو الرسائل غير المرغوب فيها.`,
      });
    } catch (err) {
      setFeedback({ type: "error", text: mapAuthError(err) });
    } finally {
      setResetBusy(false);
    }
  };

  const handleLogout = async () => {
    navigate("/", { replace: true });
    await logout();
  };

  return (
    <AppShell
      title="ملفي وحسابي"
      subtitle="البيانات النقابية الموثّقة، أرشيف الشهادات، وإعدادات الأمان"
      headerAction={
        <Link
          to="/engineer/new?service=srv_update"
          className="inline-flex min-h-[40px] items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            edit_note
          </span>
          <span className="hidden sm:inline">طلب تحديث البيانات</span>
        </Link>
      }
    >
      <div className="flex flex-col gap-gutter-lg font-body text-on-surface">
        <FeedbackBanner
          type={feedback.type}
          message={feedback.text}
          onClose={() => setFeedback({ type: "", text: "" })}
        />

        {/* Executive Member Ribbon */}
        <section className="rounded-xl bg-gradient-to-l from-[#002682] via-[#0037B0] to-[#1D4ED8] p-gutter-lg text-white sm:p-gutter-xl">
          <div className="flex flex-col justify-between gap-gutter-md md:flex-row md:items-center">
            <div className="flex flex-col gap-2">
              <h2 className="font-headline text-headline-sm font-bold text-white sm:text-headline-md">
                {fullName}
              </h2>
              <p className="font-body text-body-md text-[#DCE3FF]">
                {profile?.division || "شعبة هندسية"} — فرع {profile?.branch || "دمنهور"} • رقم القيد{" "}
                <span dir="ltr" className="font-mono font-semibold text-white">
                  {profile?.syndicateId || "—"}
                </span>
              </p>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 font-label text-label-md font-semibold ${sub.badgeCls}`}
                >
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    {sub.isActive ? "verified" : "schedule"}
                  </span>
                  <span>{sub.label}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 font-label text-label-md text-white">
                  <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                    {isVerified ? "verified_user" : "hourglass_top"}
                  </span>
                  <span>
                    {isVerified ? "عضوية موثّقة من النقابة" : "قيد التوثيق النقابي"}
                  </span>
                </span>
              </div>
            </div>

            <div className="no-print flex flex-wrap items-center gap-2.5">
              {cardCertCode && (
                <button
                  type="button"
                  onClick={() =>
                    setQrModalCert({
                      title: "بطاقة العضوية النقابية الرقمية",
                      certCode: cardCertCode,
                      issuedAt: profile?.createdAt ? profile.createdAt.slice(0, 10) : "—",
                      receiptNumber: sub.isActive ? "اشتراك ساري" : "اشتراك مستحق",
                    })
                  }
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-white px-4 py-2 font-label text-label-lg font-semibold text-[#002682] transition-colors hover:bg-[#EFEFFF]"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    qr_code_2
                  </span>
                  <span>عرض بطاقة QR</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/30 bg-white/10 px-4 py-2 font-label text-label-lg text-white transition-colors hover:bg-white/20"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  print
                </span>
                <span>طباعة الملف</span>
              </button>
            </div>
          </div>
        </section>

        {/* Main 2-Column Split */}
        <div className="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
          {/* Right Column (Main): Official Data + Issued Certificates Archive */}
          <div className="flex flex-col gap-gutter-lg lg:col-span-8">
            {/* Official Syndicate Record */}
            <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-gutter-sm">
                <div>
                  <h3 className="font-headline text-title-lg text-on-surface">
                    البيانات النقابية الرسمية
                  </h3>
                  <p className="font-label text-label-md text-on-surface-variant">
                    سجل العضوية المعتمد في قاعدة بيانات نقابة المهندسين بالبحيرة
                  </p>
                </div>
                <Link
                  to="/engineer/new?service=srv_update"
                  className="no-print inline-flex items-center gap-1 font-label text-label-md font-semibold text-primary hover:underline"
                >
                  <span>طلب تعديل بيانات</span>
                  <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                    arrow_back
                  </span>
                </Link>
              </div>

              <dl className="mt-gutter-md grid grid-cols-1 gap-x-gutter-lg gap-y-gutter-md sm:grid-cols-2">
                {profileFields.map((field) => (
                  <div
                    key={field.label}
                    className="flex flex-col gap-1 border-b border-outline-variant/60 pb-3"
                  >
                    <dt className="font-label text-label-md text-on-surface-variant">
                      {field.label}
                    </dt>
                    <dd
                      dir={field.dir}
                      className={`text-body-md font-semibold text-on-surface ${
                        field.mono ? "tabular-nums font-mono text-right" : ""
                      }`}
                    >
                      {field.value}
                    </dd>
                  </div>
                ))}
              </dl>

              {skills.length > 0 && (
                <div className="mt-gutter-md pt-1">
                  <span className="block font-label text-label-md text-on-surface-variant">
                    المهارات والتخصصات المسجّلة
                  </span>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-primary-tint px-3 py-1 font-label text-label-md font-semibold text-on-primary-tint"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-gutter-md flex items-start gap-2 rounded-lg bg-surface-container-low p-gutter-md text-body-sm text-on-surface-variant">
                <span
                  className="material-symbols-outlined mt-0.5 shrink-0 text-title-md text-secondary"
                  aria-hidden="true"
                >
                  shield_lock
                </span>
                <p className="leading-relaxed">
                  حفاظاً على سلامة السجل النقابي، لا تُعدَّل البيانات الرسمية مباشرة؛ يمكنك تقديم طلب
                  «تحديث بيانات العضوية» (مجاني بدون خزينة) ليتم مراجعته واعتماده من الإدارة.
                </p>
              </div>
            </section>

            {/* Issued Certificates & Documents Archive */}
            <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-outline-variant pb-gutter-sm">
                <div>
                  <h3 className="font-headline text-title-lg text-on-surface">
                    أرشيف الوثائق والشهادات الصادرة
                  </h3>
                  <p className="font-label text-label-md text-on-surface-variant">
                    جميع الشهادات والإفادات الموثّقة برمز QR المرتبطة بحسابك
                  </p>
                </div>
                <span className="tabular-nums rounded-full bg-primary-tint px-3 py-1 font-label text-label-md font-semibold text-on-primary-tint">
                  {issuedDocs.length} وثيقة
                </span>
              </div>

              {loadingDocs ? (
                <div className="flex items-center justify-center gap-2 py-8 text-on-surface-variant">
                  <span className="material-symbols-outlined animate-spin text-title-lg text-primary">
                    progress_activity
                  </span>
                  <span className="font-label text-label-md">جارٍ تحميل الوثائق الصادرة...</span>
                </div>
              ) : issuedDocs.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 py-8 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary-tint text-on-primary-tint">
                    <span className="material-symbols-outlined text-headline-sm" aria-hidden="true">
                      workspace_premium
                    </span>
                  </div>
                  <p className="font-title text-title-md text-on-surface">
                    لا توجد شهادات أو وثائق صادرة بعد
                  </p>
                  <p className="max-w-md font-body text-body-sm text-on-surface-variant">
                    بمجرد اعتماد أي طلب شهادة قيد أو إفادة أو تجديد كارنيه، ستظهر هنا تلقائياً مع
                    رمز التحقق الرقمي QR.
                  </p>
                  <Link
                    to="/engineer/new"
                    className="no-print inline-flex min-h-[40px] items-center justify-center rounded-lg bg-primary px-4 py-2 font-label text-label-lg text-on-primary transition-colors hover:bg-primary-container"
                  >
                    تقديم طلب جديد
                  </Link>
                </div>
              ) : (
                <div className="mt-gutter-sm divide-y divide-outline-variant/70">
                  {issuedDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary-tint text-on-primary-tint">
                          <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                            {doc.isCard ? "badge" : "workspace_premium"}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-title text-title-md text-on-surface">{doc.title}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-label text-label-md text-on-surface-variant">
                            <span dir="ltr" className="font-mono font-semibold text-primary">
                              {doc.certCode}
                            </span>
                            <span>الإصدار: {doc.issuedAt}</span>
                            <span>{doc.receiptNumber}</span>
                          </div>
                        </div>
                      </div>

                      <div className="no-print flex shrink-0 flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setQrModalCert(doc)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-outline-variant bg-surface px-3 py-1.5 font-label text-label-md text-on-surface transition-colors hover:border-primary hover:text-primary"
                        >
                          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                            qr_code_2
                          </span>
                          <span>رمز QR</span>
                        </button>
                        <Link
                          to={`/verify/${encodeURIComponent(doc.certCode)}`}
                          className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-primary-tint px-3 py-1.5 font-label text-label-md font-semibold text-on-primary-tint transition-colors hover:bg-primary hover:text-on-primary"
                        >
                          <span>التحقق العام</span>
                          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                            open_in_new
                          </span>
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Left Column (Sidebar): Digital QR Card + Account Security */}
          <div className="flex flex-col gap-gutter-lg lg:col-span-4">
            {/* Digital Membership QR Panel */}
            <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg">
              <h3 className="font-headline text-title-lg text-on-surface">
                بطاقة التحقق الرقمية
              </h3>
              <p className="mt-1 font-label text-label-md text-on-surface-variant">
                يمكن للجهات والمستشفيات مسح الرمز للتحقق الفوري من العضوية
              </p>

              {cardCertCode ? (
                <div className="mt-gutter-md flex flex-col items-center gap-gutter-sm">
                  <div className="rounded-xl border border-outline-variant bg-white p-3.5">
                    <QRCodeSVG
                      value={`${origin}/verify/${cardCertCode}`}
                      size={156}
                      level="M"
                      fgColor="#002682"
                    />
                  </div>
                  <span
                    dir="ltr"
                    className="rounded-md bg-surface-container-low px-3 py-1 font-mono text-mono-md font-semibold text-primary"
                  >
                    {cardCertCode}
                  </span>
                  <div className="no-print mt-1 flex w-full gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(cardCertCode)}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-outline-variant bg-surface px-3 py-1.5 font-label text-label-md text-on-surface transition-colors hover:bg-surface-container-low"
                    >
                      <span className="material-symbols-outlined text-[17px]" aria-hidden="true">
                        {copiedCode === cardCertCode ? "check" : "content_copy"}
                      </span>
                      <span>{copiedCode === cardCertCode ? "تم النسخ" : "نسخ الكود"}</span>
                    </button>
                    <Link
                      to={`/verify/${encodeURIComponent(cardCertCode)}`}
                      className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1 rounded-lg bg-primary px-3 py-1.5 font-label text-label-md text-on-primary transition-colors hover:bg-primary-container"
                    >
                      <span>صفحة التحقق</span>
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="mt-gutter-md rounded-lg bg-surface-container-low p-gutter-md text-center">
                  <span
                    className="material-symbols-outlined text-headline-md text-on-surface-variant"
                    aria-hidden="true"
                  >
                    qr_code_scanner
                  </span>
                  <p className="mt-2 font-body text-body-sm leading-relaxed text-on-surface-variant">
                    سيتم تفعيل كود QR الدائم للكارنيه الرقمي فور توثيق العضوية أو تجديد الاشتراك
                    السنوي.
                  </p>
                  <Link
                    to="/engineer/new?service=srv_renew"
                    className="no-print mt-3 inline-flex min-h-[38px] items-center justify-center rounded-lg bg-primary px-4 py-1.5 font-label text-label-md text-on-primary hover:bg-primary-container"
                  >
                    تجديد الاشتراك السنوي
                  </Link>
                </div>
              )}
            </section>

            {/* Account Security & Actions */}
            <section className="no-print rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg">
              <h3 className="font-headline text-title-lg text-on-surface">
                أمان الحساب والإعدادات
              </h3>
              <p className="mt-1 font-label text-label-md text-on-surface-variant">
                إدارة كلمة المرور وإجراءات الحساب السريعة
              </p>

              <div className="mt-gutter-md flex flex-col gap-2.5">
                <button
                  type="button"
                  disabled={resetBusy || !user?.email}
                  onClick={handleResetPassword}
                  className="inline-flex min-h-[42px] w-full items-center justify-between rounded-lg border border-outline-variant bg-surface px-3.5 py-2 font-label text-label-lg text-on-surface transition-colors hover:border-primary hover:text-primary disabled:opacity-60"
                >
                  <span className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                      lock_reset
                    </span>
                    <span>{resetBusy ? "جارٍ إرسال الرابط..." : "تغيير كلمة المرور عبر البريد"}</span>
                  </span>
                  <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                    arrow_back
                  </span>
                </button>

                <Link
                  to="/engineer/requests"
                  className="inline-flex min-h-[42px] w-full items-center justify-between rounded-lg border border-outline-variant bg-surface px-3.5 py-2 font-label text-label-lg text-on-surface transition-colors hover:border-primary hover:text-primary"
                >
                  <span className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                      assignment
                    </span>
                    <span>متابعة جميع طلباتي</span>
                  </span>
                  <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                    arrow_back
                  </span>
                </Link>

                <Link
                  to="/engineer/complaints"
                  className="inline-flex min-h-[42px] w-full items-center justify-between rounded-lg border border-outline-variant bg-surface px-3.5 py-2 font-label text-label-lg text-on-surface transition-colors hover:border-primary hover:text-primary"
                >
                  <span className="flex items-center gap-2">
                    <span className="material-symbols-outlined text-title-md text-primary" aria-hidden="true">
                      chat_bubble_outline
                    </span>
                    <span>الشكاوى والمقترحات</span>
                  </span>
                  <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                    arrow_back
                  </span>
                </Link>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="mt-1 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-error/30 bg-error-container/50 px-3.5 py-2 font-label text-label-lg text-on-error-container transition-colors hover:bg-error-container"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    logout
                  </span>
                  <span>تسجيل الخروج من الحساب</span>
                </button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {/* QR Preview Modal */}
      <ModalDialog
        open={Boolean(qrModalCert)}
        onClose={() => setQrModalCert(null)}
        title={qrModalCert?.title || "رمز التحقق الرقمي"}
        subtitle="يمكن مسح هذا الرمز للتحقق المباشر من صحة الوثيقة عبر بوابة النقابة"
        size="sm"
      >
        {qrModalCert && (
          <div className="flex flex-col items-center gap-gutter-md py-2 text-center">
            <div className="rounded-xl border border-outline-variant bg-white p-4">
              <QRCodeSVG
                value={`${origin}/verify/${qrModalCert.certCode}`}
                size={190}
                level="M"
                fgColor="#002682"
              />
            </div>
            <div className="flex flex-col gap-1">
              <span dir="ltr" className="font-mono text-title-md font-bold text-primary">
                {qrModalCert.certCode}
              </span>
              <span className="font-label text-label-md text-on-surface-variant">
                {fullName} • {qrModalCert.receiptNumber}
              </span>
            </div>
            <div className="flex w-full gap-2">
              <button
                type="button"
                onClick={() => handleCopyCode(qrModalCert.certCode)}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-lg border border-outline-variant bg-surface px-3 py-2 font-label text-label-md text-on-surface hover:bg-surface-container-low"
              >
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                  {copiedCode === qrModalCert.certCode ? "check" : "content_copy"}
                </span>
                <span>{copiedCode === qrModalCert.certCode ? "تم النسخ" : "نسخ الكود"}</span>
              </button>
              <Link
                to={`/verify/${encodeURIComponent(qrModalCert.certCode)}`}
                onClick={() => setQrModalCert(null)}
                className="inline-flex min-h-[40px] flex-1 items-center justify-center rounded-lg bg-primary px-3 py-2 font-label text-label-md text-on-primary hover:bg-primary-container"
              >
                فتح التحقق العام
              </Link>
            </div>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
