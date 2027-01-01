/**
 * ملف الهوية البصرية والألوان المركزي للمنظومة (Single Source of Truth).
 * تعديل قيم الألوان هنا يغيّر تلقائياً:
 * Tailwind CSS، المتغيرات في index.css، اللوجو، بطاقة العضوية، رموز QR،
 * الرسوم البيانية، رؤوس تقارير Excel، والظلال في كامل المشروع.
 */
export const THEME_COLORS = {
  // Primary Brand Palette (الهوية الرئيسية)
  primary: "#0037B0",
  "on-primary": "#FFFFFF",
  "primary-container": "#1D4ED8",
  "on-primary-container": "#CAD3FF",
  "primary-tint": "#EFEFFF",
  "on-primary-tint": "#002682",
  "primary-soft": "#DCE3FF",

  // Secondary Accent (الأخضر الداعم)
  secondary: "#006C4A",
  "on-secondary": "#FFFFFF",
  "secondary-container": "#82F5C1",
  "on-secondary-container": "#003825",

  // Tertiary & Status
  tertiary: "#7F2500",
  "on-tertiary": "#FFFFFF",
  "tertiary-container": "#FFDBCF",
  "on-tertiary-container": "#5C1900",

  error: "#BA1A1A",
  "on-error": "#FFFFFF",
  "error-container": "#FFDAD6",
  "on-error-container": "#93000A",

  // Neutral Surfaces & Typography
  background: "#FAF8FF",
  "on-background": "#1A1B23",
  surface: "#FAF8FF",
  "surface-dim": "#D9D9E5",
  "surface-bright": "#FAF8FF",
  "surface-container-lowest": "#FFFFFF",
  "surface-container-low": "#F3F2FE",
  "surface-container": "#EDEDF9",
  "surface-container-high": "#E8E7F3",
  "surface-container-highest": "#E2E1ED",
  "on-surface": "#1A1B23",
  "surface-variant": "#E0E1F4",
  "on-surface-variant": "#434655",

  outline: "#747686",
  "outline-variant": "#C4C5D7",
  "border-subtle": "#DCDDF0",
  "ink-secondary": "#3B3E4D",
  "ink-muted": "#5A5D70",

  // Semantic Feedback
  "success-surface": "#F3FCF8",
  "success-tint": "#EAFBF3",
  "success-border": "#B4E8D0",
  "success-ink": "#005238",

  "warning-surface": "#FFF9F0",
  "warning-border": "#F2CFA0",
  "warning-ink": "#8A4B08",

  "danger-surface": "#FFF2F3",
  "danger-border": "#F5C2C7",
  "danger-ink": "#9F1239",

  // Inverse (Footer & Dark Badges)
  "inverse-surface": "#2E3039",
  "inverse-on-surface": "#F0F0FB",
  "inverse-primary": "#B7C4FF",
};

export function hexToRgbCsv(hex) {
  const clean = String(hex || "").replace(/^#/, "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return "0, 55, 176";
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `${r}, ${g}, ${b}`;
}

export function getThemeCssVars(colors = THEME_COLORS) {
  return {
    "--theme-primary": colors.primary,
    "--theme-primary-dark": colors["on-primary-tint"],
    "--theme-primary-container": colors["primary-container"],
    "--theme-primary-tint": colors["primary-tint"],
    "--theme-surface": colors.surface,
    "--theme-surface-low": colors["surface-container-low"],
    "--theme-primary-rgb": hexToRgbCsv(colors.primary),
    "--theme-primary-dark-rgb": hexToRgbCsv(colors["on-primary-tint"]),
  };
}

export function syncBrowserThemeColor(colors = THEME_COLORS) {
  if (typeof document === "undefined") return;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute("content", colors.primary);
  }
}
