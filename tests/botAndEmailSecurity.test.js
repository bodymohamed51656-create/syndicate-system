import { describe, expect, it } from "vitest";
import { isEmailVerificationSatisfied } from "../api/_auth.js";
import {
  getClientIp,
  validateAuthSubmissionSignals,
  verifyNotBot,
} from "../api/_botGuard.js";
import verifyHumanHandler from "../api/verify-human.js";
import { BOT_PROTECTED_ROUTES } from "../src/config/botProtectedRoutes.js";
import { requiresEmailVerification } from "../src/utils/roles.js";

function createMockRes() {
  const headers = {};
  return {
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
}

describe("Vercel BotID route coverage & server guard", () => {
  it("declares all 6 POST Serverless endpoints in BOT_PROTECTED_ROUTES", () => {
    const paths = BOT_PROTECTED_ROUTES.map((r) => `${r.method} ${r.path}`);
    expect(paths).toContain("POST /api/verify-human");
    expect(paths).toContain("POST /api/chat");
    expect(paths).toContain("POST /api/tts");
    expect(paths).toContain("POST /api/verify-doc");
    expect(paths).toContain("POST /api/edu-helper");
    expect(paths).toContain("POST /api/review-content");
  });

  it("blocks requests flagged as BAD-BOT by Vercel BotID", async () => {
    const res = await verifyNotBot(
      { headers: {} },
      { developmentOptions: { isDevelopment: true, bypass: "BAD-BOT" } }
    );
    expect(res.ok).toBe(false);
    expect(res.status).toBe(403);
    expect(res.error).toBeTruthy();
  });

  it("allows human requests verified by Vercel BotID", async () => {
    const res = await verifyNotBot(
      { headers: {} },
      { developmentOptions: { isDevelopment: true, bypass: "HUMAN" } }
    );
    expect(res.ok).toBe(true);
    expect(res.isHuman).toBe(true);
  });

  it("extracts client IP safely from forwarding headers", () => {
    expect(getClientIp({ headers: { "x-forwarded-for": "197.55.10.2, 10.0.0.1" } })).toBe(
      "197.55.10.2"
    );
    expect(getClientIp({ headers: { "x-real-ip": "41.33.12.9" } })).toBe("41.33.12.9");
  });
});

describe("honeypot, registration timing, and /api/verify-human endpoint", () => {
  it("rejects filled honeypot fields on both login and register", () => {
    expect(
      validateAuthSubmissionSignals({ action: "login", honeypot: "https://spam.bot" }).ok
    ).toBe(false);
    expect(
      validateAuthSubmissionSignals({
        action: "register",
        honeypot: "filled",
        formLoadedAt: Date.now() - 10_000,
      }).ok
    ).toBe(false);
  });

  it("rejects unrealistically fast registration (<2.5s) while allowing instant login autofill", () => {
    const now = 1_700_000_000_000;
    expect(
      validateAuthSubmissionSignals({
        action: "register",
        honeypot: "",
        formLoadedAt: now - 500,
        now,
      }).ok
    ).toBe(false);

    expect(
      validateAuthSubmissionSignals({
        action: "register",
        honeypot: "",
        formLoadedAt: now - 4000,
        now,
      }).ok
    ).toBe(true);

    expect(
      validateAuthSubmissionSignals({
        action: "login",
        honeypot: "",
        formLoadedAt: now - 100,
        now,
      }).ok
    ).toBe(true);
  });

  it("/api/verify-human enforces 405, honeypot 403, valid 200, and IP 429 rate limiting", async () => {
    const getRes = createMockRes();
    await verifyHumanHandler({ method: "GET", headers: {} }, getRes);
    expect(getRes.statusCode).toBe(405);
    expect(getRes.headers.Allow).toBe("POST");

    const botRes = createMockRes();
    await verifyHumanHandler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "203.0.113.10" },
        body: { action: "register", honeypot: "bot-value", formLoadedAt: Date.now() - 5000 },
      },
      botRes
    );
    expect(botRes.statusCode).toBe(403);

    const okRes = createMockRes();
    await verifyHumanHandler(
      {
        method: "POST",
        headers: { "x-forwarded-for": "203.0.113.11" },
        body: { action: "register", honeypot: "", formLoadedAt: Date.now() - 5000 },
      },
      okRes
    );
    expect(okRes.statusCode).toBe(200);
    expect(okRes.body?.verified).toBe(true);

    // Exhaust IP rate limit (15 req / min) on an isolated test IP
    let lastRes = null;
    for (let i = 0; i < 16; i += 1) {
      lastRes = createMockRes();
      await verifyHumanHandler(
        {
          method: "POST",
          headers: { "x-forwarded-for": "203.0.113.99" },
          body: { action: "login", honeypot: "" },
        },
        lastRes
      );
    }
    expect(lastRes.statusCode).toBe(429);
    expect(lastRes.headers["Retry-After"]).toBeTruthy();
  });
});

describe("email verification policy (UI & Serverless API)", () => {
  it("requires verification only for non-syndicate-verified engineers with unverified email", () => {
    expect(
      requiresEmailVerification({
        role: "engineer",
        emailVerified: false,
        profile: { verifiedBySyndicate: false },
      })
    ).toBe(true);

    expect(
      requiresEmailVerification({
        role: "engineer",
        emailVerified: true,
        profile: { verifiedBySyndicate: false },
      })
    ).toBe(false);

    expect(
      requiresEmailVerification({
        role: "engineer",
        emailVerified: false,
        profile: { verifiedBySyndicate: true },
      })
    ).toBe(false);

    expect(
      requiresEmailVerification({
        role: "admin",
        emailVerified: false,
        profile: null,
      })
    ).toBe(false);
  });

  it("matches server-side email verification policy in api/_auth.js", () => {
    expect(
      isEmailVerificationSatisfied({
        emailVerified: false,
        isAdmin: false,
        verifiedBySyndicate: false,
      })
    ).toBe(false);

    expect(
      isEmailVerificationSatisfied({
        emailVerified: true,
        isAdmin: false,
        verifiedBySyndicate: false,
      })
    ).toBe(true);

    expect(
      isEmailVerificationSatisfied({
        emailVerified: false,
        isAdmin: true,
        verifiedBySyndicate: false,
      })
    ).toBe(true);

    expect(
      isEmailVerificationSatisfied({
        emailVerified: false,
        isAdmin: false,
        verifiedBySyndicate: true,
      })
    ).toBe(true);
  });
});
