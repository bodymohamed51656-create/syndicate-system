import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import VoiceCallOverlay from "./assistant/VoiceCallOverlay";
import ModalDialog from "./ui/ModalDialog";
import FormattedAiText from "./ui/FormattedAiText";
import { useAuth } from "../context/AuthContext";
import {
  askSyndicateAssistant,
  fetchServicesContext,
  logAiInteraction,
  synthesizeArabicSpeech,
} from "../services/aiService";
import { stripMarkdownForCopy } from "../utils/formatAiText";
import { detectSensitivePii } from "../utils/piiGuard";
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  playBase64Audio,
  prepareTextForSpeech,
  speakArabicText,
  startArabicSpeechRecognition,
  stopSpeaking,
  unlockSpeechPlayback,
} from "../utils/voiceChat";

const SCOPES = [
  {
    id: "engineering",
    shortLabel: "الهندسة والتخصصات",
    label: "الهندسة والأقسام والتخصصات",
    icon: "engineering",
    quickPrompts: [
      "ما الفرق بين تخصصات الهندسة المدنية والمعمارية؟",
      "ما أهم المهارات والبرامج لمهندس الكهرباء أو الميكانيكا؟",
      "كيف أبدأ مساري المهني في البرمجة أو الـ BIM؟",
    ],
    links: [
      { tag: "المكتبة", title: "المكتبة والأكواد الهندسية", to: "/engineer/library", icon: "arrow_back" },
      { tag: "الرواتب", title: "دليل الرواتب المهنية", to: "/engineer/salaries", icon: "arrow_back" },
    ],
  },
  {
    id: "services",
    shortLabel: "خدمات النقابة",
    label: "خدمات النقابة واللجان",
    icon: "groups",
    quickPrompts: [
      "ما الأوراق المطلوبة لشهادة الإشراف الهندسي؟",
      "كيف أستخرج شهادة قيد من البوابة؟",
      "ما خطوات حجز موعد بالخزينة؟",
    ],
    links: [
      { tag: "الخدمات", title: "تقديم طلب جديد", to: "/engineer/new", icon: "arrow_back" },
      { tag: "المتابعة", title: "طلباتي وحالتها", to: "/engineer/requests", icon: "arrow_back" },
    ],
  },
  {
    id: "offers",
    shortLabel: "العروض والرحلات",
    label: "العروض والرحلات والوظائف",
    icon: "local_offer",
    quickPrompts: [
      "ما العروض والخصومات المتاحة حالياً للمهندسين؟",
      "هل توجد رحلات أو فعاليات معلنة من النقابة؟",
      "ما الوظائف وفرص التدريب المتاحة حالياً؟",
    ],
    links: [
      { tag: "العروض", title: "العروض والخصومات", to: "/engineer/offers", icon: "arrow_back" },
      { tag: "الأخبار", title: "الأخبار والرحلات", to: "/engineer/news", icon: "arrow_back" },
    ],
  },
  {
    id: "library",
    shortLabel: "المكتبة والأكواد",
    label: "المكتبة والأكواد الهندسية",
    icon: "menu_book",
    quickPrompts: [
      "ما أبرز الأكواد المصرية في الهندسة المدنية؟",
      "اشرح لي أساسيات استخدام نمذجة معلومات البناء BIM",
      "كيف أتحقق من الشهادة برمز QR؟",
    ],
    links: [
      { tag: "المكتبة", title: "المكتبة الهندسية الرقمية", to: "/engineer/library", icon: "arrow_back" },
      { tag: "الفرص", title: "الوظائف والتدريب", to: "/engineer/opportunities", icon: "arrow_back" },
    ],
  },
  {
    id: "education",
    shortLabel: "التعليم",
    label: "الخدمات التعليمية للأبناء",
    icon: "school",
    quickPrompts: [
      "ما الخدمات التعليمية المتاحة لأبناء المهندسين؟",
      "كيف أستخدم الاختبارات التدريبية الذكية؟",
      "كيف أرسل مقترحاً للجنة التعليمية؟",
    ],
    links: [
      { tag: "التعليم", title: "الخدمات التعليمية", to: "/engineer/education", icon: "arrow_back" },
      { tag: "التواصل", title: "الشكاوى والمقترحات", to: "/engineer/complaints", icon: "arrow_back" },
    ],
  },
];

