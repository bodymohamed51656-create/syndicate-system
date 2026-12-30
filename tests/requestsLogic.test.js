import { describe, expect, it, vi } from "vitest";

vi.mock("../src/config/firebase.js", () => ({
  db: {},
  auth: {},
  isFirebaseConfigured: false,
}));

const {
  getMissingRequiredDocs,
  normalizeAuditLog,
  normalizeServices,
} = await import("../src/services/requestsService.js");

describe("requestsService pure helpers", () => {
  it("normalizes audit logs from arrays or keyed objects sorted chronologically", () => {
    expect(normalizeAuditLog(null)).toEqual([]);
    const fromObj = normalizeAuditLog({
      b: { action: "issued", at: "2026-12-29T12:00:00Z" },
      a: { action: "submitted", at: "2026-12-28T09:00:00Z" },
      empty: null,
    });
    expect(fromObj.map((e) => e.action)).toEqual(["submitted", "issued"]);
  });

  it("normalizes services map with numeric fee and requiredDocs fallback", () => {
    const list = normalizeServices({
      srv_1: { title: "شهادة قيد", fee: "150", documents: ["صورة الكارنيه"] },
      srv_2: { id: "custom_id", title: "تحديث بيانات", fee: 0, requiredDocs: ["البطاقة"] },
    });
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({
      id: "srv_1",
      fee: 150,
      requiredDocs: ["صورة الكارنيه"],
    });
    expect(list[1]).toMatchObject({
      id: "custom_id",
      fee: 0,
      requiredDocs: ["البطاقة"],
    });
  });

  it("filters out deprecated General Syndicate renewal services and orders by official categories", () => {
    const list = normalizeServices({
      srv_renew: { id: "srv_renew", title: "تجديد الاشتراك السنوي", fee: 350 },
      srv_card: { id: "srv_card", title: "بدل فاقد / تجديد كارنيه", fee: 200 },
      srv_housing: {
        id: "srv_housing",
        title: "تسجيل رغبة في مشروعات الإسكان بالبحيرة",
        category: "الإسكان والمشروعات",
        fee: 0,
      },
      srv_cert: {
        id: "srv_cert",
        title: "استخراج شهادة قيد",
        category: "مزاولة المهنة والشهادات",
        fee: 150,
      },
    });
    expect(list.map((s) => s.id)).toEqual(["srv_cert", "srv_housing"]);
  });

  it("identifies missing required documents accurately", () => {
    const service = { requiredDocs: ["صورة الكارنيه", "الرقم القومي"] };
    expect(getMissingRequiredDocs(service, [])).toEqual(["صورة الكارنيه", "الرقم القومي"]);
    expect(
      getMissingRequiredDocs(service, [{ docName: "صورة الكارنيه", name: "card.jpg" }])
    ).toEqual(["الرقم القومي"]);
    expect(
      getMissingRequiredDocs(service, [
        { docName: "صورة الكارنيه", name: "card.jpg" },
        { docName: "الرقم القومي", name: "id.jpg" },
      ])
    ).toEqual([]);
  });
});
