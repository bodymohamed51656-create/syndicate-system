import { useEffect, useRef } from "react";

const VARIANT_STYLES = {
  error: {
    container: "border-error/40 bg-error-container text-on-error-container",
    icon: "error",
  },
  success: {
    container: "border-secondary/30 bg-secondary-container/75 text-on-secondary-container",
    icon: "check_circle",
  },
  warning: {
    container: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
    icon: "warning",
  },
  info: {
    container: "border-primary/25 bg-primary-tint text-on-primary-tint",
    icon: "info",
  },
};

export default function FeedbackBanner({
  type = "info",
  message = "",
  onDismiss,
  autoDismissMs = 3000,
  className = "",
}) {
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  useEffect(() => {
    if (!message || !onDismissRef.current || !autoDismissMs || autoDismissMs <= 0) {
      return undefined;
    }
    const timer = window.setTimeout(() => {
      onDismissRef.current?.();
    }, autoDismissMs);
    return () => window.clearTimeout(timer);
  }, [message, type, autoDismissMs]);

  if (!message) return null;
  const variant = VARIANT_STYLES[type] || VARIANT_STYLES.info;

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`toast-enter flex items-start gap-gutter-sm rounded-md border px-gutter-md py-gutter-sm font-label text-label-md leading-relaxed shadow-sm ${variant.container} ${className}`}
    >
      <span
        className="material-symbols-outlined mt-0.5 shrink-0 text-title-md"
        aria-hidden="true"
      >
        {variant.icon}
      </span>
      <span className="flex-1">{message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="إغلاق التنبيه"
          className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-sm transition-colors duration-state-change hover:bg-on-surface/10"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            close
          </span>
        </button>
      )}
    </div>
  );
}
