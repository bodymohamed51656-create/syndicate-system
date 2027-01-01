import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_GEMINI_MODEL, getGeminiApiKey, getGeminiModel } from "../api/_gemini.js";
import chatHandler from "../api/chat.js";
import eduHelperHandler from "../api/edu-helper.js";
import reviewContentHandler from "../api/review-content.js";
import verifyDocHandler from "../api/verify-doc.js";

function createMockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    body: null,
    headers,
    setHeader(name, value) {
      headers[name] = value;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
}

describe("api/_gemini configuration helpers", () => {
  const originalModel = process.env.GEMINI_MODEL;
  const originalKey = process.env.GEMINI_API_KEY;

  afterEach(() => {
    if (originalModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalModel;
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
  });

  it("falls back to DEFAULT_GEMINI_MODEL when env var is missing or blank", () => {
    delete process.env.GEMINI_MODEL;
    expect(getGeminiModel()).toBe(DEFAULT_GEMINI_MODEL);

    process.env.GEMINI_MODEL = "   ";
    expect(getGeminiModel()).toBe(DEFAULT_GEMINI_MODEL);

    process.env.GEMINI_MODEL = "  gemini-2.5-flash  ";
    expect(getGeminiModel()).toBe("gemini-2.5-flash");
  });

  it("trims GEMINI_API_KEY cleanly", () => {
    delete process.env.GEMINI_API_KEY;
    expect(getGeminiApiKey()).toBe("");

    process.env.GEMINI_API_KEY = "  test-key-123  ";
    expect(getGeminiApiKey()).toBe("test-key-123");
  });
});

describe("serverless API endpoints HTTP guardrails", () => {
  const endpoints = [
    ["api/chat", chatHandler],
    ["api/verify-doc", verifyDocHandler],
    ["api/edu-helper", eduHelperHandler],
    ["api/review-content", reviewContentHandler],
  ];

  it.each(endpoints)("%s rejects non-POST methods with 405 and Allow: POST", async (_, handler) => {
    const req = { method: "GET", headers: {} };
    const res = createMockRes();
    await handler(req, res);

    expect(res.statusCode).toBe(405);
    expect(res.headers.Allow).toBe("POST");
    expect(res.body?.error).toBe("Method Not Allowed");
  });

  it.each(endpoints)("%s rejects unauthenticated POST requests without Bearer token", async (_, handler) => {
    const req = { method: "POST", headers: {}, body: {} };
    const res = createMockRes();
    await handler(req, res);

    expect([401, 500]).toContain(res.statusCode);
    expect(res.body?.error).toBeTruthy();
  });

  it("enforces Content-Security-Policy in vercel.json and PII guard in api/review-content.js", () => {
    const vercelConfig = JSON.parse(
      readFileSync(new URL("../vercel.json", import.meta.url), "utf8")
    );
    const rootHeaders = vercelConfig.headers?.[0]?.headers || [];
    const csp = rootHeaders.find((h) => h.key === "Content-Security-Policy")?.value || "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("worker-src 'self' blob:");

    const reviewSrc = readFileSync(new URL("../api/review-content.js", import.meta.url), "utf8");
    expect(reviewSrc).toContain("detectSensitivePii");
  });
});
