import { describe, expect, it } from "vitest";
import { validateBackupObject } from "../src/utils/backupValidation.js";

describe("validateBackupObject", () => {
  it("strips admins and unknown collections while counting operational records", () => {
    const res = validateBackupObject({
      project: "Test Syndicate",
      exportedAt: "2026-12-24T10:00:00Z",
      data: {
        admins: { uid_1: { role: "super_admin" } },
        unknownTable: { x: 1 },
        meta: { version: "2.0", name: "Syndicate" },
        news: { n1: { title: "A" }, n2: { title: "B" } },
        emptyTable: {},
        committees: { c1: { name: "التحول الرقمي" } },
      },
    });

    expect(res.payload.data.admins).toBeUndefined();
    expect(res.payload.data.unknownTable).toBeUndefined();
    expect(res.skippedCollections).toEqual(["admins", "unknownTable", "emptyTable"]);
    expect(res.counts).toEqual({ meta: 1, news: 2, committees: 1 });
    expect(res.totalRecords).toBe(4);
  });

  it("retains uniqueness indexes, treasury counts, event registrations, and service ratings", () => {
    const res = validateBackupObject({
      data: {
        uniqueSyndicateIds: { "1234567": "eng_001" },
        uniquePhones: { "01001234567": "eng_001" },
        treasurySlotCounts: { "2026-12-26": { p0: 2 } },
        eventRegistrations: { evt1__eng_001: { status: "registered" } },
        eventRegistrationCounts: { evt1: 1 },
        serviceRatings: { req_1: { rating: 5 } },
      },
    });
    expect(res.counts).toEqual({
      uniqueSyndicateIds: 1,
      uniquePhones: 1,
      treasurySlotCounts: 1,
      eventRegistrations: 1,
      eventRegistrationCounts: 1,
      serviceRatings: 1,
    });
    expect(res.totalRecords).toBe(6);
  });

  it("rejects payloads missing data or containing only forbidden/empty collections", () => {
    expect(() => validateBackupObject(null)).toThrow(/data/);
    expect(() => validateBackupObject({})).toThrow(/data/);
    expect(() =>
      validateBackupObject({ data: { admins: { uid_1: true }, news: {} } })
    ).toThrow(/صالحة/);
  });
});
