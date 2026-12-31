import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { mapAuthError, useAuth } from "../context/AuthContext";
import BrandLogo from "../components/ui/BrandLogo";
import { verifyHumanBeforeAuth } from "../services/botProtectionService";
import {
  isValidSyndicateId,
  normalizeEgyptPhone,
  normalizeSyndicateIdKey,
  SYNDICATE_ID_LENGTH,
  toAsciiDigits,
} from "../utils/validation";

const ENGINEERING_DIVISIONS = [
  "هندسة الحاسبات والاتصالات",
  "الهندسة المدنية",
  "الهندسة المعمارية",
  "الهندسة الكهربائية",
  "الهندسة الميكانيكية",
  "هندسة البترول والتعدين",
  "الهندسة الكيميائية",
];

const BEHEIRA_BRANCHES = [
  "دمنهور",
  "كفر الدوار",
  "إيتاي البارود",
  "كوم حمادة",
  "رشيد",
  "أبو حمص",
  "المحمودية",
  "بدر",
  "وادي النطرون",
  "إدكو",
  "شبراخيت",
  "الدلنجات",
  "الرحمانية",
  "حوش عيسى",
  "أبو المطامير",
  "النوبارية",
];

const CURRENT_YEAR = new Date().getFullYear();

const INITIAL_REGISTER_STATE = {
  fullName: "",
  syndicateId: "",
  division: ENGINEERING_DIVISIONS[0],
  branch: BEHEIRA_BRANCHES[0],
  gradYear: "",
  phone: "",
  email: "",
  password: "",
};

const INPUT_CLASS =
  "min-h-[44px] w-full rounded-lg border border-outline-variant bg-surface px-3.5 py-2.5 text-body-md text-on-surface placeholder:text-outline outline-none transition-colors duration-state-change focus:border-primary focus:ring-2 focus:ring-primary/20";

function resolvePostLoginPath(role, location) {
  const fromLoc = location.state?.from;
  const rawFrom =
    typeof fromLoc === "string"
      ? fromLoc
      : fromLoc?.pathname
      ? `${fromLoc.pathname}${fromLoc.search || ""}`
      : "";

  const isSafeInternal =
    rawFrom.startsWith("/") && !rawFrom.startsWith("//") && !rawFrom.includes("\\");

  if (role === "admin") {
    return isSafeInternal && rawFrom.startsWith("/admin") ? rawFrom : "/admin";
  }

  return isSafeInternal && rawFrom.startsWith("/engineer") ? rawFrom : "/engineer";
}

