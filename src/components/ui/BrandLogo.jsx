import { useId } from "react";
import { THEME_COLORS } from "../../config/theme";

export default function BrandLogo({ className = "h-10 w-10", title = "شعار البوابة الرقمية لنقابة المهندسين بالبحيرة" }) {
  const gradId = useId();
  return (
    <svg
      viewBox="0 0 192 192"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      role="img"
      aria-label={title}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="192" y2="192" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={THEME_COLORS.primary} />
          <stop offset="100%" stopColor={THEME_COLORS["on-primary-tint"]} />
        </linearGradient>
      </defs>
      <rect width="192" height="192" rx="42" fill={`url(#${gradId})`} />
      <path
        d="M44 150V92C44 63.3 67.3 40 96 40C124.7 40 148 63.3 148 92V150"
        stroke={THEME_COLORS["on-primary"]}
        strokeWidth="11"
        strokeLinecap="round"
      />
      <path
        d="M66 150V94C66 77.4 79.4 64 96 64C112.6 64 126 77.4 126 94V150"
        stroke={THEME_COLORS["on-primary-container"]}
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path d="M96 150V98" stroke={THEME_COLORS["secondary-container"]} strokeWidth="10" strokeLinecap="round" />
      <circle cx="96" cy="94" r="11" fill={THEME_COLORS["secondary-container"]} />
      <circle cx="44" cy="150" r="6" fill={THEME_COLORS["secondary-container"]} />
      <circle cx="148" cy="150" r="6" fill={THEME_COLORS["secondary-container"]} />
    </svg>
  );
}
