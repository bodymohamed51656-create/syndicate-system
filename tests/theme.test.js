import { describe, expect, it } from "vitest";
import { THEME_COLORS, getThemeCssVars, hexToRgbCsv } from "../src/config/theme.js";

describe("centralized theme tokens (src/config/theme.js)", () => {
  it("converts 6-digit and 3-digit hex colors to RGB CSV cleanly", () => {
    expect(hexToRgbCsv("#0037B0")).toBe("0, 55, 176");
    expect(hexToRgbCsv("#002682")).toBe("0, 38, 130");
    expect(hexToRgbCsv("#0f8")).toBe("0, 255, 136");
  });

  it("derives all required CSS custom properties from THEME_COLORS", () => {
    const vars = getThemeCssVars(THEME_COLORS);
    expect(vars["--theme-primary"]).toBe(THEME_COLORS.primary);
    expect(vars["--theme-primary-dark"]).toBe(THEME_COLORS["on-primary-tint"]);
    expect(vars["--theme-primary-tint"]).toBe(THEME_COLORS["primary-tint"]);
    expect(vars["--theme-surface"]).toBe(THEME_COLORS.surface);
    expect(vars["--theme-primary-rgb"]).toBe(hexToRgbCsv(THEME_COLORS.primary));
    expect(vars["--theme-primary-dark-rgb"]).toBe(hexToRgbCsv(THEME_COLORS["on-primary-tint"]));
  });
});
