import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { lockBackgroundScroll } from "../../utils/scrollLock";

const SIZE_CLASSES = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
};

export default function ModalDialog({
  open = false,
  onClose,
  title = "",
  subtitle = "",
  size = "md",
  footer = null,
  children,
}) {
  const scrollBodyRef = useRef(null);

  useEffect(() => {
    if (!open || !onClose) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || typeof document === "undefined") return undefined;
    return lockBackgroundScroll(scrollBodyRef.current);
  }, [open]);

  if (!open) return null;

  const widthClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  const dialogContent = (
    <div
      className="no-print fixed inset-0 z-50 flex items-end justify-center bg-on-surface/45 p-0 backdrop-blur-sm sm:items-center sm:p-gutter-md"
      role="dialog"
      aria-modal="true"
      aria-label={title || "نافذة حوار"}
      onClick={onClose}
    >
      <div
        className={`sheet-enter flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-2xl border border-b-0 border-outline-variant bg-surface-container-lowest shadow-2xl sm:max-h-[90vh] sm:rounded-2xl sm:border-b sm:shadow-xl ${widthClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle Mobile Bottom-Sheet Drag Handle */}
        <div className="flex justify-center pt-2.5 sm:hidden" aria-hidden="true">
          <span className="h-1 w-10 rounded-full bg-outline-variant" />
        </div>

        {(title || onClose) && (
          <div className="flex items-start justify-between gap-3 border-b border-outline-variant bg-surface-container-low/60 px-4 py-3.5 sm:px-gutter-lg sm:py-gutter-md">
            <div className="flex min-w-0 flex-col gap-0.5">
              {title && (
                <h2 className="line-clamp-2 font-headline text-[16px] font-bold leading-snug text-on-surface sm:text-title-lg">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="line-clamp-2 font-label text-xs text-on-surface-variant sm:text-label-md">
                  {subtitle}
                </p>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق النافذة"
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface-variant transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary sm:h-9 sm:w-9"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            )}
          </div>
        )}

        <div
          ref={scrollBodyRef}
          className={`flex-1 overflow-y-auto overscroll-contain p-4 sm:p-gutter-lg ${footer ? "" : "pb-safe"}`}
        >
          {children}
        </div>

        {footer && (
          <div className="pb-safe flex flex-wrap items-center justify-end gap-gutter-sm border-t border-outline-variant bg-surface-container-low/40 px-4 py-3 sm:px-gutter-lg sm:py-gutter-md">
            {footer}
          </div>
        )}
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(dialogContent, document.body)
    : dialogContent;
}
