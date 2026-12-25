import { describe, expect, it } from "vitest";
import {
  parseAiBlocks,
  parseInlineTokens,
  stripMarkdownForCopy,
} from "../src/utils/formatAiText.js";

describe("AI text formatting & Markdown cleanup", () => {
  it("parses headings, bullet lists, numbered lists, and bold inline segments cleanly", () => {
    const sample = [
      "### مهارات المهندس المدني",
      "**أولاً: البرامج الأساسية**",
      "* إتقان `AutoCAD` و**ETABS** للتصميم الإنشائي.",
      "- فهم الكود المصري `ECP 203`.",
      "",
      "1. ابدأ بالأساسيات",
      "2. طبّق على مشروع عملي",
    ].join("\n");

    const blocks = parseAiBlocks(sample);
    expect(blocks.map((b) => b.type)).toEqual(["heading", "heading", "ul", "ol"]);
    expect(blocks[0].content).toBe("مهارات المهندس المدني");
    expect(blocks[1].content).toBe("أولاً: البرامج الأساسية");
    expect(blocks[2].items).toHaveLength(2);
    expect(blocks[3].items).toEqual([
      { num: "1", text: "ابدأ بالأساسيات" },
      { num: "2", text: "طبّق على مشروع عملي" },
    ]);
  });

  it("extracts bold and code inline tokens without leaving raw asterisks", () => {
    const tokens = parseInlineTokens("استخدم **Revit** مع كود `ECP 203` دائماً");
    expect(tokens).toEqual([
      { type: "text", value: "استخدم " },
      { type: "bold", value: "Revit" },
      { type: "text", value: " مع كود " },
      { type: "code", value: "ECP 203" },
      { type: "text", value: " دائماً" },
    ]);
  });

  it("strips Markdown symbols cleanly for clipboard copy", () => {
    const clean = stripMarkdownForCopy("### عنوان\n* **نقطة** مع `BIM`\n---");
    expect(clean).toBe("عنوان\n• نقطة مع BIM");
  });
});
