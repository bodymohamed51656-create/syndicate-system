import { describe, expect, it, vi } from "vitest";

vi.mock("../src/config/firebase.js", () => ({
  db: {},
  auth: {},
  isFirebaseConfigured: false,
}));

const { buildMissingSeedUpdates, seedData } = await import("../src/data/seedData.js");

describe("seedData non-destructive empty-section seeding", () => {
  it("contains valid published news, active offers, and official 10 services", () => {
    const newsItems = Object.values(seedData.news || {});
    const offerItems = Object.values(seedData.offers || {});
    const services = Object.values(seedData.services || {});

    expect(newsItems.length).toBeGreaterThanOrEqual(3);
    expect(newsItems.every((n) => n.status === "published")).toBe(true);
    expect(newsItems.some((n) => n.registrationEnabled === true && n.capacity > 0)).toBe(true);

    expect(offerItems.length).toBeGreaterThanOrEqual(3);
    expect(offerItems.every((o) => o.status === "active")).toBe(true);

    expect(services.length).toBe(10);
  });

  it("fills only empty content collections when alreadySeeded is true and leaves existing & operational data untouched", () => {
    const existing = new Set([
      "services",
      "medicalNetwork",
      "opportunities",
      "committees",
      "libraryItems",
      "educationItems",
      "salaryGuide",
    ]);

    const { updates, filledCollections, addedRecords } = buildMissingSeedUpdates(existing, {
      alreadySeeded: true,
      force: false,
    });

    expect(filledCollections).toEqual(["news", "offers"]);
    expect(addedRecords).toBe(
      Object.keys(seedData.news).length + Object.keys(seedData.offers).length
    );

    const keys = Object.keys(updates);
    expect(keys.every((k) => k.startsWith("news/") || k.startsWith("offers/"))).toBe(true);
    expect(keys.some((k) => k.startsWith("engineers/"))).toBe(false);
    expect(keys.some((k) => k.startsWith("requests/"))).toBe(false);
    expect(keys.some((k) => k.startsWith("libraryItems/"))).toBe(false);
    expect(updates.meta).toBeUndefined();
  });

  it("returns zero updates when all content collections already contain data", () => {
    const allContent = new Set([
      "services",
      "news",
      "offers",
      "medicalNetwork",
      "opportunities",
      "committees",
      "libraryItems",
      "educationItems",
      "salaryGuide",
    ]);

    const { updates, filledCollections, addedRecords } = buildMissingSeedUpdates(allContent, {
      alreadySeeded: true,
      force: false,
    });

    expect(filledCollections).toEqual([]);
    expect(addedRecords).toBe(0);
    expect(Object.keys(updates)).toHaveLength(0);
  });
});
