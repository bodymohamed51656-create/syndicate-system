import { useEffect } from "react";
import { createPortal } from "react-dom";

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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const widthClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  const dialogContent = (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-on-surface/45 p-gutter-md backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title || "نافذة حوار"}
      onClick={onClose}
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-xl border border-outline-variant bg-surface-container-lowest shadow-xl ${widthClass}`}
        onClick={(e) => e.stopPropagation()}
      >
        {(title || onClose) && (
          <div className="flex items-start justify-between gap-gutter-md border-b border-outline-variant bg-surface-container-low/60 px-gutter-lg py-gutter-md">
            <div className="flex min-w-0 flex-col gap-gutter-xs">
              {title && (
                <h2 className="truncate font-headline text-title-lg text-on-surface">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="truncate font-label text-label-md text-on-surface-variant">
                  {subtitle}
                </p>
              )}
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق النافذة"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-outline-variant bg-surface-container-lowest text-on-surface-variant transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            )}
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-gutter-lg">{children}</div>

        {footer && (
          <div className="flex flex-wrap items-center justify-end gap-gutter-sm border-t border-outline-variant bg-surface-container-low/40 px-gutter-lg py-gutter-md">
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
