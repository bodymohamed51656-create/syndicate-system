import { describe, expect, it } from "vitest";
import {
  base64ToPlayableAudioBlob,
  mapSpeechErrorToArabic,
  pickBestArabicVoice,
  prepareTextForSpeech,
  splitIntoSpeechChunks,
} from "../src/utils/voiceChat.js";

describe("voiceChat pure helpers", () => {
  it("cleans markdown, URLs, and currency shorthand for smooth Arabic speech", () => {
    const cleaned = prepareTextForSpeech(
      "**شهادة القيد:** الرسوم 150 ج.م — التفاصيل على https://example.com/cert\n• صورة الكارنيه"
    );
    expect(cleaned).not.toContain("**");
    expect(cleaned).not.toContain("https://");
    expect(cleaned).toContain("جنيه مصري");
    expect(cleaned).toContain("صورة الكارنيه");
  });

  it("splits long Arabic replies into bounded natural chunks without dropping words", () => {
    const text =
      "أولاً يمكنك التقديم على شهادة القيد من قسم طلب جديد في البوابة. ثانياً ارفع صورة البطاقة وصورة الكارنيه ليتم فحصها تلقائياً. ثالثاً بعد المراجعة احجز موعد الخزينة واستلم الشهادة برمز التحقق الرقمي.";
    const chunks = splitIntoSpeechChunks(text, 90);
    expect(chunks.length).toBeGreaterThan(1);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(90);
    }
    expect(chunks.join(" ")).toContain("شهادة القيد");
    expect(chunks.join(" ")).toContain("رمز التحقق الرقمي");
  });

  it("prioritizes natural Egyptian Arabic voices over generic or non-Arabic voices", () => {
    const best = pickBestArabicVoice([
      { name: "Google US English", lang: "en-US", localService: false },
      { name: "Generic Arabic", lang: "ar-MA", localService: true },
      { name: "Microsoft Salma Online (Natural) - Arabic (Egypt)", lang: "ar-EG", localService: false },
      { name: "Google العربية", lang: "ar-SA", localService: false },
    ]);
    expect(best?.name).toContain("Salma");
    expect(pickBestArabicVoice([{ name: "English Only", lang: "en-US" }])).toBeNull();
  });

  it("maps browser speech errors to friendly Arabic messages", () => {
    expect(mapSpeechErrorToArabic("not-allowed")).toContain("الميكروفون");
    expect(mapSpeechErrorToArabic("audio-capture")).toContain("ميكروفون");
    expect(mapSpeechErrorToArabic("no-speech")).toBe("");
  });

  it("wraps raw PCM audio with a valid RIFF/WAVE header while preserving existing WAV payloads", async () => {
    const rawPcm = Buffer.from([0, 0, 1, 0, 2, 0, 3, 0]).toString("base64");
    const wrapped = base64ToPlayableAudioBlob(rawPcm, "audio/L16;codec=pcm;rate=24000");
    const wrappedBuf = Buffer.from(await wrapped.arrayBuffer());
    expect(wrapped.type).toBe("audio/wav");
    expect(wrappedBuf.subarray(0, 4).toString("ascii")).toBe("RIFF");
    expect(wrappedBuf.subarray(8, 12).toString("ascii")).toBe("WAVE");
    expect(wrappedBuf.length).toBe(44 + 8);

    const existingWav = Buffer.from("RIFF\x24\x00\x00\x00WAVEfmt ", "binary").toString("base64");
    const passthrough = base64ToPlayableAudioBlob(existingWav, "audio/wav");
    const passBuf = Buffer.from(await passthrough.arrayBuffer());
    expect(passBuf.length).toBe(16);
  });
});
