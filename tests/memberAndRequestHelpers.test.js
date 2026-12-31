import { describe, expect, it } from "vitest";
import {
  getCertDisplayStatus,
  isEngineerVerified,
  isInvalidUnverifiedEngineer,
  isSubscriptionCurrentlyActive,
} from "../src/components/admin/memberHelpers.js";
import {
  buildAggregatePrecheck,
  isValidUploadFile,
} from "../src/components/requests/requestHelpers.js";

describe("NewRequest upload & AI precheck helpers", () => {
  it("validates allowed file types and size bounds", () => {
    expect(isValidUploadFile({ name: "id.jpg", type: "image/jpeg", size: 500_000 }).ok).toBe(true);
    expect(isValidUploadFile({ name: "doc.pdf", type: "application/pdf", size: 2_000_000 }).ok).toBe(
      true
    );
    expect(isValidUploadFile({ name: "evil.svg", type: "image/svg+xml", size: 1000 }).ok).toBe(
      false
    );
    expect(isValidUploadFile({ name: "script.exe", type: "application/octet-stream", size: 500 }).ok).toBe(
      false
    );
    expect(
      isValidUploadFile({ name: "huge.png", type: "image/png", size: 12 * 1024 * 1024 }).ok
    ).toBe(false);
  });

  it("aggregates document prechecks with strictest verdict winning", () => {
    expect(buildAggregatePrecheck({})).toBeNull();

    const passOnly = buildAggregatePrecheck({
      "صورة الكارنيه": {
        isClear: true,
        looksLikeRequestedDoc: true,
        nameMatch: "match",
        recommendation: "pass",
        summary: "واضح ومطابق",
        issues: [],
      },
    });
    expect(passOnly.recommendation).toBe("pass");
    expect(passOnly.nameMismatch).toBe(false);
    expect(passOnly.checkedDocsCount).toBe(1);

    const withReject = buildAggregatePrecheck({
      "صورة الكارنيه": {
        isClear: true,
        recommendation: "pass",
        nameMatch: "match",
        summary: "سليم",
      },
      "بطاقة الرقم القومي": {
        isClear: true,
        recommendation: "reject",
        nameMatch: "mismatch",
        extractedName: "محمد علي",
        summary: "الاسم غير مطابق",
        issues: ["عدم تطابق الاسم"],
      },
    });
    expect(withReject.recommendation).toBe("reject");
    expect(withReject.nameMismatch).toBe(true);
    expect(withReject.confidence).toBe("low");
    expect(withReject.issues).toContain("بطاقة الرقم القومي: عدم تطابق الاسم");
  });
});

describe("AdminMembers subscription & certificate helpers", () => {
  const today = "2026-12-29";

  it("evaluates active subscription and automatic verification correctly", () => {
    const activeEng = {
      subscriptionStatus: "active",
      subscriptionExpiry: "2027-12-31",
      verifiedBySyndicate: false,
    };
    expect(isSubscriptionCurrentlyActive(activeEng, today)).toBe(true);
    expect(isEngineerVerified(activeEng, today)).toBe(true);

    const expiredEng = {
      subscriptionStatus: "active",
      subscriptionExpiry: "2026-01-01",
      verifiedBySyndicate: false,
    };
    expect(isSubscriptionCurrentlyActive(expiredEng, today)).toBe(false);
    expect(isEngineerVerified(expiredEng, today)).toBe(false);

    const manuallyVerified = {
      subscriptionStatus: "due",
      subscriptionExpiry: "—",
      verifiedBySyndicate: true,
    };
    expect(isSubscriptionCurrentlyActive(manuallyVerified, today)).toBe(false);
    expect(isEngineerVerified(manuallyVerified, today)).toBe(true);
  });

  it("flags only unverified accounts with non-7-digit syndicate IDs for immediate purge", () => {
    expect(
      isInvalidUnverifiedEngineer(
        { syndicateId: "48120", verifiedBySyndicate: false, subscriptionStatus: "due" },
        today
      )
    ).toBe(true);

    expect(
      isInvalidUnverifiedEngineer(
        { syndicateId: "12345678", verifiedBySyndicate: false, subscriptionStatus: "due" },
        today
      )
    ).toBe(true);

    expect(
      isInvalidUnverifiedEngineer(
        { syndicateId: "1234567", verifiedBySyndicate: false, subscriptionStatus: "due" },
        today
      )
    ).toBe(false);

    // Verified accounts are always preserved even with legacy <7 or >7 syndicate IDs
    expect(
      isInvalidUnverifiedEngineer(
        { syndicateId: "48120", verifiedBySyndicate: true, subscriptionStatus: "due" },
        today
      )
    ).toBe(false);

    expect(
      isInvalidUnverifiedEngineer(
        {
          syndicateId: "48120",
          verifiedBySyndicate: false,
          subscriptionStatus: "active",
          subscriptionExpiry: "2027-12-31",
        },
        today
      )
    ).toBe(false);

    // Matches database.rules.json: subscriptionStatus === 'active' is preserved even if expiry passed
    expect(
      isInvalidUnverifiedEngineer(
        {
          syndicateId: "48120",
          verifiedBySyndicate: false,
          subscriptionStatus: "active",
          subscriptionExpiry: "2025-01-01",
        },
        today
      )
    ).toBe(false);
  });

  it("classifies certificate display status accurately", () => {
    expect(getCertDisplayStatus({ status: "revoked" }, today).key).toBe("revoked");
    expect(getCertDisplayStatus({ status: "valid", expiresAt: "2026-01-01" }, today).key).toBe(
      "expired"
    );
    expect(getCertDisplayStatus({ status: "valid", expiresAt: "2027-06-01" }, today).key).toBe(
      "valid"
    );
    expect(getCertDisplayStatus({ status: "unknown" }, today).key).toBe("invalid");
  });
});
