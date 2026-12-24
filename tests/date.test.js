import { describe, expect, it } from "vitest";
import {
  formatAuditTime,
  formatDateShort,
  oneYearFromNowCairoIso,
  todayCairoIso,
  toMillis,
} from "../src/utils/date.js";

describe("date helpers (Africa/Cairo)", () => {
  it("formats today and one year from now as YYYY-MM-DD", () => {
    const today = todayCairoIso();
    const nextYear = oneYearFromNowCairoIso();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(nextYear).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number(nextYear.slice(0, 4))).toBe(Number(today.slice(0, 4)) + 1);
  });

  it("parses timestamps safely into milliseconds", () => {
    expect(toMillis(null)).toBe(0);
    expect(toMillis("not-a-date")).toBe(0);
    expect(toMillis(NaN)).toBe(0);
    expect(toMillis(1700000000000)).toBe(1700000000000);
    expect(toMillis("2026-12-20T10:00:00Z")).toBe(Date.parse("2026-12-20T10:00:00Z"));
  });

  it("formats dates and audit times properly", () => {
    expect(formatDateShort(null)).toBe("—");
    expect(formatDateShort("2026-06-15T12:00:00Z")).toBe("2026-06-15");
    expect(formatAuditTime(null)).toBe("—");
    expect(formatAuditTime("2024-01-10T10:00:00Z")).toBe("2024-01-10");
    expect(formatAuditTime(Date.now())).toMatch(/^\d{2}:\d{2}$/);
  });
});
