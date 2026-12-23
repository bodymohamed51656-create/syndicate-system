import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ShieldCheck, Search, ArrowRight, ArrowLeft, QrCode } from "lucide-react";

export default function VerifyLookup() {
  const [code, setCode] = useState("");
  const navigate = useNavigate();

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!cleaned) return;
    navigate(`/verify/${encodeURIComponent(cleaned)}`);
  };

  return (
    <div className="bg-blueprint flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="h-1.5 bg-blue-700" />
        <div className="p-6 sm:p-7">
          <div className="flex items-center justify-center gap-2 text-xs font-extrabold text-slate-800">
            <ShieldCheck className="h-4 w-4 text-blue-700" aria-hidden="true" />
            <span>منظومة التحقق الرقمي — نقابة المهندسين بالبحيرة</span>
          </div>

          <div className="mx-auto mt-6 flex h-12 w-12 items-center justify-center rounded-xl border border-blue-200 bg-blue-50 text-blue-700">
            <QrCode className="h-6 w-6" aria-hidden="true" />
          </div>

          <h1 className="mt-4 text-center text-lg font-extrabold text-slate-900">
            التحقق من صحة وثيقة أو بطاقة
          </h1>
          <p className="mt-1 text-center text-xs leading-relaxed text-slate-600">
            أدخل كود التحقق المطبوع على الشهادة أو البطاقة لمطابقة حالتها مباشرة مع سجل النقابة.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-3">
            <div>
              <label htmlFor="lookup-code" className="mb-1.5 block text-xs font-bold text-slate-700">
                كود الوثيقة
              </label>
              <div className="relative">
                <Search
                  className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="lookup-code"
                  type="text"
                  dir="ltr"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="BEH-2026-1001"
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2.5 pl-3 pr-10 text-left font-mono text-sm font-bold text-slate-900 outline-none focus:border-blue-600 focus:bg-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-blue-800"
            >
              التحقق الآن
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-[11px] text-slate-600">
            مثال تجريبي متاح للفحص:{" "}
            <Link
              to="/verify/BEH-2026-1001"
              dir="ltr"
              className="font-mono font-bold text-blue-700 underline underline-offset-4"
            >
              BEH-2026-1001
            </Link>
          </div>

          <Link
            to="/"
            className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            العودة للصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}