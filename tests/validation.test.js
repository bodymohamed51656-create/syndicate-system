import { describe, expect, it } from "vitest";
import {
  generateSecureDigits,
  isValidSyndicateId,
  normalizeEgyptPhone,
  normalizeSyndicateIdKey,
  sanitizeCertCode,
  toSafeAttachmentKey,
} from "../src/utils/validation.js";

describe("validation helpers", () => {
  it("sanitizes valid certificate codes and uppercases them", () => {
    expect(sanitizeCertCode("  eng-2026-48120  ")).toBe("ENG-2026-48120");
    expect(sanitizeCertCode("BEH_2026_1001")).toBe("BEH_2026_1001");
  });

  it("rejects empty, oversized, or Firebase-forbidden certificate keys", () => {
    expect(sanitizeCertCode("")).toBe("");
    expect(sanitizeCertCode(null)).toBe("");
    expect(sanitizeCertCode("ENG.2026")).toBe("");
    expect(sanitizeCertCode("ENG/2026")).toBe("");
    expect(sanitizeCertCode("ENG 2026")).toBe("");
    expect(sanitizeCertCode("ENG#2026")).toBe("");
    expect(sanitizeCertCode("A".repeat(65))).toBe("");
  });

  it("generates secure numeric digit strings within safe length bounds", () => {
    const code6 = generateSecureDigits(6);
    expect(code6).toMatch(/^\d{6}$/);
    expect(generateSecureDigits(4)).toMatch(/^\d{4}$/);
    expect(generateSecureDigits(50)).toHaveLength(32);
  });

  it("produces Firebase-safe attachment keys", () => {
    expect(toSafeAttachmentKey("صورة البطاقة.pdf", 0)).toBe("صورة_البطاقة_pdf_0");
    expect(toSafeAttachmentKey("doc[1]/a$b", 2)).toBe("doc_1_a_b_2");
    expect(toSafeAttachmentKey("", 1)).toBe("extra_1_1");
  });

  it("normalizes syndicate IDs and Egyptian phone numbers canonically", () => {
    expect(normalizeSyndicateIdKey("  ٤٨١٢٠  ")).toBe("48120");
    expect(normalizeSyndicateIdKey("eng-48120")).toBe("ENG-48120");
    expect(normalizeSyndicateIdKey(" 12 34 ")).toBe("1234");
    expect(normalizeEgyptPhone("+20 100-123-4567")).toBe("01001234567");
    expect(normalizeEgyptPhone("00201209876543")).toBe("01209876543");
    expect(normalizeEgyptPhone("٠١٥٥٥١٢٣٤٥٦")).toBe("01555123456");
  });

  it("enforces exact 7-digit syndicate IDs (supporting ASCII and Arabic-Indic digits)", () => {
    expect(isValidSyndicateId("1234567")).toBe(true);
    expect(isValidSyndicateId("١٢٣٤٥٦٧")).toBe(true);
    expect(isValidSyndicateId("  0048120  ")).toBe(true);

    // Fewer than 7 digits
    expect(isValidSyndicateId("")).toBe(false);
    expect(isValidSyndicateId("123")).toBe(false);
    expect(isValidSyndicateId("123456")).toBe(false);

    // More than 7 digits
    expect(isValidSyndicateId("12345678")).toBe(false);
    expect(isValidSyndicateId("123456789")).toBe(false);

    // Non-numeric characters
    expect(isValidSyndicateId("ENG1234")).toBe(false);
    expect(isValidSyndicateId("123-4567")).toBe(false);
  });
});
