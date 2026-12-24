import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  askSyndicateAssistant,
  fetchServicesContext,
  logAiInteraction,
} from "../services/aiService";
import { detectSensitivePii } from "../utils/piiGuard";

const SCOPES = [
  {
    id: "engineering",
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
    label: "خدمات النقابة واللجان",
    icon: "groups",
    quickPrompts: [
      "ما الأوراق المطلوبة لتجديد الاشتراك؟",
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

const WELCOME_MESSAGE = {
  id: "welcome",
  role: "model",
  isStaticWelcome: true,
  text: "أهلاً بك يا هندسة. يمكنك سؤالي عن أي موضوع هندسي عام (الأقسام والتخصصات الهندسية، البرامج، الأكواد، المسارات المهنية)، بجانب كل خدمات نقابة المهندسين بالبحيرة، الأوراق المطلوبة، العروض، الرحلات، الفعاليات، والوظائف. بماذا أبدأ؟",
};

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
  return `${prefix}-${Date.now()}`;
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
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [servicesContext, setServicesContext] = useState("");
  const [loadingContext, setLoadingContext] = useState(true);

  const listRef = useRef(null);
  const activeThreadIdRef = useRef(threadId);

  useEffect(() => {
    activeThreadIdRef.current = threadId;
  }, [threadId]);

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
    if (listRef.current) {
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
      .filter((m) => !m.failed)
      .slice(-MAX_MESSAGES_PER_THREAD);
    const firstUserMsg = cleanMessages.find((m) => m.role === "user");
    if (!firstUserMsg) return;

    const title =
      firstUserMsg.text.length > 42
        ? `${firstUserMsg.text.slice(0, 42)}...`
        : firstUserMsg.text;

    const record = {
      id,
      title,
      scopeId: scopeObj.id,
      scopeLabel: scopeObj.label,
      updatedAt: nowMs(),
      messages: cleanMessages,
    };

    updateThreads((prev) => [record, ...prev.filter((t) => t.id !== id)].slice(0, MAX_THREADS));
  };

  const sendMessage = async (rawText) => {
    const text = String(rawText || "").trim();
    if (!text || sending) return;

    const piiCheck = detectSensitivePii(text);
    if (piiCheck.hasPii) {
      setError(piiCheck.reason);
      return;
    }

    const currentThreadId = threadId;
    const currentScope = activeScope;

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
        ? `نطاق البحث المختار من المهندس: ${currentScope.label}\n\n${servicesContext}`
        : `نطاق البحث المختار من المهندس: ${currentScope.label}`;

      const { reply } = await askSyndicateAssistant({
        message: text,
        history: historyForApi,
        servicesContext: contextWithScope,
      });

      const modelMsg = {
        id: makeMessageId("m"),
        role: "model",
        text: reply,
        scopeId: currentScope.id,
      };

      const nextWithReply = [...nextWithUser, modelMsg];

      if (activeThreadIdRef.current === currentThreadId) {
        setMessages(nextWithReply);
      }

      persistThread(currentThreadId, currentScope, nextWithReply);

      if (user?.uid) {
        logAiInteraction({
          engineerId: user.uid,
          moduleType: "assistant",
          queryInput: text,
          aiResponse: reply,
          division: profile?.division || "",
          meta: { scope: currentScope.id },
        });
      }
    } catch (err) {
      if (activeThreadIdRef.current === currentThreadId) {
        setMessages((prev) =>
          prev.map((m) => (m.id === userMsgId ? { ...m, failed: true } : m))
        );
        setError(err?.message || "تعذر الاتصال بالمساعد الذكي حالياً.");
      }
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    sendMessage(input);
  };

  const handleReset = () => {
    const newId = makeMessageId("t");
    setThreadId(newId);
    setMessages([
      {
        ...WELCOME_MESSAGE,
        id: `welcome-${newId}`,
        text: "بدأت محادثة جديدة. اسألني عن أي تخصص أو موضوع هندسي، أو عن خدمات النقابة والعروض والرحلات والوظائف.",
      },
    ]);
    setError("");
    setInput("");
  };

  const handleLoadThread = (thread) => {
    if (!thread || sending) return;
    setThreadId(thread.id);
    if (thread.scopeId && SCOPES.some((s) => s.id === thread.scopeId)) {
      setScopeId(thread.scopeId);
    }
    setMessages(
      Array.isArray(thread.messages) && thread.messages.length > 0
        ? thread.messages
        : [WELCOME_MESSAGE]
    );
    setError("");
    setInput("");
  };

  const handleDeleteThread = (e, targetId) => {
    e.stopPropagation();
    updateThreads((prev) => prev.filter((t) => t.id !== targetId));
    if (threadId === targetId) {
      handleReset();
    }
  };

  const isEmptyChat = messages.length <= 1;

  return (
    <div
      dir="rtl"
      className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start font-body text-on-surface"
    >
      {/* Assistant Sidebar: Scopes, Saved Threads & Privacy (4 cols) */}
      <aside className="order-2 lg:order-1 lg:col-span-4 flex flex-col gap-gutter-md">
        {/* Scope Selector Card */}
        <section
          aria-label="نطاق المساعد الذكي"
          className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm"
        >
          <div className="mb-gutter-md flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-title-md text-on-surface">
              اختر نطاق الاستفسار
            </h2>
            <p className="font-body text-body-md text-on-surface-variant">
              تتكيف الاقتراحات والروابط المرفقة تلقائياً حسب اختيارك.
            </p>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            {SCOPES.map((scope) => {
              const active = scope.id === scopeId;
              return (
                <button
                  key={scope.id}
                  type="button"
                  onClick={() => setScopeId(scope.id)}
                  className={`flex items-center gap-gutter-sm rounded-lg border px-gutter-md py-gutter-sm text-right transition-colors duration-state-change ${
                    active
                      ? "border-primary bg-primary-tint text-on-primary-tint"
                      : "border-outline-variant/70 bg-surface-container-low/40 text-on-surface hover:border-primary/50 hover:bg-surface-container-low"
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${
                      active
                        ? "bg-primary text-on-primary"
                        : "bg-surface-container-lowest text-on-surface-variant border border-outline-variant/70"
                    }`}
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      {scope.icon}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1 truncate font-label text-label-lg">
                    {scope.label}
                  </span>
                  {active && (
                    <span className="material-symbols-outlined shrink-0 text-title-md text-primary" aria-hidden="true">
                      check_circle
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Recent Threads Card */}
        <section
          aria-label="المحادثات المحفوظة"
          className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm"
        >
          <div className="mb-gutter-md flex items-center justify-between gap-gutter-sm">
            <h2 className="font-headline text-title-md text-on-surface">
              المحادثات الأخيرة
            </h2>
            <span className="tabular-nums rounded-full bg-surface-container px-gutter-sm py-0.5 font-label text-label-sm text-on-surface-variant">
              {threads.length}/{MAX_THREADS}
            </span>
          </div>

          {threads.length === 0 ? (
            <p className="rounded-md border border-dashed border-outline-variant bg-surface-container-low/50 p-gutter-md text-center font-body text-body-md text-on-surface-variant">
              تُحفظ آخر {MAX_THREADS} محادثات محلياً على جهازك لسهولة الرجوع إليها.
            </p>
          ) : (
            <ul className="flex flex-col gap-gutter-xs">
              {threads.map((thread) => {
                const isCurrent = thread.id === threadId;
                return (
                  <li key={thread.id}>
                    <div
                      className={`group flex items-center gap-gutter-xs rounded-lg border px-gutter-sm py-gutter-xs transition-colors duration-state-change ${
                        isCurrent
                          ? "border-primary bg-primary-tint/60"
                          : "border-outline-variant/70 bg-surface-container-low/30 hover:border-primary/40 hover:bg-surface-container-low"
                      }`}
                    >
                      <button
                        type="button"
                        disabled={sending}
                        onClick={() => handleLoadThread(thread)}
                        className="flex min-w-0 flex-1 flex-col gap-0.5 py-1 text-right disabled:opacity-60"
                      >
                        <span className="truncate font-label text-label-lg text-on-surface">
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
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-on-surface-variant transition-colors duration-state-change hover:bg-error-container hover:text-on-error-container disabled:opacity-40"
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
        </section>

        {/* Responsible AI & Privacy Card */}
        <section
          aria-label="إرشادات الخصوصية والاستخدام المسؤول"
          className="rounded-xl border border-secondary/25 bg-secondary-container/35 p-gutter-md"
        >
          <div className="flex items-start gap-gutter-sm">
            <span
              className="material-symbols-outlined mt-0.5 shrink-0 text-title-lg text-secondary"
              aria-hidden="true"
            >
              shield
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-title text-label-lg text-on-secondary-container">
                الخصوصية والاستخدام المسؤول
              </p>
              <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                الإجابات استرشادية فقط وتعتمد على دليل خدمات النقابة. يُرجى{" "}
                <strong className="font-semibold text-on-surface">
                  عدم إدخال الرقم القومي أو كلمات المرور
                </strong>{" "}
                أو أي بيانات شخصية حساسة داخل المحادثة.
              </p>
            </div>
          </div>
        </section>
      </aside>

      {/* Main Chat Thread & Composer (8 cols) */}
      <section className="order-1 lg:order-2 lg:col-span-8 rounded-xl bg-surface-container-lowest border border-outline-variant shadow-sm flex flex-col h-[calc(100vh-10rem)] min-h-[600px] max-h-[760px]">
        {/* Chat Header */}
        <div className="p-gutter-lg border-b border-outline-variant flex flex-wrap items-center justify-between gap-gutter-md shrink-0">
          <div className="flex items-center gap-gutter-md min-w-0">
            <div className="w-11 h-11 rounded-full bg-secondary text-on-secondary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-headline-md" aria-hidden="true">
                smart_toy
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <h2 className="font-title text-title-lg text-on-surface truncate">
                المساعد الذكي لنقابة المهندسين بالبحيرة
              </h2>
              <div className="flex items-center gap-gutter-xs">
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    loadingContext ? "bg-outline" : "bg-secondary"
                  }`}
                  aria-hidden="true"
                />
                <span className="font-label text-label-md text-secondary truncate">
                  {loadingContext ? "جارٍ الاتصال بدليل الخدمات..." : "متصل"} • النطاق:{" "}
                  {activeScope.label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-gutter-sm shrink-0">
            <span className="hidden sm:inline-block font-mono text-mono-md px-gutter-sm py-gutter-xs rounded bg-surface-container text-on-surface-variant">
              AI • Context v1.0
            </span>
            <button
              type="button"
              onClick={handleReset}
              disabled={sending || isEmptyChat}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-md py-gutter-sm min-h-10 rounded bg-primary text-on-primary font-label text-label-lg transition-colors duration-state-change hover:bg-primary-container disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                add_comment
              </span>
              <span>محادثة جديدة</span>
            </button>
          </div>
        </div>

        {/* Messages Thread */}
        <div
          ref={listRef}
          className="flex-1 p-gutter-lg flex flex-col gap-gutter-lg overflow-y-auto"
        >
          {messages.map((msg) => {
            if (msg.role === "user") {
              return (
                <div key={msg.id} className="flex items-start justify-end gap-gutter-md">
                  <div
                    className={`max-w-xl p-gutter-md rounded-md bg-primary text-on-primary ${
                      msg.failed ? "opacity-70" : ""
                    }`}
                  >
                    <p className="font-body text-body-md text-on-primary whitespace-pre-wrap">
                      {msg.text}
                    </p>
                  </div>
                </div>
              );
            }

            const msgScope = SCOPES.find((s) => s.id === msg.scopeId);
            const citationLinks = !msg.isStaticWelcome && msgScope ? msgScope.links : [];

            return (
              <div key={msg.id} className="flex items-start gap-gutter-md max-w-2xl">
                <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    smart_toy
                  </span>
                </div>
                <div className="p-gutter-md sm:p-gutter-lg rounded-md bg-surface-container-low border border-outline-variant flex flex-col gap-gutter-md min-w-0">
                  <p className="font-body text-body-md text-on-surface whitespace-pre-wrap leading-relaxed">
                    {msg.text}
                  </p>

                  {citationLinks.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
                      {citationLinks.map((lnk) => (
                        <Link
                          key={lnk.to}
                          to={lnk.to}
                          className="p-gutter-sm rounded bg-surface-container-lowest border border-outline-variant hover:border-primary flex items-center justify-between gap-gutter-sm transition-colors duration-state-change"
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="font-label text-label-md text-secondary">
                              {lnk.tag}
                            </span>
                            <span className="font-label text-label-lg text-on-surface truncate">
                              {lnk.title}
                            </span>
                          </div>
                          <span
                            className="material-symbols-outlined text-primary text-title-md shrink-0"
                            aria-hidden="true"
                          >
                            {lnk.icon}
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}

                  {!msg.isStaticWelcome && (
                    <span className="font-label text-label-md text-on-surface-variant">
                      إجابة استرشادية • يُرجى التحقق من القسم المختص بالنقابة
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* Loading Bubble */}
          {sending && (
            <div className="flex items-start gap-gutter-md max-w-2xl">
              <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  smart_toy
                </span>
              </div>
              <div className="p-gutter-md rounded-md bg-surface-container-low border border-outline-variant inline-flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-primary text-title-md animate-spin"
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

          {/* Error Banner */}
          {error && (
            <div
              role="alert"
              className="p-gutter-md rounded-md bg-error-container border border-error text-on-error-container flex items-center gap-gutter-sm"
            >
              <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">
                error
              </span>
              <span className="font-body text-body-md">{error}</span>
            </div>
          )}
        </div>

        {/* Quick Prompts + Composer Footer */}
        <div className="p-gutter-lg border-t border-outline-variant bg-surface-container-low flex flex-col gap-gutter-md rounded-b-lg shrink-0">
          <div className="flex flex-wrap items-center gap-gutter-xs">
            <span className="font-label text-label-md text-on-surface-variant ml-gutter-xs">
              أسئلة مقترحة:
            </span>
            {activeScope.quickPrompts.map((q) => (
              <button
                key={q}
                type="button"
                disabled={sending}
                onClick={() => sendMessage(q)}
                className="px-gutter-md py-gutter-xs rounded-full bg-surface-container-lowest border border-outline-variant font-label text-label-md text-on-surface hover:border-primary hover:text-primary transition-colors duration-state-change disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-gutter-sm p-gutter-xs rounded-md bg-surface-container-lowest border border-outline-variant focus-within:border-primary focus-within:ring-2 focus-within:ring-primary-tint"
          >
            <input
              type="text"
              required
              maxLength={2000}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              aria-label="اكتب سؤالك للمساعد الذكي"
              placeholder="اسأل عن أي موضوع أو تخصص هندسي، أو عن خدمات وعروض ورحلات النقابة..."
              className="flex-1 min-w-0 border-0 bg-transparent text-on-surface placeholder:text-on-surface-variant font-body text-body-md focus:outline-none focus:ring-0 px-gutter-sm sm:px-gutter-md"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center justify-center gap-gutter-xs px-gutter-lg py-gutter-sm min-h-10 rounded bg-primary text-on-primary font-label text-label-lg hover:bg-primary-container transition-colors duration-state-change shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>إرسال</span>
              <span className="material-symbols-outlined text-title-md -scale-x-100" aria-hidden="true">
                send
              </span>
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}