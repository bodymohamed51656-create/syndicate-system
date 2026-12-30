import { stripMarkdownForCopy } from "./formatAiText";

const MAX_CHUNK_LEN = 190;
let activeSpeechSession = 0;
let sharedAudioEl = null;
let activeAudioUrl = "";

// Minimal 44-byte silent WAV data URI used to unlock mobile/Safari autoplay during user click
const SILENT_WAV_DATA_URI =
  "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA";

export function isSpeechRecognitionSupported() {
  if (typeof window === "undefined") return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSpeechSynthesisSupported() {
  if (typeof window === "undefined") return false;
  return "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance !== "undefined";
}

/**
 * Cleans Markdown, URLs, and formatting symbols so Arabic TTS reads smoothly and naturally.
 */
export function prepareTextForSpeech(rawText) {
  if (!rawText) return "";
  return stripMarkdownForCopy(String(rawText))
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/(^|[\s\d])ج\.م(?=$|[\s.,،؛!?؟])/g, "$1جنيه مصري")
    .replace(/[•▪◦●◆▶►]/g, "، ")
    .replace(/[|—–/\\_*#~`^<>[\]{}]/g, " ")
    .replace(/[«»""'']/g, "")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, "، ")
    .replace(/(،\s*){2,}/g, "، ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * Splits cleaned text into natural Arabic sentence chunks (<= MAX_CHUNK_LEN chars)
 * to avoid Chrome/Edge's ~15-second SpeechSynthesis cutoff on long replies.
 */
export function splitIntoSpeechChunks(cleanText, maxLen = MAX_CHUNK_LEN) {
  const text = String(cleanText || "").trim();
  if (!text) return [];
  if (text.length <= maxLen) return [text];

  const sentences = text
    .split(/(?<=[.!؟?؛])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const chunks = [];
  let buffer = "";

  const pushLongSegment = (segment) => {
    const words = segment.split(/\s+/);
    let current = "";
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (current.length + 1 + word.length <= maxLen) {
        current = `${current} ${word}`;
      } else {
        chunks.push(current);
        current = word;
      }
    }
    if (current) chunks.push(current);
  };

  for (const sentence of sentences) {
    if (sentence.length > maxLen) {
      if (buffer) {
        chunks.push(buffer);
        buffer = "";
      }
      pushLongSegment(sentence);
      continue;
    }

    if (!buffer) {
      buffer = sentence;
    } else if (buffer.length + 1 + sentence.length <= maxLen) {
      buffer = `${buffer} ${sentence}`;
    } else {
      chunks.push(buffer);
      buffer = sentence;
    }
  }

  if (buffer) chunks.push(buffer);
  return chunks;
}

/**
 * Picks the most natural Arabic SpeechSynthesisVoice available on the user's device.
 */
export function pickBestArabicVoice(voices = []) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const arabicVoices = voices.filter((v) =>
    String(v?.lang || "")
      .toLowerCase()
      .startsWith("ar")
  );
  if (arabicVoices.length === 0) return null;

  const scoreVoice = (voice) => {
    const name = String(voice?.name || "").toLowerCase();
    const lang = String(voice?.lang || "").toLowerCase();
    let score = 0;
    if (lang === "ar-eg") score += 40;
    else if (lang === "ar-sa" || lang === "ar-ae") score += 25;
    else score += 10;

    if (/natural|online|neural/.test(name)) score += 50;
    if (/salma|shakir|hoda|naayf/.test(name)) score += 35;
    if (/microsoft|google/.test(name)) score += 20;
    if (voice?.localService === false) score += 10;
    return score;
  };

  return [...arabicVoices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] || null;
}

function writeAscii(view, offset, str) {
  for (let i = 0; i < str.length; i += 1) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

/**
 * Converts base64 audio returned by /api/tts into a browser-playable Blob.
 * Automatically wraps raw 16-bit PCM (audio/L16) with a standard 44-byte RIFF/WAVE header if needed.
 */
export function base64ToPlayableAudioBlob(audioBase64, mimeType = "audio/wav") {
  const binary = atob(audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  const hasRiffHeader =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46;

  const isRawPcm = /audio\/(l16|pcm)/i.test(mimeType) || (/wav/i.test(mimeType) && !hasRiffHeader);
  if (!isRawPcm) {
    return new Blob([bytes], { type: mimeType || "audio/wav" });
  }

  const rateMatch = String(mimeType || "").match(/rate=(\d+)/i);
  const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);

  const wavBuffer = new ArrayBuffer(44 + bytes.length);
  const view = new DataView(wavBuffer);
  writeAscii(view, 0, "RIFF");
  view.setUint32(4, 36 + bytes.length, true);
  writeAscii(view, 8, "WAVE");
  writeAscii(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeAscii(view, 36, "data");
  view.setUint32(40, bytes.length, true);
  new Uint8Array(wavBuffer, 44).set(bytes);

  return new Blob([wavBuffer], { type: "audio/wav" });
}

function getSharedAudioElement() {
  if (typeof Audio === "undefined") return null;
  if (!sharedAudioEl) {
    sharedAudioEl = new Audio();
    sharedAudioEl.preload = "auto";
  }
  return sharedAudioEl;
}

export function stopSpeaking() {
  activeSpeechSession += 1;

  if (sharedAudioEl) {
    try {
      sharedAudioEl.onplay = null;
      sharedAudioEl.onended = null;
      sharedAudioEl.onerror = null;
      sharedAudioEl.pause();
      sharedAudioEl.currentTime = 0;
    } catch {
      // ignore audio stop errors
    }
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = "";
  }

  if (isSpeechSynthesisSupported()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore synthesis cancel errors
    }
  }
}

/**
 * Primes both HTMLAudioElement and browser speechSynthesis during a direct user click gesture
 * so async neural audio playback is never blocked by mobile/Safari autoplay policies.
 */
export function unlockSpeechPlayback() {
  const audio = getSharedAudioElement();
  if (audio) {
    try {
      audio.src = SILENT_WAV_DATA_URI;
      audio.muted = true;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === "function") {
        playPromise
          .then(() => {
            audio.pause();
            audio.muted = false;
          })
          .catch(() => {
            audio.muted = false;
          });
      } else {
        audio.muted = false;
      }
    } catch {
      audio.muted = false;
    }
  }

  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.getVoices();
  } catch {
    // ignore browser voice priming errors
  }
}

/**
 * Plays natural Gemini Neural TTS base64 audio through the unlocked audio element.
 */
export function playBase64Audio({ audioBase64, mimeType = "audio/wav", onStart, onEnd, onError }) {
  const audio = getSharedAudioElement();
  if (!audio || !audioBase64) {
    onError?.("المتصفح لا يدعم تشغيل الصوت.");
    return { cancel: () => {} };
  }

  stopSpeaking();
  const sessionId = activeSpeechSession;

  try {
    const blob = base64ToPlayableAudioBlob(audioBase64, mimeType);
    const objectUrl = URL.createObjectURL(blob);
    activeAudioUrl = objectUrl;
    audio.muted = false;
    audio.src = objectUrl;

    let finished = false;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      if (activeAudioUrl === objectUrl) {
        URL.revokeObjectURL(objectUrl);
        activeAudioUrl = "";
      }
    };

    audio.onplay = () => {
      if (sessionId !== activeSpeechSession) return;
      onStart?.();
    };

    audio.onended = () => {
      cleanup();
      if (sessionId !== activeSpeechSession) return;
      onEnd?.();
    };

    audio.onerror = () => {
      cleanup();
      if (sessionId !== activeSpeechSession) return;
      onError?.("تعذر تشغيل الملف الصوتي.");
      onEnd?.();
    };

    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        cleanup();
        if (sessionId !== activeSpeechSession) return;
        onError?.("تعذر التشغيل التلقائي للصوت — اضغط استماع للمتابعة.");
        onEnd?.();
      });
    }
  } catch {
    onError?.("تعذر تجهيز الصوت للتشغيل.");
    onEnd?.();
  }

  return {
    cancel: () => {
      if (sessionId === activeSpeechSession) {
        stopSpeaking();
      }
    },
  };
}

