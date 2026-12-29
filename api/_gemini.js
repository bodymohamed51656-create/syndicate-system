import { GoogleGenAI } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

export function getGeminiModel() {
  return (process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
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
