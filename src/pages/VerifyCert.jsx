import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { onValue, ref } from "firebase/database";
import {
  CheckCircle2,
  XCircle,
  Loader2,
  ShieldCheck,
  ArrowRight,
  Printer,
} from "lucide-react";
import { db } from "../config/firebase";

export default function VerifyCert() {
  const { certCode } = useParams();
  const [cert, setCert] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const unsub = onValue(
      ref(db, `certificates/${certCode}`),
      (snap) => {
        setCert(snap.exists() ? snap.val() : null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, [certCode]);

  const isValid = cert && cert.status === "valid";

  return (
    <div className="bg-blueprint flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="h-1.5 bg-blue-700" />

        <div className="p-6">
          <div className="mb-5 flex items-center justify-center gap-2 text-xs font-extrabold text-slate-800">
            <ShieldCheck className="h-4 w-4 text-blue-700" />
            <span>منظومة التحقق الرقمي — نقابة المهندسين بالبحيرة</span>
          </div>

          {loading ? (
            <div className="py-12 text-center text-slate-500">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-blue-700" />
              <p className="mt-3 text-sm font-semibold">جاري التحقق من الوثيقة...</p>
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-sm text-rose-800">
              حدث خطأ أثناء الاتصال: {error}
            </div>
          ) : !cert ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-6 text-center">
              <XCircle className="mx-auto h-12 w-12 text-rose-600" />
              <h1 className="mt-3 text-lg font-extrabold text-slate-900">وثيقة غير مسجلة</h1>
              <p className="mt-1 text-xs text-slate-600">
                لا يوجد سجل مطابق للكود:{" "}
                <strong dir="ltr" className="font-mono text-slate-900">
                  {certCode}
                </strong>
              </p>
            </div>
          ) : (
            <>
              <div
                className={`rounded-xl border p-4 text-center ${
                  isValid
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-800"
                }`}
              >
                {isValid ? (
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                ) : (
                  <XCircle className="mx-auto h-10 w-10 text-rose-600" />
                )}
                <h1 className="mt-2 text-lg font-extrabold">
                  {isValid ? "وثيقة سارية وموثّقة" : "وثيقة ملغاة أو منتهية"}
                </h1>
                <p className="mt-0.5 text-xs font-semibold">{cert.type}</p>
              </div>

              <dl className="mt-5 overflow-hidden rounded-xl border border-slate-200 text-xs">
                {[
                  ["الاسم", cert.engineerName],
                  ["رقم القيد", cert.syndicateId],
                  ["الشعبة", cert.division],
                  ["الفرع", cert.branch],
                  ["رقم الإيصال", cert.receiptNumber],
                  ["تاريخ الإصدار", cert.issuedAt],
                  ["صالحة حتى", cert.expiresAt],
                  ["كود التحقق", cert.certCode],
                ].map(([label, value], i) => (
                  <div
                    key={label}
                    className={`flex items-center justify-between gap-4 px-4 py-2.5 ${
                      i % 2 === 0 ? "bg-slate-50/70" : "bg-white"
                    } ${i > 0 ? "border-t border-slate-200" : ""}`}
                  >
                    <dt className="font-semibold text-slate-500">{label}</dt>
                    <dd
                      dir={label === "كود التحقق" || label === "رقم الإيصال" ? "ltr" : "rtl"}
                      className="tabular-nums font-extrabold text-slate-900"
                    >
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </>
          )}

          <div className="no-print mt-5 flex gap-2">
            {cert && (
              <button
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
              >
                <Printer className="h-3.5 w-3.5" />
                طباعة
              </button>
            )}
            <Link
              to="/"
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
            >
              <ArrowRight className="h-3.5 w-3.5" />
              الرئيسية
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}