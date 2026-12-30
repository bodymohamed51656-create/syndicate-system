import { describe, expect, it } from "vitest";
import { matchesArabicQuery, normalizeArabic } from "../src/utils/arabicText.js";
import { AI_REC_META, getServiceIcon } from "../src/utils/serviceVisuals.js";

describe("arabicText helpers", () => {
  it("normalizes hamza variants, taa marbuta, alif maqsura, and diacritics", () => {
    expect(normalizeArabic("إِفَادَةُ الْقَيْدِ")).toBe("افاده القيد");
    expect(normalizeArabic("أحمد مصطفى")).toBe("احمد مصطفي");
    expect(normalizeArabic("  آلة حاسبة  ")).toBe("اله حاسبه");
  });

  it("matches Arabic queries flexibly regardless of spelling variants", () => {
    expect(matchesArabicQuery("افادة قيد", "استخراج إفادة قيد رسمية")).toBe(true);
    expect(matchesArabicQuery("احمد مصطفي", "م/ أحمد مصطفى السيد")).toBe(true);
    expect(matchesArabicQuery("كارنيه", "شهادة قيد")).toBe(false);
    expect(matchesArabicQuery("   ", "أي نص")).toBe(true);
  });
});

describe("serviceVisuals helpers", () => {
  it("resolves Material Symbols icon names by service semantics", () => {
    expect(getServiceIcon({ title: "شهادة إشراف هندسي / اعتماد لوحات" })).toBe("architecture");
    expect(getServiceIcon({ title: "تكريم ومنحة تفوق أبناء المهندسين" })).toBe("emoji_events");
    expect(getServiceIcon({ title: "حجز رحلات ومصايف وحفلات النقابة" })).toBe("luggage");
    expect(getServiceIcon({ title: "حجز قاعات نادي المهندسين بالبحيرة" })).toBe("stadium");
    expect(getServiceIcon({ title: "تسجيل رغبة في مشروعات الإسكان بالبحيرة" })).toBe("home_work");
    expect(getServiceIcon({ title: "التسجيل في الدورات والمسابقات الهندسية" })).toBe("school");
    expect(getServiceIcon({ category: "الرعاية الطبية والاجتماعية", title: "طلب موافقة تحويل طبي / روشتة" })).toBe(
      "medical_services"
    );
    expect(getServiceIcon({ title: "استخراج شهادة قيد" })).toBe("workspace_premium");
    expect(getServiceIcon({ title: "إفادة لمن يهمه الأمر" })).toBe("description");
    expect(getServiceIcon({ title: "تحديث بيانات العضوية والتخصص والمهارات" })).toBe("manage_accounts");
    expect(getServiceIcon({ title: "خدمة أخرى غير مصنفة" })).toBe("assignment");
  });

  it("provides complete AI recommendation metadata for all verdicts", () => {
    for (const key of ["pass", "reupload", "manual_review", "reject"]) {
      expect(AI_REC_META[key]).toBeTruthy();
      expect(AI_REC_META[key].label).toBeTruthy();
      expect(AI_REC_META[key].adminLabel).toBeTruthy();
      expect(AI_REC_META[key].icon).toBeTruthy();
    }
  });
});
