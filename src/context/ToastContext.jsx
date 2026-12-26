import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    wrap: "border-[#B4E8D0] bg-[#F3FCF8] text-[#003825]",
    iconWrap: "bg-[#DFF7EC] text-[#006C4A]",
    Icon: CheckCircle2,
  },
  info: {
    wrap: "border-[#C4CEFF] bg-[#F5F7FF] text-[#002682]",
    iconWrap: "bg-[#E5EAFF] text-[#0037B0]",
    Icon: Info,
  },
  warning: {
    wrap: "border-[#F2CFA0] bg-[#FFF9F0] text-[#78350F]",
    iconWrap: "bg-[#FCE8C8] text-[#9A5309]",
    Icon: AlertTriangle,
  },
  error: {
    wrap: "border-[#F5C2C7] bg-[#FFF2F3] text-[#881337]",
    iconWrap: "bg-[#FFE1E4] text-[#BA1A1A]",
    Icon: XCircle,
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

  const showToast = useCallback(
    (message, type = "info", duration = 3400) => {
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
    },
    []
  );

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
            const IconComponent = style.Icon;
            return (
              <div
                key={item.id}
                role={item.type === "error" ? "alert" : "status"}
                className={`toast-enter pointer-events-auto flex items-start gap-3 rounded-xl border px-3.5 py-3 font-['IBM_Plex_Sans_Arabic',sans-serif] shadow-[0_12px_28px_-10px_rgba(0,38,130,0.2)] ${style.wrap}`}
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${style.iconWrap}`}
                >
                  <IconComponent className="h-4 w-4" strokeWidth={2.1} aria-hidden="true" />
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
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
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
