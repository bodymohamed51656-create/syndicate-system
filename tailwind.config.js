import { THEME_COLORS, getThemeCssVars } from "./src/config/theme.js";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: THEME_COLORS,
      fontFamily: {
        sans: ['"IBM Plex Sans Arabic"', "sans-serif"],
        body: ['"IBM Plex Sans Arabic"', "sans-serif"],
        label: ['"IBM Plex Sans Arabic"', "sans-serif"],
        display: ['"Cairo"', "sans-serif"],
        headline: ['"Cairo"', "sans-serif"],
        title: ['"Cairo"', "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      fontSize: {
        "display-lg": ["2.75rem", { lineHeight: "3.5rem", fontWeight: "800" }],
        "display-lg-mobile": ["1.875rem", { lineHeight: "2.5rem", fontWeight: "800" }],
        "headline-lg": ["2rem", { lineHeight: "2.75rem", fontWeight: "700" }],
        "headline-md": ["1.5rem", { lineHeight: "2.125rem", fontWeight: "700" }],
        "headline-sm": ["1.25rem", { lineHeight: "1.75rem", fontWeight: "700" }],
        "title-lg": ["1.125rem", { lineHeight: "1.625rem", fontWeight: "700" }],
        "title-md": ["1rem", { lineHeight: "1.5rem", fontWeight: "600" }],
        "body-lg": ["1rem", { lineHeight: "1.625rem", fontWeight: "400" }],
        "body-md": ["0.875rem", { lineHeight: "1.375rem", fontWeight: "400" }],
        "label-lg": ["0.875rem", { lineHeight: "1.25rem", fontWeight: "600" }],
        "label-md": ["0.75rem", { lineHeight: "1rem", fontWeight: "600" }],
        "label-sm": ["0.75rem", { lineHeight: "0.875rem", fontWeight: "600" }],
        "mono-md": ["0.8125rem", { lineHeight: "1.125rem", fontWeight: "500" }],
      },
      spacing: {
        "gutter-xs": "4px",
        "gutter-sm": "8px",
        "gutter-md": "16px",
        "gutter-lg": "24px",
        "gutter-xl": "32px",
        section: "64px",
        "section-lg": "72px",
        "page-margin": "32px",
      },
      borderRadius: {
        sm: "6px",
        DEFAULT: "8px",
        md: "12px",
        lg: "16px",
        xl: "24px",
        full: "9999px",
      },
      transitionDuration: {
        "state-change": "120ms",
        "surface-enter": "240ms",
        "surface-exit": "150ms",
      },
      transitionTimingFunction: {
        "state-change": "ease-out",
        "surface-enter": "cubic-bezier(0.2, 0, 0, 1)",
        "surface-exit": "cubic-bezier(0.3, 0, 1, 1)",
      },
    },
  },
  plugins: [
    ({ addBase }) => {
      addBase({ ":root": getThemeCssVars() });
    },
  ],
};