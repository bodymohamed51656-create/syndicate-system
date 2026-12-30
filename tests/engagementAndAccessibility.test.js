import { describe, expect, it, vi } from "vitest";

vi.mock("../src/config/firebase.js", () => ({
  db: {},
  auth: {},
  isFirebaseConfigured: false,
}));

const {
  buildEventRegistrationKey,
  isEventRegistrable,
} = await import("../src/services/eventRegistrationsService.js");
const { computeRatingsSummary } = await import("../src/services/ratingsService.js");
const { DEFAULT_A11Y_PREFS, normalizeA11yPrefs } = await import(
  "../src/utils/accessibility.js"
);
const { buildContentNotificationPayload } = await import(
  "../src/services/notificationsService.js"
);

describe("eventRegistrationsService pure helpers", () => {
  it("identifies registrable events by explicit flag or default event categories", () => {
    expect(isEventRegistrable({ category: "فعاليات ومؤتمرات" })).toBe(true);
    expect(isEventRegistrable({ category: "رحلات" })).toBe(true);
    expect(isEventRegistrable({ category: "مسابقات" })).toBe(true);
    expect(isEventRegistrable({ category: "أخبار النقابة" })).toBe(false);
    expect(isEventRegistrable({ category: "أخبار النقابة", registrationEnabled: true })).toBe(true);
    expect(isEventRegistrable({ category: "رحلات", registrationEnabled: false })).toBe(false);
  });

  it("builds deterministic composite keys for event registrations", () => {
    expect(buildEventRegistrationKey("news_12", "uid_abc")).toBe("news_12__uid_abc");
  });
});

describe("ratingsService pure helpers", () => {
  it("computes overall average, star distribution, and per-service averages accurately", () => {
    const summary = computeRatingsSummary([
      { serviceTitle: "استخراج شهادة قيد", rating: 5 },
      { serviceTitle: "استخراج شهادة قيد", rating: 4 },
      { serviceTitle: "إفادة لمن يهمه الأمر", rating: 5 },
      { serviceTitle: "تالف", rating: 0 },
      { serviceTitle: "تالف", rating: 9 },
    ]);

    expect(summary.totalCount).toBe(3);
    expect(summary.averageScore).toBe(4.7);
    expect(summary.distribution).toEqual({ 5: 2, 4: 1, 3: 0, 2: 0, 1: 0 });
    expect(summary.byService).toEqual([
      { serviceTitle: "إفادة لمن يهمه الأمر", count: 1, average: 5 },
      { serviceTitle: "استخراج شهادة قيد", count: 2, average: 4.5 },
    ]);
  });

  it("handles empty rating lists safely", () => {
    expect(computeRatingsSummary([])).toEqual({
      totalCount: 0,
      averageScore: 0,
      distribution: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      byService: [],
    });
  });
});

describe("AccessibilityContext preference normalizer", () => {
  it("returns safe defaults and rejects unknown font scales", () => {
    expect(normalizeA11yPrefs(null)).toEqual(DEFAULT_A11Y_PREFS);
    expect(
      normalizeA11yPrefs({ fontScale: "huge", highContrast: 1, reducedMotion: "yes" })
    ).toEqual({
      fontScale: "normal",
      highContrast: true,
      reducedMotion: true,
    });
    expect(
      normalizeA11yPrefs({ fontScale: "xlarge", highContrast: false, reducedMotion: false })
    ).toEqual({
      fontScale: "xlarge",
      highContrast: false,
      reducedMotion: false,
    });
  });
});

describe("buildContentNotificationPayload", () => {
  it("builds Arabic broadcast notifications for events, trips, offers, jobs, and library items", () => {
    const trip = buildContentNotificationPayload("news", {
      category: "رحلات",
      title: "رحلة مطروح الصيفية",
      summary: "خصم خاص لأسر المهندسين",
    });
    expect(trip.title).toBe("رحلة جديدة: رحلة مطروح الصيفية");
    expect(trip.link).toBe("/engineer/news");
    expect(trip.target).toBe("all");

    const offer = buildContentNotificationPayload("offer", {
      providerName: "مستشفى دمنهور",
      discountText: "خصم 25%",
      offerTitle: "خصم على الكشوفات والأشعة",
    });
    expect(offer.title).toBe("عرض وخصم جديد: مستشفى دمنهور (خصم 25%)");
    expect(offer.type).toBe("offer");
    expect(offer.link).toBe("/engineer/offers");

    const training = buildContentNotificationPayload("opportunity", {
      type: "training",
      title: "ورشة BIM متقدمة",
      organization: "مركز تدريب النقابة",
      location: "دمنهور",
    });
    expect(training.title).toBe("فرصة تدريب جديدة: ورشة BIM متقدمة");
    expect(training.link).toBe("/engineer/opportunities");
  });
});
