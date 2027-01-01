import { THEME_COLORS } from "../../config/theme";

export default function EmptyStateVisual({
  icon = "inbox",
  title = "لا توجد بيانات للعرض حالياً",
  description = "",
  action = null,
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3.5 rounded-2xl border border-border-subtle bg-surface-container-lowest px-6 py-12 text-center shadow-[0_2px_10px_-6px_rgba(var(--theme-primary-dark-rgb),0.05)]">
      {/* Architectural Concentric Motif + Material Symbols Icon */}
      <div className="relative flex h-20 w-20 items-center justify-center">
        <svg
          viewBox="0 0 96 96"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full"
        >
          <circle
            cx="48"
            cy="48"
            r="44"
            stroke={THEME_COLORS["border-subtle"]}
            strokeWidth="1.25"
            strokeDasharray="4 4"
          />
          <circle cx="48" cy="48" r="32" fill={THEME_COLORS["surface-container-low"]} />
          <circle cx="48" cy="12" r="2.5" fill={THEME_COLORS["secondary-container"]} />
          <circle cx="84" cy="48" r="2.5" fill={THEME_COLORS.primary} fillOpacity="0.35" />
          <circle cx="12" cy="48" r="2.5" fill={THEME_COLORS.primary} fillOpacity="0.35" />
        </svg>
        <span className="relative flex h-12 w-12 items-center justify-center rounded-xl bg-surface-container-lowest text-primary shadow-[0_4px_12px_-4px_rgba(var(--theme-primary-rgb),0.16)]">
          <span className="material-symbols-outlined text-[26px]" aria-hidden="true">
            {icon}
          </span>
        </span>
      </div>

      <div className="flex max-w-md flex-col gap-1">
        <h3 className="font-headline text-[17px] font-bold text-on-surface">{title}</h3>
        {description && (
          <p className="font-body text-sm leading-relaxed text-ink-secondary">{description}</p>
        )}
      </div>

      {action && <div className="mt-1">{action}</div>}
    </div>
  );
}
