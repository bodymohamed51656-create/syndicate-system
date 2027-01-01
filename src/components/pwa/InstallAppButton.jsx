import { useState } from "react";
import { usePwa } from "../../context/PwaContext";
import IconTooltip from "../ui/IconTooltip";
import ModalDialog from "../ui/ModalDialog";

export default function InstallAppButton({ variant = "sidebar", className = "" }) {
  const { isInstalled, isIos, installing, promptInstall } = usePwa();
  const [guideOpen, setGuideOpen] = useState(false);

  if (isInstalled) {
    if (variant === "landing-card") {
      return (
        <span className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-secondary-container px-4 py-2 text-xs font-bold text-on-secondary-container">
          <span className="material-symbols-outlined text-base" aria-hidden="true">
            check_circle
          </span>
          <span>التطبيق مثبّت على جهازك</span>
        </span>
      );
    }
    return null;
  }

  const handleClick = async () => {
    const res = await promptInstall();
    if (res.outcome === "manual") {
      setGuideOpen(true);
    }
  };

  let buttonClass;
  let label;
  const isIconOnly = variant === "navbar-icon";

  if (variant === "landing-card") {
    label = installing ? "جارٍ التثبيت..." : "تثبيت التطبيق الآن";
    buttonClass =
      "inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-white px-5 py-2.5 text-sm font-bold text-primary shadow-sm transition-colors hover:bg-primary-tint disabled:opacity-70";
  } else if (variant === "landing-header") {
    label = "تثبيت التطبيق";
    buttonClass =
      "hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-outline-variant bg-surface-container-low px-3.5 py-2 text-xs font-semibold text-on-primary-tint transition-colors hover:border-primary hover:bg-primary-tint";
  } else if (isIconOnly) {
    label = installing ? "جارٍ التثبيت..." : "تثبيت التطبيق على جهازك";
    buttonClass =
      "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-low hover:text-primary disabled:opacity-60";
  } else {
    label = installing ? "جارٍ التثبيت..." : "تثبيت التطبيق على جهازك";
    buttonClass =
      "inline-flex min-h-[40px] w-full items-center justify-center gap-gutter-xs rounded border border-primary/25 bg-primary-tint/60 px-gutter-md py-2 font-label text-label-md text-on-primary-tint transition-colors duration-state-change hover:border-primary hover:bg-primary-tint disabled:opacity-60";
  }

  const buttonNode = (
    <button
      type="button"
      onClick={handleClick}
      disabled={installing}
      aria-label={isIconOnly ? label : undefined}
      className={`${buttonClass} ${className}`.trim()}
    >
      <span
        className={`material-symbols-outlined ${isIconOnly ? "text-[20px]" : "text-[18px]"}`}
        aria-hidden="true"
      >
        install_mobile
      </span>
      {!isIconOnly && <span>{label}</span>}
    </button>
  );

  return (
    <>
      {isIconOnly ? (
        <IconTooltip
          label={installing ? "جارٍ التثبيت..." : "تثبيت التطبيق"}
          align="center"
        >
          {buttonNode}
        </IconTooltip>
      ) : (
        buttonNode
      )}

      <ModalDialog
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title="تثبيت تطبيق «البوابة الرقمية لنقابة المهندسين بالبحيرة»"
        subtitle="وصول فوري من الشاشة الرئيسية ودعم التصفح عند انقطاع الإنترنت"
        size="md"
        footer={
          <button
            type="button"
            onClick={() => setGuideOpen(false)}
            className="rounded-lg bg-primary px-5 py-2 font-label text-label-lg text-on-primary transition-colors hover:bg-primary-container"
          >
            فهمت
          </button>
        }
      >
        <div className="flex flex-col gap-gutter-md font-body text-body-md text-on-surface">
          {isIos ? (
            <div className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
              <p className="mb-2 font-title text-title-md text-on-surface">
                على أجهزة iPhone و iPad (متصفح Safari):
              </p>
              <ol className="list-decimal space-y-2 pr-5 text-on-surface-variant">
                <li>
                  اضغط على زر <strong>المشاركة (Share)</strong> في شريط Safari السفلي.
                </li>
                <li>
                  مرّر للأسفل واختر <strong>«إضافة إلى الشاشة الرئيسية» (Add to Home Screen)</strong>.
                </li>
                <li>
                  اضغط <strong>«إضافة» (Add)</strong> ليظهر التطبيق بأيقونته الرسمية على شاشتك.
                </li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
                <p className="mb-2 font-title text-title-md text-on-surface">
                  على الكمبيوتر (Chrome أو Edge):
                </p>
                <ol className="list-decimal space-y-1.5 pr-5 text-on-surface-variant">
                  <li>
                    اضغط على أيقونة <strong>التثبيت</strong> الموجودة في طرف شريط العنوان بالأعلى.
                  </li>
                  <li>
                    أو افتح قائمة المتصفح (⋮) ثم اختر <strong>«تثبيت البوابة الرقمية»</strong>.
                  </li>
                </ol>
              </div>
              <div className="rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md">
                <p className="mb-2 font-title text-title-md text-on-surface">
                  على هواتف Android (متصفح Chrome):
                </p>
                <ol className="list-decimal space-y-1.5 pr-5 text-on-surface-variant">
                  <li>افتح قائمة المتصفح (⋮) أعلى الشاشة.</li>
                  <li>
                    اختر <strong>«تثبيت التطبيق»</strong> أو <strong>«الإضافة إلى الشاشة الرئيسية»</strong>.
                  </li>
                </ol>
              </div>
            </div>
          )}

          <p className="rounded-lg bg-primary-tint/50 px-gutter-md py-gutter-sm font-label text-label-md text-on-primary-tint">
            يعمل التطبيق كـ PWA خفيف وآمن مع إمكانية استعراض الصفحات والبيانات المحفوظة حتى عند ضعف أو انقطاع الإنترنت.
          </p>
        </div>
      </ModalDialog>
    </>
  );
}