/**
 * Speaks Arabic text sequentially across sentence chunks with clean cancellation.
 */
export function speakArabicText(rawText, { rate = 1.0, onStart, onEnd, onError } = {}) {
  if (!isSpeechSynthesisSupported()) {
    onError?.("المتصفح الحالي لا يدعم القراءة الصوتية.");
    return { cancel: () => {} };
  }

  const cleaned = prepareTextForSpeech(rawText);
  const chunks = splitIntoSpeechChunks(cleaned);
  if (chunks.length === 0) {
    onEnd?.();
    return { cancel: () => {} };
  }

  stopSpeaking();
  const sessionId = activeSpeechSession;
  const synth = window.speechSynthesis;
  const preferredVoice = pickBestArabicVoice(synth.getVoices());

  let started = false;
  let index = 0;

  const speakNext = () => {
    if (sessionId !== activeSpeechSession) return;
    if (index >= chunks.length) {
      onEnd?.();
      return;
    }

    const utterance = new window.SpeechSynthesisUtterance(chunks[index]);
    utterance.lang = preferredVoice?.lang || "ar-EG";
    utterance.rate = rate;
    utterance.pitch = 1;
    if (preferredVoice) {
      utterance.voice = preferredVoice;
    }

    utterance.onstart = () => {
      if (sessionId !== activeSpeechSession) return;
      if (!started) {
        started = true;
        onStart?.();
      }
    };

    utterance.onend = () => {
      if (sessionId !== activeSpeechSession) return;
      index += 1;
      speakNext();
    };

    utterance.onerror = (evt) => {
      if (sessionId !== activeSpeechSession) return;
      const errCode = evt?.error || "";
      if (errCode === "canceled" || errCode === "interrupted") return;
      onError?.("تعذر تشغيل الصوت على هذا الجهاز.");
      onEnd?.();
    };

    try {
      synth.speak(utterance);
    } catch {
      onError?.("تعذر تشغيل القراءة الصوتية.");
      onEnd?.();
    }
  };

  speakNext();

  return {
    cancel: () => {
      if (sessionId === activeSpeechSession) {
        stopSpeaking();
      }
    },
  };
}

