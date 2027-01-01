import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    wrap: "border-success-border bg-success-surface text-on-secondary-container",
    iconWrap: "bg-success-tint text-secondary",
    icon: "check_circle",
  },
  info: {
    wrap: "border-primary/25 bg-primary-tint/70 text-on-primary-tint",
    iconWrap: "bg-primary-tint text-primary",
    icon: "info",
  },
  warning: {
    wrap: "border-warning-border bg-warning-surface text-warning-ink",
    iconWrap: "bg-tertiary-container text-tertiary",
    icon: "warning",
  },
  error: {
    wrap: "border-danger-border bg-danger-surface text-danger-ink",
    iconWrap: "bg-error-container text-error",
    icon: "cancel",
  },
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const counterRef = useRef(0);

  const dismiss = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((message, type = "info", duration = 3000) => {
    const text = String(message || "").trim();
    if (!text) return null;

    counterRef.current += 1;
    const id = `toast-${counterRef.current}`;

    setToasts((prev) => [...prev.slice(-3), { id, message: text, type }]);

    if (duration > 0) {
      const timer = window.setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, duration);
      timersRef.current.set(id, timer);
    }

    return id;
  }, []);

  useEffect(() => {
    const map = timersRef.current;
    return () => {
      map.forEach((timer) => window.clearTimeout(timer));
      map.clear();
    };
  }, []);

  const api = useMemo(
    () => ({
      showToast,
      dismiss,
      success: (msg, duration) => showToast(msg, "success", duration),
      info: (msg, duration) => showToast(msg, "info", duration),
      warning: (msg, duration) => showToast(msg, "warning", duration),
      error: (msg, duration) => showToast(msg, "error", duration),
    }),
    [showToast, dismiss]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}

      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          className="no-print pointer-events-none fixed bottom-[calc(1rem+env(safe-area-inset-bottom,0px))] left-3 right-3 z-50 flex flex-col gap-2.5 sm:left-4 sm:right-auto sm:w-[370px] lg:bottom-5"
        >
          {toasts.map((item) => {
            const style = TOAST_STYLES[item.type] || TOAST_STYLES.info;
            return (
              <div
                key={item.id}
                role={item.type === "error" ? "alert" : "status"}
                className={`toast-enter pointer-events-auto flex items-start gap-3 rounded-xl border px-3.5 py-3 font-body shadow-[0_12px_28px_-10px_rgba(var(--theme-primary-dark-rgb),0.2)] ${style.wrap}`}
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${style.iconWrap}`}
                >
                  <span className="material-symbols-outlined text-[18px]" aria-hidden="true">
                    {style.icon}
                  </span>
                </span>
                <p className="min-w-0 flex-1 pt-0.5 text-[13.5px] font-semibold leading-relaxed">
                  {item.message}
                </p>
                <button
                  type="button"
                  onClick={() => dismiss(item.id)}
                  aria-label="إغلاق التنبيه"
                  className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md opacity-70 transition-opacity hover:bg-black/5 hover:opacity-100"
                >
                  <span className="material-symbols-outlined text-[16px]" aria-hidden="true">
                    close
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}
    </ToastContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: () => null,
      dismiss: () => {},
      success: () => null,
      info: () => null,
      warning: () => null,
      error: () => null,
    };
  }
  return ctx;
}
