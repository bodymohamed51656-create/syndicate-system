import { describe, expect, it } from "vitest";
import { compareArabicNames, normalizeArabicName, stripNameHonorifics } from "../api/_nameMatch.js";

describe("Arabic document name verification helper", () => {
  it("strips engineering honorifics cleanly without touching real names", () => {
    expect(stripNameHonorifics("م/ عبدالله محمد ابوسيف")).toBe("عبدالله محمد ابوسيف");
    expect(stripNameHonorifics("مهندس أحمد الشناوي")).toBe("أحمد الشناوي");
    expect(stripNameHonorifics("محمد أحمد علي")).toBe("محمد أحمد علي");
  });

  it("matches Egyptian compound and orthographic name variants", () => {
    expect(
      compareArabicNames("م/ عبدالله محمد ابوسيف", "عبد الله محمد أحمد أبو سيف")
    ).toBe("match");
    expect(
      compareArabicNames("أحمد محمود الشناوي", "احمد محمود عبد الرحمن الشناوى")
    ).toBe("match");
    expect(
      compareArabicNames("فاطمة إبراهيم علي", "فاطمه ابراهيم علي حسن")
    ).toBe("match");
  });

  it("rejects clearly different person names", () => {
    expect(
      compareArabicNames("م/ عبدالله محمد ابوسيف", "خالد طارق حسن محمود")
    ).toBe("mismatch");
    expect(
      compareArabicNames("م/ عبدالله محمد ابوسيف", "عبدالله حسن إبراهيم علي")
    ).toBe("mismatch");
    expect(
      compareArabicNames("أحمد محمود", "محمود أحمد")
    ).toBe("mismatch");
  });

  it("returns unknown for missing or cross-script names so model handles them", () => {
    expect(compareArabicNames("عبدالله محمد", "")).toBe("unknown");
    expect(compareArabicNames("Abdullah Mohamed", "عبدالله محمد")).toBe("unknown");
    expect(normalizeArabicName("عبد الله أبو سيف")).toBe("عبدالله ابوسيف");
  });
});
