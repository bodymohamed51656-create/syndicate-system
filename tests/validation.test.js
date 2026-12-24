import { describe, expect, it } from "vitest";
import {
  generateSecureDigits,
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
});
