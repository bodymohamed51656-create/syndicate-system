const VALID_SCALES = new Set(["normal", "large", "xlarge"]);

export const A11Y_STORAGE_KEY = "ss360_a11y_prefs";

export const DEFAULT_A11Y_PREFS = {
  fontScale: "normal",
  highContrast: false,
  reducedMotion: false,
};

export function normalizeA11yPrefs(raw) {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_A11Y_PREFS };
  return {
    fontScale: VALID_SCALES.has(raw.fontScale) ? raw.fontScale : "normal",
    highContrast: Boolean(raw.highContrast),
    reducedMotion: Boolean(raw.reducedMotion),
  };
}
