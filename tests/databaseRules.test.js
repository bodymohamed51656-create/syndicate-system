import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const rulesDoc = JSON.parse(
  readFileSync(new URL("../database.rules.json", import.meta.url), "utf8")
);
const rules = rulesDoc.rules;

describe("database.rules.json security invariants", () => {
  it("prevents cross-user reads on uniqueSyndicateIds and uniquePhones", () => {
    for (const node of ["uniqueSyndicateIds", "uniquePhones"]) {
      const keyRule = rules[node]?.$key;
      expect(keyRule).toBeTruthy();
      expect(keyRule[".read"]).not.toBe("auth != null");
      expect(keyRule[".read"]).toContain("data.val() === auth.uid");
      expect(keyRule[".write"]).toContain("!data.exists() && newData.val() === auth.uid");
      expect(keyRule[".write"]).toContain("data.val() === auth.uid");
    }
  });

  it("blocks non-admin access to unpublished drafts across all content collections", () => {
    const expectations = [
      ["news", "published", "$newsId"],
      ["offers", "active", "$offerId"],
      ["opportunities", "published", "$oppId"],
      ["libraryItems", "published", "$itemId"],
      ["educationItems", "published", "$itemId"],
    ];

    for (const [collection, publicStatus, childKey] of expectations) {
      const node = rules[collection];
      expect(node).toBeTruthy();
      expect(node[".indexOn"]).toContain("status");
      expect(node[".read"]).not.toBe("auth != null");
      expect(node[".read"]).toContain(
        `query.orderByChild === 'status' && query.equalTo === '${publicStatus}'`
      );
      expect(node[childKey]?.[".read"]).toContain(
        `data.child('status').val() === '${publicStatus}'`
      );
    }
  });

  it("restricts systemAuditLog reads to super_admin and reviewer while allowing append-only writes by editors", () => {
    const audit = rules.systemAuditLog;
    expect(audit).toBeTruthy();
    expect(audit[".read"]).toContain("super_admin");
    expect(audit[".read"]).toContain("reviewer");
    expect(audit[".read"]).not.toContain("committee_editor");
    expect(audit.$logId?.[".write"]).toContain("!data.exists()");
    expect(audit.$logId?.[".write"]).toContain("committee_editor");
  });

  it("isolates eventRegistrations and serviceRatings per engineer and enforces valid bounds", () => {
    const regs = rules.eventRegistrations;
    expect(regs).toBeTruthy();
    expect(regs[".indexOn"]).toContain("engineerId");
    expect(regs[".read"]).toContain("query.orderByChild === 'engineerId' && query.equalTo === auth.uid");
    expect(regs.$regId?.[".read"]).toContain("data.child('engineerId').val() === auth.uid");
    expect(regs.$regId?.[".read"]).toContain("$regId.endsWith('__' + auth.uid)");
    expect(regs.$regId?.[".write"]).toContain("status').val() === 'published'");
    expect(regs.$regId?.[".write"]).toContain(
      "$regId === newData.child('eventId').val() + '__' + auth.uid"
    );

    const reqWrite = rules.requests?.$reqId?.[".write"] || "";
    expect(reqWrite).toContain(
      "newData.child('serviceId').isString() && root.child('services/' + newData.child('serviceId').val()).exists()"
    );

    const notifs = rules.notifications;
    expect(notifs.$notifId?.[".write"]).toContain("committee_editor");
    expect(notifs.$notifId?.[".write"]).toContain("newData.child('target').val() === 'all'");

    const ratings = rules.serviceRatings;
    expect(ratings).toBeTruthy();
    expect(ratings[".indexOn"]).toContain("engineerId");
    expect(ratings[".read"]).toContain("query.orderByChild === 'engineerId' && query.equalTo === auth.uid");
    expect(ratings.$reqId?.[".write"]).toContain("status').val() === 'issued'");
    expect(ratings.$reqId?.[".write"]).toContain("newData.child('rating').val() >= 1");
    expect(ratings.$reqId?.[".write"]).toContain("newData.child('rating').val() <= 5");
  });

  it("enforces email_verified (with admin & verifiedBySyndicate exemption) on post-signup nodes while keeping signup & QR lookup open", () => {
    const guardedReadNodes = [
      "services",
      "requests",
      "treasurySlots",
      "news",
      "offers",
      "complaints",
      "eventRegistrations",
      "serviceRatings",
      "committees",
    ];

    for (const nodeName of guardedReadNodes) {
      const readRule = rules[nodeName]?.[".read"] || "";
      expect(readRule).toContain("auth.token.email_verified === true");
      expect(readRule).toContain("verifiedBySyndicate').val() === true");
    }

    // Signup bootstrap & public QR certificate verification remain accessible
    expect(rules.meta?.[".read"]).toBe(true);
    expect(rules.certificates?.$certCode?.[".read"]).toBe(true);
    expect(rules.engineers?.$uid?.[".write"]).toContain("!data.exists()");
    expect(rules.engineers?.$uid?.[".write"]).toContain("matches(/^[0-9]{7}$/)");
    expect(rules.engineers?.$uid?.[".write"]).not.toContain("email_verified");
    expect(rules.uniqueSyndicateIds?.$key?.[".write"]).not.toContain("email_verified");
    expect(rules.uniquePhones?.$key?.[".write"]).not.toContain("email_verified");
  });
});
