import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";
export const DEFAULT_GEMINI_TTS_MODEL = "gemini-3.8-flash-lite-tts";
export const FALLBACK_GEMINI_TTS_MODEL = "gemini-2.5-flash-preview-tts";

const ALLOWED_TTS_VOICES = new Set(["Orus", "Charon", "Kore", "Aoede", "Puck"]);

export function getGeminiModel() {
  return (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
}

export function getGeminiTtsModel() {
  return (process.env.GEMINI_TTS_MODEL || DEFAULT_GEMINI_TTS_MODEL).trim() || DEFAULT_GEMINI_TTS_MODEL;
}

export function getGeminiApiKey() {
  return (process.env.GEMINI_API_KEY || "").trim();
}

/**
 * Shared Gemini content generator across all serverless endpoints
 * with centralized model resolution and safe JSON/text extraction.
 */
export async function generateGeminiContent({
  contents,
  systemInstruction,
  responseMimeType,
  maxOutputTokens = 1000,
  model = getGeminiModel(),
}) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY غير مضبوط على السيرفر.");
    err.status = 500;
    throw err;
  }

  const ai = new GoogleGenAI({ apiKey });
  const config = {
    systemInstruction,
    maxOutputTokens,
  };
  if (responseMimeType) {
    config.responseMimeType = responseMimeType;
  }

  const response = await ai.models.generateContent({
    model,
    contents,
    config,
  });

  return {
    text: response.text?.trim() || "",
    model,
  };
}

/**
 * Synthesizes natural, human-sounding Arabic speech via Gemini Neural TTS
 * using the existing GEMINI_API_KEY (zero additional providers or keys).
 */
export async function generateGeminiSpeech({
  text,
  voiceName = "Orus",
  model = getGeminiTtsModel(),
}) {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    const err = new Error("GEMINI_API_KEY غير مضبوط على السيرفر.");
    err.status = 500;
    throw err;
  }

  const safeVoice = ALLOWED_TTS_VOICES.has(voiceName) ? voiceName : "Orus";
  const ai = new GoogleGenAI({ apiKey, apiVersion: "v1beta" });
  const modelsToTry =
    model === FALLBACK_GEMINI_TTS_MODEL ? [model] : [model, FALLBACK_GEMINI_TTS_MODEL];

  let lastError = null;
  for (const targetModel of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model: targetModel,
        contents: text,
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice },
            },
          },
        },
      });

      const audioPart = response.candidates?.[0]?.content?.parts?.find(
        (part) => part?.inlineData?.data && String(part?.inlineData?.mimeType || "").startsWith("audio/")
      );

      if (audioPart?.inlineData?.data) {
        return {
          audioBase64: audioPart.inlineData.data,
          mimeType: audioPart.inlineData.mimeType || "audio/wav",
          model: targetModel,
        };
      }
      lastError = new Error("لم يصل ملف صوتي من نموذج الصوت الذكي.");
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error("تعذر توليد الصوت حالياً.");
}
