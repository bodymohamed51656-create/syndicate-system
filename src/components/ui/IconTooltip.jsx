const ALIGN_CLASSES = {
  center: "left-1/2 -translate-x-1/2",
  left: "left-0",
  right: "right-0",
};

const ARROW_CLASSES = {
  center: "left-1/2 -translate-x-1/2",
  left: "left-3.5",
  right: "right-3.5",
};

export default function IconTooltip({
  label,
  shortcut = "",
  align = "center",
  disabled = false,
  children,
}) {
  if (!label || disabled) {
    return children;
  }

  const posCls = ALIGN_CLASSES[align] || ALIGN_CLASSES.center;
  const arrowCls = ARROW_CLASSES[align] || ARROW_CLASSES.center;

  return (
    <span className="group/tip relative inline-flex">
      {children}
      <span
        role="tooltip"
        className={`no-print pointer-events-none absolute top-full z-50 mt-2 hidden whitespace-nowrap rounded-lg bg-[#1A1B23] px-2.5 py-1.5 font-['IBM_Plex_Sans_Arabic',sans-serif] text-[12px] font-medium text-white opacity-0 shadow-[0_8px_20px_-6px_rgba(26,27,35,0.45)] transition-all duration-150 -translate-y-1 group-hover/tip:translate-y-0 group-hover/tip:opacity-100 group-focus-within/tip:translate-y-0 group-focus-within/tip:opacity-100 sm:inline-flex sm:items-center sm:gap-1.5 ${posCls}`}
      >
        <span
          aria-hidden="true"
          className={`absolute -top-1 h-2 w-2 rotate-45 bg-[#1A1B23] ${arrowCls}`}
        />
        <span>{label}</span>
        {shortcut && (
          <kbd
            dir="ltr"
            className="rounded bg-white/15 px-1.5 py-0.5 font-['JetBrains_Mono',monospace] text-[10px] font-semibold text-[#DCE3FF]"
          >
            {shortcut}
          </kbd>
        )}
      </span>
    </span>
  );
}