export function mapSpeechErrorToArabic(errorCode) {
  switch (errorCode) {
    case "not-allowed":
    case "service-not-allowed":
      return "يرجى السماح بصلاحية الميكروفون من إعدادات المتصفح للتحدث مع نقيبي الذكي.";
    case "audio-capture":
      return "لم يتم العثور على ميكروفون متصل بالجهاز.";
    case "network":
      return "تعذر التعرف على الصوت بسبب انقطاع الاتصال بالإنترنت.";
    case "no-speech":
      return "";
    case "aborted":
      return "";
    default:
      return "تعذر التقاط الصوت، حاول التحدث مرة أخرى.";
  }
}

/**
 * Starts a single Arabic SpeechRecognition turn and delivers interim + final transcripts.
 */
export function startArabicSpeechRecognition({
  lang = "ar-EG",
  onStart,
  onInterim,
  onFinal,
  onEnd,
  onError,
} = {}) {
  if (!isSpeechRecognitionSupported()) {
    onError?.("المحادثة الصوتية تتطلب متصفح Chrome أو Edge أو Safari حديث.");
    return null;
  }

  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRec();
  recognition.lang = lang;
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  let finalTranscript = "";
  let latestInterim = "";
  let stoppedManually = false;
  let emittedFinal = false;

  recognition.onstart = () => {
    onStart?.();
  };

  recognition.onresult = (event) => {
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const res = event.results[i];
      const text = res?.[0]?.transcript || "";
      if (res.isFinal) {
        finalTranscript = `${finalTranscript} ${text}`.trim();
      } else {
        interim = `${interim} ${text}`.trim();
      }
    }
    latestInterim = interim;
    const preview = `${finalTranscript} ${interim}`.trim();
    if (preview) {
      onInterim?.(preview);
    }
  };

  recognition.onerror = (event) => {
    const code = event?.error || "";
    const msg = mapSpeechErrorToArabic(code);
    if (msg) {
      onError?.(msg, code);
    }
  };

  recognition.onend = () => {
    const spoken = (finalTranscript || latestInterim).trim();
    if (spoken && !emittedFinal && !stoppedManually) {
      emittedFinal = true;
      onFinal?.(spoken);
    }
    onEnd?.(spoken);
  };

  try {
    recognition.start();
  } catch {
    onError?.("تعذر تشغيل الميكروفون حالياً، حاول مرة أخرى.");
    return null;
  }

  return {
    stopAndCommit: () => {
      try {
        recognition.stop();
      } catch {
        // ignore stop errors
      }
    },
    abort: () => {
      stoppedManually = true;
      try {
        recognition.abort();
      } catch {
        // ignore abort errors
      }
    },
  };
}
