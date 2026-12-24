import { describe, expect, it } from "vitest";
import { detectSensitivePii as clientDetectPii } from "../src/utils/piiGuard.js";
import {
  checkRateLimit,
  detectSensitivePii as serverDetectPii,
  validateImageMagicBytes,
} from "../api/_security.js";

describe("security & PII guards", () => {
  it("detects Egyptian National ID, payment cards, and passwords on client and server", () => {
    const samples = [
      "رقمي القومي 29901011801234",
      "2990-1011-8012-34",
      "4111 1111 1111 1111",
      "password: mySecretValue",
      "كلمة السر: 12345678",
    ];
    for (const sample of samples) {
      expect(clientDetectPii(sample).hasPii).toBe(true);
      expect(serverDetectPii(sample).hasPii).toBe(true);
    }

    expect(clientDetectPii("كيف أستخرج شهادة قيد؟").hasPii).toBe(false);
    expect(serverDetectPii("كيف أستخرج شهادة قيد؟").hasPii).toBe(false);
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rate-${Date.now()}`;
    expect(checkRateLimit(key, { limit: 2, windowMs: 10_000 }).allowed).toBe(true);
    expect(checkRateLimit(key, { limit: 2, windowMs: 10_000 }).allowed).toBe(true);
    const blocked = checkRateLimit(key, { limit: 2, windowMs: 10_000 });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it("validates image magic bytes strictly against claimed MIME type", () => {
    const jpegBytes = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x02, 0x03,
    ]).toString("base64");
    const pngBytes = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48,
    ]).toString("base64");
    const webpBytes = Buffer.concat([
      Buffer.from("RIFF", "ascii"),
      Buffer.from([0x24, 0x00, 0x00, 0x00]),
      Buffer.from("WEBP", "ascii"),
      Buffer.from([0x56, 0x50, 0x38, 0x20]),
    ]).toString("base64");

    expect(validateImageMagicBytes(jpegBytes, "image/jpeg").valid).toBe(true);
    expect(validateImageMagicBytes(pngBytes, "image/png").valid).toBe(true);
    expect(validateImageMagicBytes(webpBytes, "image/webp").valid).toBe(true);

    // Mismatched MIME
    expect(validateImageMagicBytes(jpegBytes, "image/png").valid).toBe(false);
    // Invalid base64 & too short
    expect(validateImageMagicBytes("short", "image/jpeg").valid).toBe(false);
    expect(validateImageMagicBytes("!!!not-base64!!!".repeat(2), "image/jpeg").valid).toBe(false);
  });
});
