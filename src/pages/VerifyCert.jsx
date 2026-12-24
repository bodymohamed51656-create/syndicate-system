import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { onValue, ref } from "firebase/database";
import { db } from "../config/firebase";
import { todayCairoIso } from "../utils/date";
import { sanitizeCertCode } from "../utils/validation";

function getCertificateStatus(cert) {
  if (!cert) return null;
  const isRevoked = cert.status === "revoked";
  const isExpired =
    !isRevoked && Boolean(cert.expiresAt) && String(cert.expiresAt) < todayCairoIso();
  const isValid = cert.status === "valid" && !isExpired;

  if (isRevoked) {
    return {
      key: "revoked",
      title: "وثيقة ملغاة",
      subtitle: cert.revokeReason
        ? `سبب الإلغاء: ${cert.revokeReason}`
        : "تم إلغاء هذه الوثيقة من إدارة النقابة.",
      icon: "block",
      wrapCls: "border-error/40 bg-error-container text-on-error-container",
      iconCls: "bg-error text-on-error",
    };
  }

  if (isExpired) {
    return {
      key: "expired",
      title: "وثيقة منتهية الصلاحية",
      subtitle: `انتهت صلاحية هذه الوثيقة في ${cert.expiresAt}. يُرجى التجديد لإصدار وثيقة سارية.`,
      icon: "schedule",
      wrapCls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
      iconCls: "bg-tertiary text-on-tertiary",
    };
  }

  if (isValid) {
    return {
      key: "valid",
      title: "وثيقة سارية وموثّقة",
      subtitle: cert.type || cert.serviceTitle || "وثيقة صادرة عن نقابة المهندسين بالبحيرة",
      icon: "verified",
      wrapCls: "border-secondary/30 bg-secondary-container/75 text-on-secondary-container",
      iconCls: "bg-secondary text-on-secondary",
    };
  }

  return {
    key: "invalid",
    title: "وثيقة غير صالحة",
    subtitle: cert.type || "حالة الوثيقة غير معتمدة حالياً.",
    icon: "error",
    wrapCls: "border-error/40 bg-error-container text-on-error-container",
    iconCls: "bg-error text-on-error",
  };
}