export default function Login() {
  const { user, role, loading: authLoading, login, registerEngineer, resetPassword } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const mode = searchParams.get("mode") === "register" ? "register" : "login";

  // حقول تسجيل الدخول
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // حقول إنشاء حساب مهندس
  const [regForm, setRegForm] = useState(INITIAL_REGISTER_STATE);
  const [showRegPassword, setShowRegPassword] = useState(false);

  // إشارات الحماية ضد البوتات (حقل مخفي + توقيت فتح النموذج)
  const [botTrap, setBotTrap] = useState("");
  const formLoadedAtRef = useRef(0);

  // حالات الإرسال والتنبيهات
  const [submitting, setSubmitting] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    formLoadedAtRef.current = Date.now();
  }, [mode]);

  useEffect(() => {
    if (!authLoading && user && role) {
      navigate(resolvePostLoginPath(role, location), { replace: true });
    }
  }, [authLoading, user, role, navigate, location]);

  const updateRegField = (field) => (e) => {
    const value = e.target.value;
    setRegForm((prev) => ({ ...prev, [field]: value }));
  };

  const switchTab = (nextMode) => {
    setStatusMessage("");
    setErrorMessage("");
    setSearchParams(nextMode === "register" ? { mode: "register" } : {}, { replace: true });
  };

  const handleTabKeyDown = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    switchTab(mode === "login" ? "register" : "login");
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");

    const email = loginEmail.trim();
    if (!email || !loginPassword) {
      setErrorMessage("يرجى إدخال البريد الإلكتروني وكلمة المرور.");
      return;
    }

    setSubmitting(true);
    try {
      await verifyHumanBeforeAuth({
        action: "login",
        honeypot: botTrap,
        formLoadedAt: formLoadedAtRef.current,
      });
      const result = await login(email, loginPassword, rememberMe);
      const resolvedRole = result?.role || role;
      setStatusMessage("تم التحقق من بيانات العضوية بنجاح. جارٍ تحويلك إلى البوابة...");
      if (resolvedRole) {
        navigate(resolvePostLoginPath(resolvedRole, location), { replace: true });
      }
    } catch (err) {
      setErrorMessage(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setStatusMessage("");

    const fullName = regForm.fullName.trim();
    const syndicateId = normalizeSyndicateIdKey(regForm.syndicateId);
    const gradYearStr = String(regForm.gradYear).trim();
    const gradYearNum = Number(gradYearStr);
    const phone = normalizeEgyptPhone(regForm.phone);
    const email = regForm.email.trim();
    const password = regForm.password;

    if (!fullName || fullName.split(/\s+/).length < 2) {
      setErrorMessage("يرجى إدخال الاسم الكامل (ثنائياً على الأقل).");
      return;
    }
    if (!isValidSyndicateId(syndicateId)) {
      setErrorMessage(
        `رقم القيد النقابي يجب أن يتكوّن من ${SYNDICATE_ID_LENGTH} أرقام بالضبط.`
      );
      return;
    }
    if (
      !/^\d{4}$/.test(gradYearStr) ||
      gradYearNum < 1950 ||
      gradYearNum > CURRENT_YEAR
    ) {
      setErrorMessage(`يرجى إدخال سنة تخرج صحيحة (من 1950 حتى ${CURRENT_YEAR}).`);
      return;
    }
    if (!/^01[0125]\d{8}$/.test(phone)) {
      setErrorMessage("يرجى إدخال رقم هاتف مصري صحيح مكوّن من 11 رقماً (مثال: 01012345678).");
      return;
    }
    if (!email) {
      setErrorMessage("يرجى إدخال البريد الإلكتروني.");
      return;
    }
    if (password.length < 8) {
      setErrorMessage("كلمة المرور يجب ألا تقل عن 8 أحرف.");
      return;
    }

    setSubmitting(true);
    try {
      await verifyHumanBeforeAuth({
        action: "register",
        honeypot: botTrap,
        formLoadedAt: formLoadedAtRef.current,
      });
      const created = await registerEngineer({
        fullName,
        syndicateId,
        division: regForm.division,
        branch: regForm.branch,
        gradYear: gradYearStr,
        phone,
        email,
        password,
      });
      setStatusMessage(
        created?.verificationSent === false
          ? "تم إنشاء الحساب بنجاح! جارٍ تحويلك لصفحة تأكيد البريد الإلكتروني..."
          : "تم إنشاء الحساب وإرسال رابط التفعيل إلى بريدك الإلكتروني! جارٍ التحويل..."
      );
      navigate(resolvePostLoginPath("engineer", location), { replace: true });
    } catch (err) {
      setErrorMessage(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async () => {
    setErrorMessage("");
    setStatusMessage("");

    const email = loginEmail.trim();
    if (!email) {
      setErrorMessage("اكتب بريدك الإلكتروني أولاً ثم اضغط على «نسيت كلمة المرور؟».");
      return;
    }

    setResetting(true);
    try {
      await verifyHumanBeforeAuth({
        action: "reset",
        honeypot: botTrap,
        formLoadedAt: formLoadedAtRef.current,
      });
      await resetPassword(email);
      setStatusMessage("تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني المسجّل.");
    } catch (err) {
      setErrorMessage(mapAuthError(err));
    } finally {
      setResetting(false);
    }
  };

  const isLogin = mode === "login";

  return (
    <div className="flex min-h-screen flex-col bg-surface font-body text-on-surface antialiased">
      {/* Minimal Auth Header */}
      <header className="sticky top-0 z-30 w-full border-b border-outline-variant bg-surface-container-lowest/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3.5 py-2.5 sm:gap-3 sm:px-6 sm:py-4 lg:px-8">
          <Link
            to="/"
            className="flex min-h-[40px] min-w-0 items-center gap-2 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-3"
          >
            <BrandLogo className="h-9 w-9 shrink-0 sm:h-10 sm:w-10" />
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-headline text-[14px] font-bold leading-tight text-on-surface sm:text-title-lg">
                نقابة المهندسين بالبحيرة
              </span>
              <span className="hidden truncate text-label-md text-secondary sm:block">
                لجنة التحول الرقمي • البوابة الموحدة
              </span>
            </div>
          </Link>

          <Link
            to="/"
            className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-lg px-2.5 py-2 text-label-md font-semibold text-primary transition-colors duration-state-change ease-state-change hover:bg-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:gap-1.5 sm:px-4 sm:text-label-lg"
          >
            <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
              arrow_forward
            </span>
            <span className="sm:hidden">الرئيسية</span>
            <span className="hidden sm:inline">العودة إلى الرئيسية</span>
          </Link>
        </div>
      </header>

      {/* Centered Auth Container */}
      <main className="flex flex-1 items-center justify-center px-3.5 py-6 sm:px-4 sm:py-12">
        <div
          className={`flex w-full flex-col gap-5 transition-[max-width] duration-surface-enter ease-surface-enter ${
            isLogin ? "max-w-md" : "max-w-2xl"
          }`}
        >
          {/* Auth Card */}
          <section className="flex flex-col gap-5 rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 shadow-sm sm:gap-6 sm:p-8">
            {/* Card Header */}
            <div className="flex flex-col gap-1 text-center">
              <h1 className="font-headline text-headline-md text-on-surface">
                بوابة دخول الأعضاء
              </h1>
              <p className="text-body-md text-on-surface-variant">
                {isLogin
                  ? "سجّل الدخول للوصول إلى الخدمات الإلكترونية، الكارنيه الرقمي، ومتابعة الطلبات."
                  : "أدخل بيانات القيد النقابي لإنشاء حسابك وتفعيل الكارنيه الرقمي الموثّق."}
              </p>
            </div>

            {/* Mode Switcher Tabs */}
            <div className="flex flex-col gap-5">
              <div
                role="tablist"
                aria-label="وضع الحساب"
                className="grid grid-cols-2 gap-1 rounded-md border border-outline-variant bg-surface-container p-1"
              >
                <button
                  type="button"
                  role="tab"
                  id="auth-tab-login"
                  aria-selected={isLogin}
                  aria-controls="auth-panel-login"
                  tabIndex={isLogin ? 0 : -1}
                  onClick={() => switchTab("login")}
                  onKeyDown={handleTabKeyDown}
                  className={`min-h-[42px] rounded px-3 py-2 text-label-lg transition-colors duration-state-change ${
                    isLogin
                      ? "bg-surface-container-lowest text-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  تسجيل الدخول
                </button>
                <button
                  type="button"
                  role="tab"
                  id="auth-tab-register"
                  aria-selected={!isLogin}
                  aria-controls="auth-panel-register"
                  tabIndex={!isLogin ? 0 : -1}
                  onClick={() => switchTab("register")}
                  onKeyDown={handleTabKeyDown}
                  className={`min-h-[42px] rounded px-3 py-2 text-label-lg transition-colors duration-state-change ${
                    !isLogin
                      ? "bg-surface-container-lowest text-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  إنشاء حساب جديد
                </button>
              </div>

              {/* Error Feedback */}
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded bg-error-container p-3.5 text-on-error-container"
                >
                  <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px]" aria-hidden="true">
                    error
                  </span>
                  <span className="text-label-md leading-relaxed">{errorMessage}</span>
                </div>
              )}

              {/* Success Feedback */}
              {statusMessage && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded bg-secondary-container p-3.5 text-on-secondary-container"
                >
                  <span className="material-symbols-outlined mt-0.5 shrink-0 text-[18px]" aria-hidden="true">
                    check_circle
                  </span>
                  <span className="text-label-md leading-relaxed">{statusMessage}</span>
                </div>
              )}

              {/* Panel 1: Sign In */}
              {isLogin && (
                <form
                  id="auth-panel-login"
                  role="tabpanel"
                  aria-labelledby="auth-tab-login"
                  onSubmit={handleLoginSubmit}
                  className="flex flex-col gap-4"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
                  >
                    <label htmlFor="login-website">Website</label>
                    <input
                      id="login-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={botTrap}
                      onChange={(e) => setBotTrap(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="login-email" className="text-label-lg text-on-surface">
                      البريد الإلكتروني
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      required
                      autoComplete="email"
                      dir="ltr"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="engineer@behira-eng.org"
                      className={`${INPUT_CLASS} text-right`}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="login-password" className="text-label-lg text-on-surface">
                        كلمة المرور
                      </label>
                      <button
                        type="button"
                        disabled={resetting}
                        onClick={handleForgotPassword}
                        className="inline-flex min-h-[36px] items-center rounded px-1 text-label-md text-primary hover:underline disabled:opacity-60"
                      >
                        {resetting ? "جارٍ الإرسال..." : "نسيت كلمة المرور؟"}
                      </button>
                    </div>
                    <div className="relative flex items-center">
                      <input
                        id="login-password"
                        type={showLoginPassword ? "text" : "password"}
                        required
                        autoComplete="current-password"
                        value={loginPassword}
                        onChange={(e) => setLoginPassword(e.target.value)}
                        placeholder="أدخل كلمة المرور"
                        className={`${INPUT_CLASS} pl-12`}
                      />
                      <button
                        type="button"
                        aria-label="إظهار أو إخفاء كلمة المرور"
                        onClick={() => setShowLoginPassword((v) => !v)}
                        className="absolute left-1 inline-flex h-10 w-10 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                          {showLoginPassword ? "visibility_off" : "visibility"}
                        </span>
                      </button>
                    </div>
                  </div>

                  <label className="inline-flex min-h-[40px] w-fit cursor-pointer items-center gap-2 py-1">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded-sm border border-outline-variant accent-primary focus:ring-2 focus:ring-primary/20"
                    />
                    <span className="text-body-md text-on-surface-variant">
                      تذكرني على هذا الجهاز
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded bg-primary px-6 py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {submitting && (
                      <span className="material-symbols-outlined animate-spin text-[18px]" aria-hidden="true">
                        progress_activity
                      </span>
                    )}
                    <span>{submitting ? "جارٍ التحقق..." : "تسجيل الدخول إلى البوابة"}</span>
                  </button>
                </form>
              )}

              {/* Panel 2: Register Engineer (Full Syndicate Fields) */}
              {!isLogin && (
                <form
                  id="auth-panel-register"
                  role="tabpanel"
                  aria-labelledby="auth-tab-register"
                  onSubmit={handleRegisterSubmit}
                  className="flex flex-col gap-5"
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -left-[9999px] h-0 w-0 overflow-hidden opacity-0"
                  >
                    <label htmlFor="reg-website">Website</label>
                    <input
                      id="reg-website"
                      name="website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={botTrap}
                      onChange={(e) => setBotTrap(e.target.value)}
                    />
                  </div>
                  {/* Group 1: Syndicate Membership Data */}
                  <div className="flex flex-col gap-4">
                    <p className="border-b border-outline-variant/70 pb-1.5 text-label-md text-primary">
                      بيانات العضوية النقابية
                    </p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5 sm:col-span-2">
                        <label htmlFor="reg-name" className="text-label-lg text-on-surface">
                          الاسم الكامل
                        </label>
                        <input
                          id="reg-name"
                          type="text"
                          required
                          autoComplete="name"
                          value={regForm.fullName}
                          onChange={updateRegField("fullName")}
                          
                          className={INPUT_CLASS}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="reg-syndicate-id" className="text-label-lg text-on-surface">
                          رقم القيد
                        </label>
                        <input
                          id="reg-syndicate-id"
                          type="text"
                          inputMode="numeric"
                          minLength={SYNDICATE_ID_LENGTH}
                          maxLength={SYNDICATE_ID_LENGTH}
                          pattern="\d{7}"
                          required
                          dir="ltr"
                          placeholder="7 أرقام"
                          value={regForm.syndicateId}
                          onChange={(e) =>
                            setRegForm((prev) => ({
                              ...prev,
                              syndicateId: toAsciiDigits(e.target.value)
                                .replace(/\D/g, "")
                                .slice(0, SYNDICATE_ID_LENGTH),
                            }))
                          }
                          className={`${INPUT_CLASS} tabular-nums text-right font-mono`}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="reg-grad-year" className="text-label-lg text-on-surface">
                          سنة التخرج
                        </label>
                        <input
                          id="reg-grad-year"
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          required
                          dir="ltr"
                          value={regForm.gradYear}
                          onChange={(e) =>
                            setRegForm((prev) => ({
                              ...prev,
                              gradYear: e.target.value.replace(/\D/g, "").slice(0, 4),
                            }))
                          }
                         
                          className={`${INPUT_CLASS} tabular-nums text-right font-mono`}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="reg-division" className="text-label-lg text-on-surface">
                          الشعبة الهندسية
                        </label>
                        <select
                          id="reg-division"
                          required
                          value={regForm.division}
                          onChange={updateRegField("division")}
                          className={INPUT_CLASS}
                        >
                          {ENGINEERING_DIVISIONS.map((div) => (
                            <option key={div} value={div}>
                              {div}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="reg-branch" className="text-label-lg text-on-surface">
                          المركز / الفرع بالبحيرة
                        </label>
                        <select
                          id="reg-branch"
                          required
                          value={regForm.branch}
                          onChange={updateRegField("branch")}
                          className={INPUT_CLASS}
                        >
                          {BEHEIRA_BRANCHES.map((branch) => (
                            <option key={branch} value={branch}>
                              {branch}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Group 2: Contact & Account Credentials */}
                  <div className="flex flex-col gap-4">
                    <p className="border-b border-outline-variant/70 pb-1.5 text-label-md text-primary">
                      بيانات التواصل والحساب
                    </p>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="reg-phone" className="text-label-lg text-on-surface">
                          رقم الهاتف
                        </label>
                        <input
                          id="reg-phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          maxLength={11}
                          required
                          dir="ltr"
                          value={regForm.phone}
                          onChange={(e) =>
                            setRegForm((prev) => ({
                              ...prev,
                              phone: e.target.value.replace(/\D/g, "").slice(0, 11),
                            }))
                          }
                         
                          className={`${INPUT_CLASS} tabular-nums text-right font-mono`}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label htmlFor="reg-email" className="text-label-lg text-on-surface">
                          البريد الإلكتروني
                        </label>
                        <input
                          id="reg-email"
                          type="email"
                          required
                          autoComplete="email"
                          dir="ltr"
                          value={regForm.email}
                          onChange={updateRegField("email")}
                          placeholder="engineer@behira-eng.org"
                          className={`${INPUT_CLASS} text-right`}
                        />
                      </div>

                      <div className="flex flex-col gap-1.5 sm:col-span-2">
                        <label htmlFor="reg-password" className="text-label-lg text-on-surface">
                          كلمة المرور
                        </label>
                        <div className="relative flex items-center">
                          <input
                            id="reg-password"
                            type={showRegPassword ? "text" : "password"}
                            required
                            minLength={8}
                            autoComplete="new-password"
                            value={regForm.password}
                            onChange={updateRegField("password")}
                            placeholder="8 أحرف على الأقل"
                            className={`${INPUT_CLASS} pl-12`}
                          />
                          <button
                            type="button"
                            aria-label="إظهار أو إخفاء كلمة المرور"
                            onClick={() => setShowRegPassword((v) => !v)}
                            className="absolute left-1 inline-flex h-10 w-10 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:text-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                              {showRegPassword ? "visibility_off" : "visibility"}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded bg-primary px-6 py-2.5 text-label-lg text-on-primary transition-colors duration-state-change ease-state-change hover:bg-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {submitting && (
                      <span className="material-symbols-outlined animate-spin text-[18px]" aria-hidden="true">
                        progress_activity
                      </span>
                    )}
                    <span>{submitting ? "جارٍ إنشاء الحساب..." : "إنشاء حساب العضو"}</span>
                  </button>
                </form>
              )}
            </div>
          </section>

          {/* Subtle Public Verification Link */}
          <div className="flex items-center justify-center">
            <Link
              to="/verify"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3 py-2 text-label-md text-on-surface-variant transition-colors hover:text-primary"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                qr_code_2
              </span>
              <span>التحقق العام من صحة شهادة أو كارنيه</span>
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}