const STARTER_CARDS = [
  {
    scopeId: "engineering",
    icon: "engineering",
    title: "الأقسام والتخصصات الهندسية",
    description: "الفرق بين التخصصات، أهم البرامج الهندسية، وخارطة التطوير المهني والـ BIM",
    prompt: "ما الفرق بين أهم التخصصات الهندسية وما أبرز البرامج المطلوبة لسوق العمل؟",
  },
  {
    scopeId: "services",
    icon: "post_add",
    title: "خدمات النقابة والأوراق المطلوبة",
    description: "خطوات استخراج شهادة القيد، شهادة الإشراف، حجز الرحلات والإسكان، ومواعيد الخزينة",
    prompt: "ما الأوراق والخطوات المطلوبة لاستخراج شهادة قيد أو حجز رحلة من النقابة؟",
  },
  {
    scopeId: "offers",
    icon: "local_offer",
    title: "العروض والرحلات والفعاليات",
    description: "خصومات المستشفيات والمعامل المعتمدة، والرحلات والوظائف وفرص التدريب",
    prompt: "ما أبرز العروض الطبية والرحلات والوظائف المتاحة حالياً لمهندسي البحيرة؟",
  },
  {
    scopeId: "library",
    icon: "menu_book",
    title: "الأكواد الهندسية والخدمات التعليمية",
    description: "شرح مفاهيم ECP 203، المكتبة الهندسية الرقمية، ومراجعات أبناء المهندسين",
    prompt: "ما أبرز الأكواد الهندسية المتاحة في المكتبة وكيف أستفيد من الخدمات التعليمية؟",
  },
];

const MAX_THREADS = 5;
const MAX_MESSAGES_PER_THREAD = 20;

function formatRelativeTime(timestamp) {
  if (!timestamp) return "الآن";
  const diffMinutes = Math.floor((Date.now() - timestamp) / 60000);
  if (diffMinutes < 1) return "الآن";
  if (diffMinutes < 60) return `منذ ${diffMinutes} د`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `منذ ${diffHours} س`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "أمس";
  return `منذ ${diffDays} يوم`;
}

function getStorageKey(uid) {
  return `naqibi_assistant_threads_${uid || "guest"}`;
}