export default function VerifyCert() {
  const { certCode: rawCertCode } = useParams();
  const cleanCode = useMemo(() => sanitizeCertCode(rawCertCode || ""), [rawCertCode]);

  const [certState, setCertState] = useState({ code: "", cert: null, error: "" });

  useEffect(() => {
    if (!cleanCode) return undefined;

    const unsub = onValue(
      ref(db, `certificates/${cleanCode}`),
      (snap) => {
        setCertState({
          code: cleanCode,
          cert: snap.exists() ? snap.val() : null,
          error: "",
        });
      },
      (err) => {
        setCertState({ code: cleanCode, cert: null, error: err.message });
      }
    );
    return () => unsub();
  }, [cleanCode]);

  const loading = Boolean(cleanCode) && certState.code !== cleanCode;
  const cert = cleanCode && certState.code === cleanCode ? certState.cert : null;
  const error = cleanCode && certState.code === cleanCode ? certState.error : "";

  const statusMeta = useMemo(() => getCertificateStatus(cert), [cert]);

  const rows = cert
    ? [
        ["الاسم", cert.engineerName || "—", "rtl"],
        ["رقم القيد", cert.syndicateId || "—", "ltr"],
        ["الشعبة", cert.division || "—", "rtl"],
        ["الفرع", cert.branch || "—", "rtl"],
        ["رقم الإيصال", cert.receiptNumber || "—", "ltr"],
        ["تاريخ الإصدار", cert.issuedAt || "—", "ltr"],
        ["صالحة حتى", cert.expiresAt || "—", "ltr"],
        ["كود التحقق", cert.certCode || cleanCode, "ltr"],
      ]
    : [];

  return (
    <div className="bg-blueprint-subtle flex min-h-screen items-center justify-center bg-surface px-gutter-md py-gutter-xl font-body text-on-surface">
      <article className="w-full max-w-lg overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-sm">
        <div className="h-1.5 bg-gradient-to-l from-primary via-primary-container to-secondary" />

        <div className="p-gutter-lg sm:p-gutter-xl">
          {/* Header */}
          <div className="mb-gutter-lg flex items-center justify-center gap-gutter-sm">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-tint text-on-primary-tint">
              <span className="material-symbols-outlined text-title-lg" aria-hidden="true">
                verified_user
              </span>
            </div>
            <div className="text-right">
              <p className="font-headline text-title-md text-on-surface">
                منظومة التحقق الرقمي
              </p>
              <p className="font-label text-label-md text-on-surface-variant">
                نقابة المهندسين الفرعية بالبحيرة
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center gap-gutter-sm py-12 text-on-surface-variant">
              <span
                className="material-symbols-outlined animate-spin text-headline-lg text-primary"
                aria-hidden="true"
              >
                progress_activity
              </span>
              <p className="font-label text-label-lg">جارٍ التحقق من صحة الوثيقة...</p>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="rounded-lg border border-error/40 bg-error-container p-gutter-md text-center font-label text-label-lg text-on-error-container"
            >
              حدث خطأ أثناء الاتصال بقاعدة البيانات: {error}
            </div>
          ) : !cleanCode || !cert ? (
            <div className="rounded-lg border border-error/30 bg-error-container/60 p-gutter-lg text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-error text-on-error">
                <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                  gpp_bad
                </span>
              </div>
              <h1 className="mt-gutter-md font-headline text-headline-sm text-on-surface">
                وثيقة غير مسجلة
              </h1>
              <p className="mt-gutter-xs font-body text-body-md text-on-surface-variant">
                لا يوجد سجل مطابق للكود المدخل:{" "}
                <strong dir="ltr" className="font-mono text-mono-md text-on-surface">
                  {rawCertCode || "—"}
                </strong>
              </p>
              <p className="mt-gutter-sm font-label text-label-md text-on-error-container">
                تأكد من كتابة الكود بصيغة صحيحة مثل <span dir="ltr" className="font-mono">BEH-2026-1001</span>.
              </p>
            </div>
          ) : (
            <>
              <div className={`rounded-lg border p-gutter-md text-center ${statusMeta.wrapCls}`}>
                <div
                  className={`mx-auto flex h-12 w-12 items-center justify-center rounded-full ${statusMeta.iconCls}`}
                >
                  <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                    {statusMeta.icon}
                  </span>
                </div>
                <h1 className="mt-gutter-sm font-headline text-headline-sm">
                  {statusMeta.title}
                </h1>
                <p className="mt-gutter-xs font-label text-label-md leading-relaxed">
                  {statusMeta.subtitle}
                </p>
              </div>

              <dl className="mt-gutter-lg overflow-hidden rounded-lg border border-outline-variant">
                {rows.map(([label, value, dir], i) => (
                  <div
                    key={label}
                    className={`flex items-center justify-between gap-gutter-md px-gutter-md py-gutter-sm ${
                      i % 2 === 0 ? "bg-surface-container-low/60" : "bg-surface-container-lowest"
                    } ${i > 0 ? "border-t border-outline-variant" : ""}`}
                  >
                    <dt className="font-label text-label-md text-on-surface-variant">{label}</dt>
                    <dd
                      dir={dir}
                      className="tabular-nums truncate text-right font-title text-body-md font-bold text-on-surface"
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>

              <p className="mt-gutter-md text-center font-label text-label-md text-on-surface-variant">
                تاريخ الفحص (بتوقيت القاهرة):{" "}
                <span dir="ltr" className="tabular-nums font-mono">
                  {todayCairoIso()}
                </span>
              </p>
            </>
          )}

          <div className="no-print mt-gutter-lg flex flex-wrap gap-gutter-sm">
            {cert && (
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex min-h-10 flex-1 items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  print
                </span>
                <span>طباعة</span>
              </button>
            )}
            <Link
              to="/verify"
              className="inline-flex min-h-10 flex-1 items-center justify-center gap-gutter-xs rounded-md border border-outline-variant bg-surface-container-low px-gutter-md font-label text-label-lg text-primary transition-colors duration-state-change hover:bg-primary-tint"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                search
              </span>
              <span>فحص كود آخر</span>
            </Link>
            <Link
              to="/"
              className="inline-flex min-h-10 w-full items-center justify-center gap-gutter-xs rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container sm:w-auto sm:flex-1"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                home
              </span>
              <span>الرئيسية</span>
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}