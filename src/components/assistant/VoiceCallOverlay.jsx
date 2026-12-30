import { useEffect } from "react";
import { createPortal } from "react-dom";
import { lockBackgroundScroll } from "../../utils/scrollLock";

const PHASE_COPY = {
  listening: {
    badge: "أستمع إليك الآن",
    hint: "تحدّث بسؤالك بوضوح، وسأرد عليك صوتياً فور انتهائك",
  },
  thinking: {
    badge: "جارٍ إعداد الإجابة...",
    hint: "أبحث في دليل نقابة المهندسين بالبحيرة والمعرفة الهندسية",
  },
  speaking: {
    badge: "نقيبي الذكي يتحدث الآن",
    hint: "اضغط على الميكروفون في أي لحظة لمقاطعتي وطرح سؤال جديد",
  },
  idle: {
    badge: "جاهز للاستماع",
    hint: "اضغط على زر الميكروفون وتحدّث بسؤالك",
  },
};

const EQ_DELAYS = ["0ms", "160ms", "320ms", "120ms", "260ms"];
const EQ_HEIGHTS = ["h-5", "h-9", "h-12", "h-8", "h-5"];

export default function VoiceCallOverlay({
  open,
  phase,
  muted,
  scopeLabel,
  error,
  onPrimaryMicAction,
  onToggleMute,
  onClose,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const unlock = lockBackgroundScroll();
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      unlock();
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;

  const copy = PHASE_COPY[phase] || PHASE_COPY.idle;
  const isListening = phase === "listening";
  const isThinking = phase === "thinking";
  const isSpeaking = phase === "speaking";

  return createPortal(
    <div
      dir="rtl"
      role="dialog"
      aria-modal="true"
      aria-label="المحادثة الصوتية مع نقيبي الذكي"
      className="fixed inset-0 z-50 flex items-center justify-center bg-on-surface/60 p-4 backdrop-blur-sm"
    >
      <div className="sheet-enter relative flex w-full max-w-md flex-col items-center gap-6 overflow-hidden rounded-3xl border border-outline-variant bg-surface-container-lowest p-6 text-center font-body text-on-surface shadow-2xl sm:p-8">
        {/* Top Bar */}
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-tint text-on-primary-tint">
              <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
                record_voice_over
              </span>
            </span>
            <div className="text-right">
              <p className="font-headline text-title-md text-on-surface">
                المحادثة الصوتية — نقيبي الذكي
              </p>
              <p className="font-label text-label-sm text-on-surface-variant">{scopeLabel}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إنهاء المحادثة الصوتية"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-on-surface-variant transition-colors hover:bg-surface-container-low hover:text-on-surface"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>

        {/* Central Interactive Voice Orb */}
        <div className="relative my-4 flex h-48 w-48 items-center justify-center">
          {(isListening || isSpeaking) && (
            <>
              <span
                aria-hidden="true"
                className={`absolute inset-0 rounded-full opacity-20 ${
                  isSpeaking ? "animate-ping bg-secondary" : "animate-ping bg-primary"
                }`}
              />
              <span
                aria-hidden="true"
                className={`absolute inset-4 rounded-full opacity-25 ${
                  isSpeaking ? "bg-secondary" : "bg-primary"
                }`}
              />
            </>
          )}

          <button
            type="button"
            disabled={isThinking}
            onClick={onPrimaryMicAction}
            aria-label={
              isListening
                ? "إيقاف الاستماع وإرسال السؤال"
                : isSpeaking
                ? "مقاطعة الرد والتحدث الآن"
                : "ابدأ التحدث"
            }
            className={`relative z-10 flex h-32 w-32 flex-col items-center justify-center rounded-full shadow-lg transition-transform duration-200 hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/30 disabled:cursor-wait disabled:opacity-90 ${
              isSpeaking
                ? "bg-secondary text-on-secondary"
                : isListening
                ? "bg-primary text-on-primary"
                : isThinking
                ? "bg-primary-tint text-primary"
                : "bg-primary text-on-primary"
            }`}
          >
            {isSpeaking ? (
              <div className="flex h-12 items-center gap-1.5" aria-hidden="true">
                {EQ_DELAYS.map((delay, idx) => (
                  <span
                    key={delay}
                    style={{ animationDelay: delay }}
                    className={`voice-eq-bar w-1.5 rounded-full bg-on-secondary ${EQ_HEIGHTS[idx]}`}
                  />
                ))}
              </div>
            ) : isThinking ? (
              <span
                className="material-symbols-outlined animate-spin text-[44px]"
                aria-hidden="true"
              >
                progress_activity
              </span>
            ) : (
              <span className="material-symbols-outlined text-[46px]" aria-hidden="true">
                {isListening ? "graphic_eq" : "mic"}
              </span>
            )}
          </button>
        </div>

        {/* Status Copy */}
        <div className="flex flex-col items-center gap-1">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 font-label text-label-md font-bold ${
              isSpeaking
                ? "bg-secondary-container text-on-secondary-container"
                : isListening
                ? "bg-primary-tint text-on-primary-tint"
                : "bg-surface-container text-on-surface-variant"
            }`}
          >
            {copy.badge}
          </span>
          <p className="mt-1 max-w-xs font-body text-label-md leading-relaxed text-on-surface-variant">
            {copy.hint}
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="w-full rounded-xl border border-error/35 bg-error-container px-4 py-2.5 text-center font-label text-label-md text-on-error-container"
          >
            {error}
          </p>
        )}

        {/* Bottom Call Controls */}
        <div className="flex w-full items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? "تفعيل صوت الرد" : "كتم صوت الرد"}
            className={`inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl border px-4 font-label text-label-md transition-colors ${
              muted
                ? "border-tertiary/40 bg-tertiary-container text-on-tertiary-container"
                : "border-outline-variant bg-surface text-on-surface hover:border-primary hover:text-primary"
            }`}
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {muted ? "volume_off" : "volume_up"}
            </span>
            <span>{muted ? "الصوت مكتوم" : "الصوت مفعّل"}</span>
          </button>

          <button
            type="button"
            disabled={isThinking}
            onClick={onPrimaryMicAction}
            className="inline-flex h-12 flex-1 items-center justify-center gap-1.5 rounded-2xl bg-primary px-4 font-label text-label-md font-bold text-on-primary transition-colors hover:bg-primary-container disabled:opacity-50"
          >
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
              {isListening ? "send" : "mic"}
            </span>
            <span>
              {isListening ? "إرسال الآن" : isSpeaking ? "تحدّث الآن" : "تحدّث"}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="إنهاء المحادثة"
            className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-error text-on-error transition-opacity hover:opacity-90"
          >
            <span className="material-symbols-outlined text-[22px]" aria-hidden="true">
              call_end
            </span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