function loadThreadsFromStorage(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function nowMs() {
  return Date.now();
}

function makeMessageId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export default function SyndicateAssistant() {
  const { user, profile } = useAuth();
  const storageKey = getStorageKey(user?.uid);

  const [scopeId, setScopeId] = useState(SCOPES[0].id);
  const [threadId, setThreadId] = useState(() => makeMessageId("t"));
  const [threadsState, setThreadsState] = useState(() => ({
    key: storageKey,
    items: loadThreadsFromStorage(storageKey),
  }));
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [servicesContext, setServicesContext] = useState("");
  const [loadingContext, setLoadingContext] = useState(true);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [copiedId, setCopiedId] = useState("");
  const [speakingMsgId, setSpeakingMsgId] = useState("");
  const [loadingAudioMsgId, setLoadingAudioMsgId] = useState("");
  const [inlineListening, setInlineListening] = useState(false);

  // Interactive Live Voice Call state
  const [voiceCallOpen, setVoiceCallOpen] = useState(false);
  const [voicePhase, setVoicePhase] = useState("idle");
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [voiceError, setVoiceError] = useState("");

  const speechRecSupported = isSpeechRecognitionSupported();
  const audioPlaybackSupported = typeof Audio !== "undefined" || isSpeechSynthesisSupported();

  const listRef = useRef(null);
  const textareaRef = useRef(null);
  const activeThreadIdRef = useRef(threadId);
  const copyTimerRef = useRef(null);
  const recognizerRef = useRef(null);
  const inlineRecognizerRef = useRef(null);
  const ttsAbortRef = useRef(null);
  const reopenTimerRef = useRef(null);
  const voiceCallOpenRef = useRef(false);
  const voiceMutedRef = useRef(false);
  const sendMessageRef = useRef(null);
  const startCallListeningRef = useRef(null);

  const stopAllAudio = useCallback(() => {
    ttsAbortRef.current?.abort();
    ttsAbortRef.current = null;
    stopSpeaking();
    setLoadingAudioMsgId("");
    setSpeakingMsgId("");
  }, []);

  useEffect(() => {
    activeThreadIdRef.current = threadId;
  }, [threadId]);

  useEffect(() => {
    voiceMutedRef.current = voiceMuted;
  }, [voiceMuted]);

  useEffect(() => {
    return () => {
      voiceCallOpenRef.current = false;
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (reopenTimerRef.current) clearTimeout(reopenTimerRef.current);
      recognizerRef.current?.abort();
      inlineRecognizerRef.current?.abort();
      ttsAbortRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  const speakNaturally = useCallback(
    async (rawText, { onLoading, onStart, onEnd, onError, checkActive } = {}) => {
      const cleaned = prepareTextForSpeech(rawText);
      if (!cleaned) {
        onEnd?.();
        return;
      }

      stopAllAudio();
      onLoading?.();
      const abortCtrl = new AbortController();
      ttsAbortRef.current = abortCtrl;

      try {
        const audio = await synthesizeArabicSpeech({
          text: cleaned,
          voiceName: "Orus",
          signal: abortCtrl.signal,
        });
        if (abortCtrl.signal.aborted || (checkActive && !checkActive())) return;
        ttsAbortRef.current = null;

        playBase64Audio({
          audioBase64: audio.audioBase64,
          mimeType: audio.mimeType,
          onStart,
          onEnd,
          onError,
        });
      } catch (err) {
        if (abortCtrl.signal.aborted || err?.name === "AbortError") return;
        if (checkActive && !checkActive()) return;
        ttsAbortRef.current = null;

        // Graceful fallback to browser TTS only if Neural TTS is temporarily unavailable
        if (isSpeechSynthesisSupported()) {
          speakArabicText(cleaned, { onStart, onEnd, onError });
        } else {
          onError?.(err?.message || "تعذر تشغيل الصوت حالياً.");
          onEnd?.();
        }
      }
    },
    [stopAllAudio]
  );

  const threads =
    threadsState.key === storageKey ? threadsState.items : loadThreadsFromStorage(storageKey);

  const activeScope = SCOPES.find((s) => s.id === scopeId) || SCOPES[0];

  // تحميل دليل الخدمات من Firebase
  useEffect(() => {
    let active = true;
    (async () => {
      const ctx = await fetchServicesContext();
      if (active) {
        setServicesContext(ctx);
        setLoadingContext(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // التمرير التلقائي لآخر رسالة
  useEffect(() => {
    if (listRef.current && messages.length > 0) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const updateThreads = (updater) => {
    setThreadsState((prev) => {
      const base = prev.key === storageKey ? prev.items : loadThreadsFromStorage(storageKey);
      const next = updater(base);
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return { key: storageKey, items: next };
    });
  };

  const persistThread = (id, scopeObj, updatedMessages) => {
    const cleanMessages = updatedMessages
      .filter((m) => !m.failed && !m.isStaticWelcome)
      .slice(-MAX_MESSAGES_PER_THREAD);
    const firstUserMsg = cleanMessages.find((m) => m.role === "user");
    if (!firstUserMsg) return;

    const title =
      firstUserMsg.text.length > 46
        ? `${firstUserMsg.text.slice(0, 46)}...`
        : firstUserMsg.text;

    const record = {
      id,
      title,
      scopeId: scopeObj.id,
      scopeLabel: scopeObj.shortLabel || scopeObj.label,
      updatedAt: nowMs(),
      messages: cleanMessages,
    };

    updateThreads((prev) => [record, ...prev.filter((t) => t.id !== id)].slice(0, MAX_THREADS));
  };

  const sendMessage = async (rawText, overrideScopeId = null, options = {}) => {
    const text = String(rawText || "").trim();
    if (!text || sending) return { ok: false, error: "" };

    const piiCheck = detectSensitivePii(text);
    if (piiCheck.hasPii) {
      setError(piiCheck.reason);
      return { ok: false, error: piiCheck.reason };
    }

    const effectiveScope =
      (overrideScopeId && SCOPES.find((s) => s.id === overrideScopeId)) || activeScope;
    if (overrideScopeId && effectiveScope.id !== scopeId) {
      setScopeId(effectiveScope.id);
    }

    const currentThreadId = threadId;
    const isVoiceTurn = Boolean(options?.voiceMode);

    setError("");
    setInput("");

    const historyForApi = messages
      .filter(
        (m) =>
          !m.isStaticWelcome &&
          !m.failed &&
          (m.role === "user" || m.role === "model")
      )
      .slice(-8)
      .map((m) => ({ role: m.role, text: m.text }));

    const userMsgId = makeMessageId("u");
    const userMsg = { id: userMsgId, role: "user", text };
    const nextWithUser = [...messages, userMsg];

    setMessages(nextWithUser);
    setSending(true);

    try {
      const contextWithScope = servicesContext
        ? `نطاق البحث المختار من المهندس: ${effectiveScope.label}\n\n${servicesContext}`
        : `نطاق البحث المختار من المهندس: ${effectiveScope.label}`;

      const { reply } = await askSyndicateAssistant({
        message: text,
        history: historyForApi,
        servicesContext: contextWithScope,
        voiceMode: isVoiceTurn,
      });

      const modelMsg = {
        id: makeMessageId("m"),
        role: "model",
        text: reply,
        scopeId: effectiveScope.id,
      };

      const nextWithReply = [...nextWithUser, modelMsg];

      if (activeThreadIdRef.current === currentThreadId) {
        setMessages(nextWithReply);
      }

      persistThread(currentThreadId, effectiveScope, nextWithReply);

      if (user?.uid) {
        logAiInteraction({
          engineerId: user.uid,
          moduleType: "assistant",
          queryInput: text,
          aiResponse: reply,
          division: profile?.division || "",
          meta: { scope: effectiveScope.id, voiceMode: isVoiceTurn },
        });
      }

      return { ok: true, reply, msgId: modelMsg.id };
    } catch (err) {
      const errMsg = err?.message || "تعذر الاتصال بالمساعد الذكي حالياً.";
      if (activeThreadIdRef.current === currentThreadId) {
        setMessages((prev) =>
          prev.map((m) => (m.id === userMsgId ? { ...m, failed: true } : m))
        );
        setError(errMsg);
      }
      return { ok: false, error: errMsg };
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    sendMessageRef.current = sendMessage;
  });

  const startCallListening = useCallback(() => {
    if (!voiceCallOpenRef.current) return;
    if (reopenTimerRef.current) {
      clearTimeout(reopenTimerRef.current);
      reopenTimerRef.current = null;
    }

    stopAllAudio();
    recognizerRef.current?.abort();
    setVoiceError("");

    let committed = false;

    const controller = startArabicSpeechRecognition({
      lang: "ar-EG",
      onStart: () => {
        if (!voiceCallOpenRef.current) return;
        setVoicePhase("listening");
      },
      onFinal: async (spokenText) => {
        if (!voiceCallOpenRef.current || !spokenText) return;
        committed = true;
        recognizerRef.current = null;
        setVoicePhase("thinking");

        const result = await sendMessageRef.current?.(spokenText, null, { voiceMode: true });
        if (!voiceCallOpenRef.current) return;

        if (!result?.ok || !result?.reply) {
          setVoiceError(result?.error || "تعذر الحصول على رد، حاول مرة أخرى.");
          setVoicePhase("idle");
          return;
        }

        if (!voiceMutedRef.current && audioPlaybackSupported) {
          await speakNaturally(result.reply, {
            checkActive: () => voiceCallOpenRef.current && !voiceMutedRef.current,
            onStart: () => {
              if (voiceCallOpenRef.current) setVoicePhase("speaking");
            },
            onEnd: () => {
              if (!voiceCallOpenRef.current) return;
              setVoicePhase("idle");
              reopenTimerRef.current = setTimeout(() => {
                if (voiceCallOpenRef.current) {
                  startCallListeningRef.current?.();
                }
              }, 450);
            },
            onError: (msg) => {
              if (voiceCallOpenRef.current) {
                setVoiceError(msg);
                setVoicePhase("idle");
              }
            },
          });
        } else {
          setVoicePhase("idle");
        }
      },
      onEnd: () => {
        recognizerRef.current = null;
        if (!committed && voiceCallOpenRef.current) {
          setVoicePhase((prev) => (prev === "listening" ? "idle" : prev));
        }
      },
      onError: (msg) => {
        if (!voiceCallOpenRef.current) return;
        setVoiceError(msg);
        setVoicePhase("idle");
      },
    });

    recognizerRef.current = controller;
  }, [audioPlaybackSupported, speakNaturally, stopAllAudio]);

  useEffect(() => {
    startCallListeningRef.current = startCallListening;
  }, [startCallListening]);

  const openVoiceCall = () => {
    unlockSpeechPlayback();
    inlineRecognizerRef.current?.abort();
    setInlineListening(false);
    stopAllAudio();
    setVoiceError("");
    voiceCallOpenRef.current = true;
    setVoiceCallOpen(true);

    if (!speechRecSupported) {
      setVoicePhase("idle");
      setVoiceError("المحادثة الصوتية تتطلب متصفح Chrome أو Edge أو Safari حديث.");
      return;
    }

    startCallListening();
  };

  const closeVoiceCall = useCallback(() => {
    voiceCallOpenRef.current = false;
    if (reopenTimerRef.current) {
      clearTimeout(reopenTimerRef.current);
      reopenTimerRef.current = null;
    }
    recognizerRef.current?.abort();
    recognizerRef.current = null;
    stopAllAudio();
    setVoicePhase("idle");
    setVoiceCallOpen(false);
  }, [stopAllAudio]);

  const handleVoicePrimaryAction = () => {
    unlockSpeechPlayback();
    if (voicePhase === "listening") {
      recognizerRef.current?.stopAndCommit();
      return;
    }
    if (voicePhase === "speaking") {
      stopAllAudio();
      startCallListening();
      return;
    }
    if (voicePhase === "idle") {
      startCallListening();
    }
  };

  const handleToggleVoiceMute = () => {
    setVoiceMuted((prev) => {
      const next = !prev;
      if (next && voicePhase === "speaking") {
        stopAllAudio();
        setVoicePhase("idle");
      }
      return next;
    });
  };

  const handleToggleInlineMic = () => {
    if (!speechRecSupported || sending) return;
    if (inlineListening) {
      inlineRecognizerRef.current?.stopAndCommit();
      return;
    }

    stopAllAudio();
    setError("");
    const baseInput = input.trim();

    const controller = startArabicSpeechRecognition({
      lang: "ar-EG",
      onStart: () => setInlineListening(true),
      onInterim: (preview) => {
        setInput(baseInput ? `${baseInput} ${preview}` : preview);
      },
      onFinal: (spokenText) => {
        setInput(baseInput ? `${baseInput} ${spokenText}` : spokenText);
        textareaRef.current?.focus();
      },
      onEnd: () => {
        inlineRecognizerRef.current = null;
        setInlineListening(false);
      },
      onError: (msg) => {
        setError(msg);
        setInlineListening(false);
      },
    });
    inlineRecognizerRef.current = controller;
  };

  const handleToggleReadMessage = async (msg) => {
    if (!audioPlaybackSupported) return;
    if (speakingMsgId === msg.id || loadingAudioMsgId === msg.id) {
      stopAllAudio();
      return;
    }
    unlockSpeechPlayback();
    setError("");
    await speakNaturally(msg.text, {
      onLoading: () => setLoadingAudioMsgId(msg.id),
      onStart: () => {
        setLoadingAudioMsgId("");
        setSpeakingMsgId(msg.id);
      },
      onEnd: () => {
        setLoadingAudioMsgId((prev) => (prev === msg.id ? "" : prev));
        setSpeakingMsgId((prev) => (prev === msg.id ? "" : prev));
      },
      onError: (errMsg) => {
        setLoadingAudioMsgId("");
        setSpeakingMsgId("");
        setError(errMsg);
      },
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleTextareaKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !sending) {
        sendMessage(input);
      }
    }
  };

  const handleReset = () => {
    stopAllAudio();
    const newId = makeMessageId("t");
    setThreadId(newId);
    setMessages([]);
    setError("");
    setInput("");
    setHistoryOpen(false);
    textareaRef.current?.focus();
  };

  const handleLoadThread = (thread) => {
    if (!thread || sending) return;
    stopAllAudio();
    setThreadId(thread.id);
    if (thread.scopeId && SCOPES.some((s) => s.id === thread.scopeId)) {
      setScopeId(thread.scopeId);
    }
    const cleanLoaded = Array.isArray(thread.messages)
      ? thread.messages.filter((m) => !m.isStaticWelcome)
      : [];
    setMessages(cleanLoaded);
    setError("");
    setInput("");
    setHistoryOpen(false);
  };

  const handleDeleteThread = (e, targetId) => {
    e.stopPropagation();
    updateThreads((prev) => prev.filter((t) => t.id !== targetId));
    if (threadId === targetId) {
      handleReset();
    }
  };

  const handleCopyReply = async (msgId, text) => {
    try {
      await navigator.clipboard.writeText(stripMarkdownForCopy(text));
      setCopiedId(msgId);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(""), 2000);
    } catch {
      setCopiedId("");
    }
  };

  const isEmptyChat = messages.length === 0;

  return (
    <div
      dir="rtl"
      className="mx-auto flex h-[calc(100dvh-5.75rem-env(safe-area-inset-bottom,0px))] min-h-[420px] max-h-[860px] w-full max-w-4xl flex-col gap-3 font-body text-on-surface sm:h-[calc(100dvh-9.25rem)] sm:gap-gutter-md"
    >
      {/* Compact Top Control Bar: Voice Call + History + New Chat */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center sm:justify-end sm:gap-gutter-xs">
        {speechRecSupported && (
          <button
            type="button"
            onClick={openVoiceCall}
            disabled={sending}
            className="col-span-2 inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-primary/35 bg-primary-tint px-3 py-2 font-label text-label-md font-bold text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary disabled:opacity-50 sm:col-span-1 sm:min-h-9 sm:rounded-md sm:py-1.5"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              record_voice_over
            </span>
            <span>محادثة صوتية</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setHistoryOpen(true)}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 font-label text-label-md text-on-surface transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint sm:min-h-9 sm:rounded-md sm:py-1.5"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            history
          </span>
          <span>السجل</span>
          <span className="tabular-nums rounded-full bg-surface-container px-1.5 py-0.5 text-[11px] text-on-surface-variant">
            {threads.length}
          </span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          disabled={sending || isEmptyChat}
          className="inline-flex min-h-[42px] items-center justify-center gap-1.5 whitespace-nowrap rounded-xl bg-primary px-3 py-2 font-label text-label-md text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9 sm:rounded-md sm:px-3.5 sm:py-1.5"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            add_comment
          </span>
          <span>محادثة جديدة</span>
        </button>
      </div>

      {/* Centered Open Reading / Conversation Canvas */}
      <div
        ref={listRef}
        className="flex-1 overflow-y-auto px-1 py-gutter-xs"
      >
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col gap-gutter-lg">
          {isEmptyChat ? (
            <div className="my-auto flex flex-col items-center gap-gutter-lg py-gutter-md">
              {/* Centered Brand Emblem & Welcome */}
              <div className="flex flex-col items-center gap-gutter-sm text-center">
                <div className="flex h-14 w-14 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-on-primary-tint text-on-primary shadow-md">
                  <span className="material-symbols-outlined text-headline-lg" aria-hidden="true">
                    smart_toy
                  </span>
                </div>
                <h2 className="font-headline text-headline-md text-on-surface sm:text-headline-lg">
                  بماذا أساعدك اليوم يا هندسة؟
                </h2>
                <p className="max-w-xl font-body text-body-md leading-relaxed text-on-surface-variant">
                  اسألني عن أي تخصص أو كود أو مسار هندسي، أو عن خدمات نقابة المهندسين بالبحيرة،
                  العروض الطبية، الرحلات، الفعاليات، وفرص العمل.
                </p>
              </div>

              {/* 2x2 Starter Pillar Cards */}
              <div className="grid w-full grid-cols-1 gap-gutter-sm sm:grid-cols-2">
                {STARTER_CARDS.map((card) => (
                  <button
                    key={card.scopeId}
                    type="button"
                    disabled={sending}
                    onClick={() => sendMessage(card.prompt, card.scopeId)}
                    className="group flex items-start justify-between gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest p-gutter-md text-right transition-colors duration-state-change hover:border-primary hover:bg-surface-container-low/70 disabled:opacity-60"
                  >
                    <div className="flex min-w-0 items-start gap-gutter-sm">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-tint text-on-primary-tint">
                        <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                          {card.icon}
                        </span>
                      </span>
                      <div className="min-w-0">
                        <p className="font-title text-body-md font-bold text-on-surface group-hover:text-primary">
                          {card.title}
                        </p>
                        <p className="mt-0.5 font-body text-label-md leading-relaxed text-on-surface-variant">
                          {card.description}
                        </p>
                      </div>
                    </div>
                    <span
                      className="material-symbols-outlined mt-0.5 shrink-0 text-title-md text-primary"
                      aria-hidden="true"
                    >
                      arrow_back
                    </span>
                  </button>
                ))}
              </div>

              {/* Scope-specific Quick Prompts */}
              <div className="flex w-full flex-wrap items-center justify-center gap-gutter-xs">
                {activeScope.quickPrompts.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => sendMessage(q)}
                    className="rounded-full border border-outline-variant bg-surface-container-lowest px-3.5 py-1.5 font-label text-label-md text-on-surface-variant transition-colors duration-state-change hover:border-primary hover:bg-primary-tint hover:text-on-primary-tint disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Live Status & Privacy Indicator */}
              <div className="flex flex-wrap items-center justify-center gap-gutter-md font-label text-label-sm text-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 rounded-full ${
                      loadingContext ? "bg-outline" : "bg-secondary"
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {loadingContext ? "جارٍ الاتصال بدليل النقابة..." : "متصل بدليل النقابة الحي"}
                  </span>
                </span>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-lg py-gutter-sm">
              {messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <div key={msg.id} className="flex justify-start">
                      <div
                        className={`max-w-[85%] rounded-lg rounded-tr-sm bg-primary px-gutter-md py-3 text-on-primary sm:max-w-xl ${
                          msg.failed ? "opacity-65" : ""
                        }`}
                      >
                        <p className="whitespace-pre-wrap font-body text-[15px] leading-[1.85] text-on-primary">
                          {msg.text}
                        </p>
                      </div>
                    </div>
                  );
                }

                const msgScope = SCOPES.find((s) => s.id === msg.scopeId);
                const citationLinks = msgScope ? msgScope.links : [];
                const isCopied = copiedId === msg.id;

                return (
                  <article key={msg.id} className="flex items-start gap-0 sm:gap-gutter-sm">
                    <span className="mt-0.5 hidden h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-tint text-on-primary-tint sm:flex">
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        smart_toy
                      </span>
                    </span>
                    <div className="min-w-0 flex-1 rounded-2xl border border-outline-variant/80 bg-surface-container-lowest p-4 sm:rounded-lg sm:p-gutter-lg">
                      <div className="mb-2 flex items-center gap-2 border-b border-surface-container pb-2 sm:hidden">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary-tint text-on-primary-tint">
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            smart_toy
                          </span>
                        </span>
                        <span className="font-title text-xs font-bold text-on-primary-tint">
                          نقيبي الذكي
                        </span>
                      </div>
                      <FormattedAiText text={msg.text} />

                      {citationLinks.length > 0 && (
                        <div className="mt-gutter-md grid grid-cols-1 gap-gutter-xs sm:grid-cols-2">
                          {citationLinks.map((lnk) => (
                            <Link
                              key={lnk.to}
                              to={lnk.to}
                              className="flex items-center justify-between gap-gutter-sm rounded-md border border-outline-variant bg-surface px-gutter-md py-2 transition-colors duration-state-change hover:border-primary hover:bg-primary-tint/50"
                            >
                              <div className="min-w-0">
                                <span className="block font-label text-[11px] text-secondary">
                                  {lnk.tag}
                                </span>
                                <span className="block truncate font-label text-label-md text-on-surface">
                                  {lnk.title}
                                </span>
                              </div>
                              <span
                                className="material-symbols-outlined shrink-0 text-title-md text-primary"
                                aria-hidden="true"
                              >
                                {lnk.icon}
                              </span>
                            </Link>
                          ))}
                        </div>
                      )}

                      <div className="mt-gutter-md flex items-center justify-end gap-2 border-t border-surface-container pt-gutter-sm">
                        {audioPlaybackSupported && (
                          <button
                            type="button"
                            onClick={() => handleToggleReadMessage(msg)}
                            className={`inline-flex items-center gap-1 rounded px-2 py-1 font-label text-label-sm transition-colors ${
                              speakingMsgId === msg.id || loadingAudioMsgId === msg.id
                                ? "bg-secondary-container text-on-secondary-container"
                                : "text-primary hover:bg-primary-tint"
                            }`}
                          >
                            <span
                              className={`material-symbols-outlined text-[15px] ${
                                loadingAudioMsgId === msg.id ? "animate-spin" : ""
                              }`}
                              aria-hidden="true"
                            >
                              {loadingAudioMsgId === msg.id
                                ? "progress_activity"
                                : speakingMsgId === msg.id
                                ? "stop_circle"
                                : "volume_up"}
                            </span>
                            <span>
                              {loadingAudioMsgId === msg.id
                                ? "جارٍ تجهيز الصوت..."
                                : speakingMsgId === msg.id
                                ? "إيقاف الصوت"
                                : "استماع"}
                            </span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyReply(msg.id, msg.text)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 font-label text-label-sm text-primary transition-colors hover:bg-primary-tint"
                        >
                          <span className="material-symbols-outlined text-[15px]" aria-hidden="true">
                            {isCopied ? "check" : "content_copy"}
                          </span>
                          <span>{isCopied ? "تم النسخ" : "نسخ الإجابة"}</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}

              {sending && (
                <div className="flex items-start gap-gutter-sm">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-tint text-on-primary-tint">
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      smart_toy
                    </span>
                  </span>
                  <div className="inline-flex items-center gap-gutter-sm rounded-lg border border-outline-variant bg-surface-container-lowest px-gutter-md py-3">
                    <span
                      className="material-symbols-outlined animate-spin text-title-md text-primary"
                      aria-hidden="true"
                    >
                      progress_activity
                    </span>
                    <span className="font-body text-body-md text-on-surface-variant">
                      جارٍ البحث وإعداد الإجابة...
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-center gap-gutter-sm rounded-lg border border-error bg-error-container p-gutter-md text-on-error-container"
            >
              <span className="material-symbols-outlined shrink-0 text-title-md" aria-hidden="true">
                error
              </span>
              <span className="font-body text-body-md">{error}</span>
            </div>
          )}
        </div>
      </div>

      {/* Elevated Floating Composer Dock */}
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex w-full max-w-3xl shrink-0 flex-col gap-1.5 rounded-2xl border border-outline-variant bg-surface-container-lowest p-3 shadow-md transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15 sm:gap-gutter-xs sm:rounded-xl sm:p-gutter-md"
      >
        <textarea
          ref={textareaRef}
          rows={2}
          maxLength={2000}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleTextareaKeyDown}
          aria-label="اكتب سؤالك للمساعد الذكي"
          placeholder="اكتب سؤالك هنا — مثال: ما أهم البرامج لمهندس الكهرباء، أو ما الأوراق المطلوبة لشهادة القيد؟"
          className="w-full resize-none border-0 bg-transparent font-body text-body-md leading-relaxed text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:ring-0"
        />

        <div className="flex items-center justify-end gap-2 border-t border-surface-container pt-gutter-sm">
          {speechRecSupported && (
              <button
                type="button"
                disabled={sending}
                onClick={handleToggleInlineMic}
                aria-label={inlineListening ? "إيقاف التسجيل الصوتي" : "إملاء سؤالك بالصوت"}
                title={inlineListening ? "إيقاف التسجيل الصوتي" : "إملاء بالصوت"}
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border transition-colors disabled:opacity-50 ${
                  inlineListening
                    ? "border-error bg-error text-on-error animate-pulse"
                    : "border-outline-variant bg-surface text-primary hover:border-primary hover:bg-primary-tint"
                }`}
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  {inlineListening ? "stop" : "mic"}
                </span>
              </button>
            )}

            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md bg-primary px-gutter-lg py-2 font-label text-label-lg text-on-primary transition-colors duration-state-change hover:bg-primary-container disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>إرسال</span>
              <span
                className="material-symbols-outlined -scale-x-100 text-title-md"
                aria-hidden="true"
              >
                send
              </span>
            </button>
        </div>
      </form>

      {/* Interactive Live Two-Way Voice Call Overlay */}
      <VoiceCallOverlay
        open={voiceCallOpen}
        phase={voicePhase}
        muted={voiceMuted}
        scopeLabel="المساعد الصوتي والنقابي بالبحيرة"
        error={voiceError}
        onPrimaryMicAction={handleVoicePrimaryAction}
        onToggleMute={handleToggleVoiceMute}
        onClose={closeVoiceCall}
      />

      {/* Saved Conversations History Modal */}
      <ModalDialog
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title="سجل المحادثات المحفوظة"
        subtitle={`آخر ${MAX_THREADS} محادثات محفوظة لسرعة الرجوع إليها`}
        size="md"
        footer={
          <div className="flex w-full items-center justify-between gap-gutter-sm">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary-tint px-4 py-2 font-label text-label-md text-on-primary-tint hover:bg-primary hover:text-on-primary"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add_comment
              </span>
              <span>محادثة جديدة</span>
            </button>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="rounded-md border border-outline-variant bg-surface-container-lowest px-4 py-2 font-label text-label-md text-on-surface hover:bg-surface-container-low"
            >
              إغلاق
            </button>
          </div>
        }
      >
        {threads.length === 0 ? (
          <div className="flex flex-col items-center gap-gutter-sm rounded-lg border border-dashed border-outline-variant bg-surface-container-low/50 py-gutter-xl text-center">
            <span className="material-symbols-outlined text-headline-md text-outline" aria-hidden="true">
              forum
            </span>
            <p className="font-title text-title-md text-on-surface">لا توجد محادثات محفوظة بعد</p>
            <p className="font-body text-label-md text-on-surface-variant">
              ستظهر محادثاتك تلقائياً هنا بمجرد إرسال أول سؤال لـ «نقيبي الذكي».
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-gutter-xs">
            {threads.map((thread) => {
              const isCurrent = thread.id === threadId;
              return (
                <li key={thread.id}>
                  <div
                    className={`flex items-center gap-gutter-xs rounded-lg border px-gutter-md py-2 transition-colors ${
                      isCurrent
                        ? "border-primary bg-primary-tint/50"
                        : "border-outline-variant bg-surface hover:border-primary/50 hover:bg-surface-container-low"
                    }`}
                  >
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => handleLoadThread(thread)}
                      className="flex min-w-0 flex-1 flex-col gap-0.5 py-1 text-right disabled:opacity-60"
                    >
                      <span className="truncate font-title text-body-md font-bold text-on-surface">
                        {thread.title}
                      </span>
                      <span className="flex items-center gap-gutter-xs font-label text-label-sm text-on-surface-variant">
                        <span className="truncate">{thread.scopeLabel || "عام"}</span>
                        <span aria-hidden="true">•</span>
                        <span className="shrink-0">{formatRelativeTime(thread.updatedAt)}</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={sending}
                      onClick={(e) => handleDeleteThread(e, thread.id)}
                      aria-label={`حذف محادثة ${thread.title}`}
                      title="حذف المحادثة"
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-error-container hover:text-on-error-container disabled:opacity-40"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        delete
                      </span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </ModalDialog>
    </div>
  );
}
