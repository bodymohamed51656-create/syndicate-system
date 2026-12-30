import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  A11Y_STORAGE_KEY,
  DEFAULT_A11Y_PREFS,
  normalizeA11yPrefs,
} from "../utils/accessibility";

function loadStoredPrefs() {
  if (typeof window === "undefined") return { ...DEFAULT_A11Y_PREFS };
  try {
    const raw = window.localStorage.getItem(A11Y_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_A11Y_PREFS };
    return normalizeA11yPrefs(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_A11Y_PREFS };
  }
}

function applyPrefsToDocument(prefs) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;

  if (prefs.fontScale === "normal") {
    root.removeAttribute("data-font-scale");
  } else {
    root.setAttribute("data-font-scale", prefs.fontScale);
  }

  if (prefs.highContrast) {
    root.setAttribute("data-high-contrast", "true");
  } else {
    root.removeAttribute("data-high-contrast");
  }

  if (prefs.reducedMotion) {
    root.setAttribute("data-reduced-motion", "true");
  } else {
    root.removeAttribute("data-reduced-motion");
  }
}

const AccessibilityContext = createContext({
  prefs: DEFAULT_A11Y_PREFS,
  setFontScale: () => {},
  setHighContrast: () => {},
  setReducedMotion: () => {},
  resetPrefs: () => {},
  isCustomized: false,
});

export function AccessibilityProvider({ children }) {
  const [prefs, setPrefs] = useState(loadStoredPrefs);

  useEffect(() => {
    applyPrefsToDocument(prefs);
    try {
      window.localStorage.setItem(A11Y_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore private-mode storage errors
    }
  }, [prefs]);

  const value = useMemo(() => {
    const isCustomized =
      prefs.fontScale !== DEFAULT_A11Y_PREFS.fontScale ||
      prefs.highContrast !== DEFAULT_A11Y_PREFS.highContrast ||
      prefs.reducedMotion !== DEFAULT_A11Y_PREFS.reducedMotion;

    return {
      prefs,
      isCustomized,
      setFontScale: (fontScale) =>
        setPrefs((prev) => normalizeA11yPrefs({ ...prev, fontScale })),
      setHighContrast: (highContrast) =>
        setPrefs((prev) => ({ ...prev, highContrast: Boolean(highContrast) })),
      setReducedMotion: (reducedMotion) =>
        setPrefs((prev) => ({ ...prev, reducedMotion: Boolean(reducedMotion) })),
      resetPrefs: () => setPrefs({ ...DEFAULT_A11Y_PREFS }),
    };
  }, [prefs]);

  return (
    <AccessibilityContext.Provider value={value}>{children}</AccessibilityContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAccessibility() {
  return useContext(AccessibilityContext);
}
