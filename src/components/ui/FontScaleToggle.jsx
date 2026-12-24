import { useEffect, useState } from "react";

const STORAGE_KEY = "ss360_font_scale";

const SCALES = [
  { key: "md", badge: "A", label: "عادي" },
  { key: "lg", badge: "A+", label: "كبير" },
  { key: "xl", badge: "A++", label: "كبير جداً" },
];

const VALID_KEYS = new Set(SCALES.map((s) => s.key));

function readSavedScale() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return VALID_KEYS.has(saved) ? saved : "md";
  } catch {
    return "md";
  }
}

export default function FontScaleToggle({ className = "" }) {
  const [scale, setScale] = useState(() => readSavedScale());

  useEffect(() => {
    try {
      document.documentElement.dataset.fontScale = scale;
      window.localStorage.setItem(STORAGE_KEY, scale);
    } catch {
      // ignore storage errors in private/restricted browsers
    }
  }, [scale]);

  const currentIdx = Math.max(
    0,
    SCALES.findIndex((s) => s.key === scale)
  );
  const current = SCALES[currentIdx];
  const next = SCALES[(currentIdx + 1) % SCALES.length];

  const handleCycle = () => {
    setScale(next.key);
  };

  const tooltip = `حجم الخط: ${current.label} — اضغط للتبديل إلى ${next.label}`;

  return (
    <button
      type="button"
      onClick={handleCycle}
      aria-label={tooltip}
      title={tooltip}
      className={`inline-flex h-10 shrink-0 items-center justify-center rounded border border-outline-variant bg-surface-container-lowest px-2.5 font-label text-label-md font-bold text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint ${className}`}
    >
      <span dir="ltr">{current.badge}</span>
    </button>
  );
}
