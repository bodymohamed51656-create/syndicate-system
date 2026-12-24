import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import ModalDialog from "../components/ui/ModalDialog";
import { useAuth } from "../context/AuthContext";
import { askEducationHelper, logAiInteraction } from "../services/aiService";
import { EDU_STAGES, subscribePublishedEducation } from "../services/educationService";
import { detectSensitivePii } from "../utils/piiGuard";

export default function EducationPage() {
  const { user, profile } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [subjectFilter, setSubjectFilter] = useState("all");

  // Interactive Lesson Modal
  const [activeLesson, setActiveLesson] = useState(null);
  const [modalTab, setModalTab] = useState("content");
  const [studentQuestion, setStudentQuestion] = useState("");
  const [aiExplain, setAiExplain] = useState("");
  const [quizData, setQuizData] = useState(null);
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    const unsub = subscribePublishedEducation(
      (list) => {
        setItems(list);
        setLoading(false);
      },
      () => setLoading(false)
    );
    return () => unsub();
  }, []);

  const grades = useMemo(() => {
    const scoped =
      stageFilter === "all" ? items : items.filter((item) => item.stage === stageFilter);
    return ["all", ...Array.from(new Set(scoped.map((i) => i.grade).filter(Boolean)))];
  }, [items, stageFilter]);

  const subjects = useMemo(() => {
    const scoped = items.filter(
      (item) =>
        (stageFilter === "all" || item.stage === stageFilter) &&
        (gradeFilter === "all" || item.grade === gradeFilter)
    );
    return ["all", ...Array.from(new Set(scoped.map((i) => i.subject).filter(Boolean)))];
  }, [items, stageFilter, gradeFilter]);

  const filtered = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return items.filter((item) => {
      const stageOk = stageFilter === "all" || item.stage === stageFilter;
      const gradeOk = gradeFilter === "all" || item.grade === gradeFilter;
      const subjectOk = subjectFilter === "all" || item.subject === subjectFilter;
      const textOk =
        !q ||
        (item.title || "").toLowerCase().includes(q) ||
        (item.summary || "").toLowerCase().includes(q) ||
        (item.subject || "").toLowerCase().includes(q);
      return stageOk && gradeOk && subjectOk && textOk;
    });
  }, [items, queryText, stageFilter, gradeFilter, subjectFilter]);

  const openLesson = (lesson, initialTab = "content") => {
    setActiveLesson(lesson);
    setModalTab(initialTab);
    setStudentQuestion("");
    setAiExplain("");
    setQuizData(null);
    setSelectedAnswers({});
    setQuizSubmitted(false);
    setAiError("");
  };

  const handleExplain = async (e) => {
    e?.preventDefault();
    if (!activeLesson || aiBusy) return;

    if (studentQuestion.trim()) {
      const pii = detectSensitivePii(studentQuestion);
      if (pii.hasPii) {
        setAiError(pii.reason);
        return;
      }
    }

    setAiError("");
    setAiBusy(true);
    try {
      const data = await askEducationHelper({
        mode: "explain",
        stage: activeLesson.stage,
        grade: activeLesson.grade,
        subject: activeLesson.subject,
        lessonTitle: activeLesson.title,
        lessonContent: activeLesson.lessonContent,
        question: studentQuestion.trim(),
      });
      setAiExplain(data.reply || "");
      if (user?.uid) {
        logAiInteraction({
          engineerId: user.uid,
          moduleType: "edu_helper",
          queryInput: `شرح تعليمي: ${activeLesson.title}`,
          aiResponse: String(data.reply || "").slice(0, 500),
          division: profile?.division || "",
          meta: { mode: "explain", stage: activeLesson.stage, subject: activeLesson.subject },
        });
      }
    } catch (err) {
      setAiError(err.message || "تعذر توليد الشرح الذكي حالياً.");
    } finally {
      setAiBusy(false);
    }
  };

  const handleGenerateQuiz = async () => {
    if (!activeLesson || aiBusy) return;
    setAiError("");
    setAiBusy(true);
    setQuizSubmitted(false);
    setSelectedAnswers({});
    try {
      const data = await askEducationHelper({
        mode: "quiz",
        stage: activeLesson.stage,
        grade: activeLesson.grade,
        subject: activeLesson.subject,
        lessonTitle: activeLesson.title,
        lessonContent: activeLesson.lessonContent,
      });
      setQuizData(data.quiz || null);
      if (user?.uid) {
        logAiInteraction({
          engineerId: user.uid,
          moduleType: "edu_helper",
          queryInput: `اختبار تدريبي: ${activeLesson.title}`,
          aiResponse: `تم إنشاء ${data.quiz?.questions?.length || 0} أسئلة تدريبية`,
          division: profile?.division || "",
          meta: { mode: "quiz", stage: activeLesson.stage, subject: activeLesson.subject },
        });
      }
    } catch (err) {
      setAiError(err.message || "تعذر إنشاء الاختبار التدريبي حالياً.");
    } finally {
      setAiBusy(false);
    }
  };

  const quizScore = useMemo(() => {
    if (!quizSubmitted || !quizData?.questions?.length) return 0;
    return quizData.questions.reduce(
      (acc, q, idx) => acc + (selectedAnswers[idx] === q.correctIndex ? 1 : 0),
      0
    );
  }, [quizSubmitted, quizData, selectedAnswers]);

  return (
    <AppShell
      title="الخدمات التعليمية لأبناء المهندسين"
      subtitle="مراجعات وملخصات منظمة حسب المرحلة والصف والمادة مع شرح واختبارات تدريبية بالذكاء الاصطناعي"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        <FeedbackBanner
          type="success"
          message="حماية بيانات الأطفال: هذه البوابة لا تطلب ولا تخزّن اسم الطفل أو عمره أو مدرسته أو أي بيانات شخصية. أدوات الذكاء الاصطناعي استرشادية وتدريبية ولا تغني عن الكتاب المدرسي أو المعلم."
        />

        {/* Cascading Filters */}
        <div className="grid gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm md:grid-cols-12">
          <div className="relative md:col-span-4">
            <span
              className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-title-md text-outline"
              aria-hidden="true"
            >
              search
            </span>
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="ابحث بعنوان الدرس أو المادة..."
              className="w-full rounded-md border border-outline-variant bg-surface py-2 pl-3 pr-10 font-body text-body-md outline-none focus:border-primary"
            />
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="المرحلة الدراسية"
              value={stageFilter}
              onChange={(e) => {
                setStageFilter(e.target.value);
                setGradeFilter("all");
                setSubjectFilter("all");
              }}
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md outline-none focus:border-primary"
            >
              <option value="all">جميع المراحل</option>
              {EDU_STAGES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              aria-label="الصف الدراسي"
              value={gradeFilter}
              onChange={(e) => {
                setGradeFilter(e.target.value);
                setSubjectFilter("all");
              }}
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md outline-none focus:border-primary"
            >
              {grades.map((g) => (
                <option key={g} value={g}>
                  {g === "all" ? "جميع الصفوف" : g}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              aria-label="المادة الدراسية"
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="w-full rounded-md border border-outline-variant bg-surface px-gutter-sm py-2 font-label text-label-md outline-none focus:border-primary"
            >
              {subjects.map((sub) => (
                <option key={sub} value={sub}>
                  {sub === "all" ? "كل المواد" : sub}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center rounded-xl border border-outline-variant bg-surface-container-lowest py-20 shadow-sm">
            <span className="material-symbols-outlined animate-spin text-headline-md text-primary" aria-hidden="true">
              progress_activity
            </span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-xl text-center shadow-sm">
            <span className="material-symbols-outlined text-headline-lg text-outline" aria-hidden="true">
              school
            </span>
            <p className="mt-gutter-sm font-headline text-title-md text-on-surface">
              لا توجد مواد تعليمية مطابقة للتصفية الحالية
            </p>
          </div>
        ) : (
          <div className="grid gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex h-full flex-col justify-between gap-gutter-md rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm transition-colors hover:border-primary"
              >
                <div className="flex flex-col gap-gutter-sm">
                  <div className="flex flex-wrap items-center justify-between gap-gutter-xs">
                    <span className="rounded-full bg-primary-tint px-2.5 py-0.5 font-label text-label-sm text-on-primary-tint">
                      {item.subject}
                    </span>
                    <span className="rounded-md bg-surface-container px-2 py-0.5 font-label text-label-sm text-on-surface-variant">
                      {item.resourceType || "مراجعة"}
                    </span>
                  </div>

                  <p className="font-label text-label-sm text-secondary">
                    {item.stage} • {item.grade}
                  </p>
                  <h2 className="font-headline text-title-lg text-on-surface">{item.title}</h2>
                  <p className="font-body text-body-md leading-relaxed text-on-surface-variant">
                    {item.summary}
                  </p>
                </div>

                <div className="flex flex-wrap gap-gutter-xs border-t border-outline-variant/60 pt-gutter-sm">
                  <button
                    type="button"
                    onClick={() => openLesson(item, "content")}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-sm font-label text-label-md text-on-surface hover:bg-surface-container-low"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      menu_book
                    </span>
                    <span>قراءة الملخص</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openLesson(item, "quiz")}
                    className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-md bg-primary px-gutter-sm font-label text-label-md text-on-primary hover:bg-primary-container"
                  >
                    <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                      quiz
                    </span>
                    <span>اختبار ذكي</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Interactive Lesson Modal */}
      <ModalDialog
        open={Boolean(activeLesson)}
        onClose={() => setActiveLesson(null)}
        title={activeLesson?.title || ""}
        subtitle={
          activeLesson ? `${activeLesson.stage} • ${activeLesson.grade} • ${activeLesson.subject}` : ""
        }
        size="lg"
      >
        {activeLesson && (
          <div className="flex flex-col gap-gutter-md font-body text-body-md text-on-surface">
            <div className="inline-flex w-fit rounded-lg border border-outline-variant bg-surface-container-low p-1">
              {[
                { key: "content", label: "المراجعة والملخص", icon: "menu_book" },
                { key: "explain", label: "شرح ذكي (AI)", icon: "auto_awesome" },
                { key: "quiz", label: "اختبار تدريبي (5 أسئلة)", icon: "quiz" },
              ].map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => {
                    setModalTab(t.key);
                    setAiError("");
                  }}
                  className={`inline-flex items-center gap-1 rounded-md px-gutter-sm py-1.5 font-label text-label-md transition-colors ${
                    modalTab === t.key
                      ? "bg-surface-container-lowest text-primary shadow-sm"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    {t.icon}
                  </span>
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              ))}
            </div>

            <FeedbackBanner type="error" message={aiError} onDismiss={() => setAiError("")} />

            {modalTab === "content" && (
              <div className="flex flex-col gap-gutter-md">
                <div className="whitespace-pre-line rounded-lg border border-outline-variant bg-surface-container-low/50 p-gutter-lg leading-loose text-on-surface">
                  {activeLesson.lessonContent || activeLesson.summary}
                </div>
                <p className="font-label text-label-sm text-on-surface-variant">
                  {activeLesson.licenseNotice}
                </p>
              </div>
            )}

            {modalTab === "explain" && (
              <div className="flex flex-col gap-gutter-md">
                <form onSubmit={handleExplain} className="flex flex-col gap-gutter-sm">
                  <label htmlFor="edu-q" className="font-label text-label-lg text-on-surface">
                    اكتب سؤالاً حول الدرس (اختياري — بدون أي بيانات شخصية للطفل)
                  </label>
                  <div className="flex flex-col gap-gutter-sm sm:flex-row">
                    <input
                      id="edu-q"
                      type="text"
                      value={studentQuestion}
                      onChange={(e) => setStudentQuestion(e.target.value)}
                      placeholder="مثال: اشرح لي النقطة الثانية بمثال أبسط..."
                      className="flex-1 rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 outline-none focus:border-primary"
                    />
                    <button
                      type="submit"
                      disabled={aiBusy}
                      className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-60"
                    >
                      <span
                        className={`material-symbols-outlined text-title-md ${aiBusy ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      >
                        {aiBusy ? "progress_activity" : "auto_awesome"}
                      </span>
                      <span>اشرح بالذكاء الاصطناعي</span>
                    </button>
                  </div>
                </form>

                {aiExplain && (
                  <div className="rounded-lg border border-secondary/30 bg-secondary-container/35 p-gutter-lg">
                    <p className="mb-gutter-xs font-title text-label-lg text-on-secondary-container">
                      الشرح الاسترشادي المبسّط:
                    </p>
                    <p className="whitespace-pre-wrap leading-loose text-on-surface">{aiExplain}</p>
                  </div>
                )}
              </div>
            )}

            {modalTab === "quiz" && (
              <div className="flex flex-col gap-gutter-md">
                {!quizData ? (
                  <div className="flex flex-col items-center justify-center gap-gutter-sm rounded-lg border border-dashed border-outline-variant bg-surface-container-low/50 p-gutter-xl text-center">
                    <span className="material-symbols-outlined text-headline-lg text-primary" aria-hidden="true">
                      quiz
                    </span>
                    <p className="max-w-md text-on-surface-variant">
                      اضغط لتوليد اختبار تدريبي تفاعلي من 5 أسئلة اختيار من متعدد بناءً على محتوى
                      هذا الدرس مع تصحيح فوري وشرح للإجابات.
                    </p>
                    <button
                      type="button"
                      disabled={aiBusy}
                      onClick={handleGenerateQuiz}
                      className="mt-gutter-xs inline-flex min-h-10 items-center gap-1.5 rounded-md bg-primary px-gutter-lg font-label text-label-lg text-on-primary hover:bg-primary-container disabled:opacity-60"
                    >
                      <span
                        className={`material-symbols-outlined text-title-md ${aiBusy ? "animate-spin" : ""}`}
                        aria-hidden="true"
                      >
                        {aiBusy ? "progress_activity" : "auto_awesome"}
                      </span>
                      <span>{aiBusy ? "جارٍ توليد الأسئلة..." : "إنشاء اختبار تدريبي (5 أسئلة)"}</span>
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-gutter-md">
                    {quizSubmitted && (
                      <div className="flex items-center justify-between rounded-lg border border-secondary/30 bg-secondary-container/75 p-gutter-md font-headline text-title-md text-on-secondary-container">
                        <span>نتيجة التدريب: {quizScore} من {quizData.questions.length}</span>
                        <button
                          type="button"
                          onClick={handleGenerateQuiz}
                          disabled={aiBusy}
                          className="rounded-md bg-surface-container-lowest px-gutter-md py-1 font-label text-label-md text-primary"
                        >
                          اختبار جديد
                        </button>
                      </div>
                    )}

                    {quizData.questions.map((q, qIdx) => {
                      const chosen = selectedAnswers[qIdx];
                      return (
                        <div
                          key={qIdx}
                          className="rounded-lg border border-outline-variant bg-surface-container-low/40 p-gutter-md"
                        >
                          <p className="font-title text-title-md text-on-surface">
                            {qIdx + 1}. {q.question}
                          </p>
                          <div className="mt-gutter-sm grid gap-gutter-xs sm:grid-cols-2">
                            {(q.options || []).map((opt, oIdx) => {
                              const isSelected = chosen === oIdx;
                              const isRight = oIdx === q.correctIndex;
                              let cls = "border-outline-variant bg-surface-container-lowest text-on-surface";
                              if (quizSubmitted) {
                                if (isRight) {
                                  cls = "border-secondary bg-secondary-container text-on-secondary-container";
                                } else if (isSelected && !isRight) {
                                  cls = "border-error bg-error-container text-on-error-container";
                                }
                              } else if (isSelected) {
                                cls = "border-primary bg-primary-tint text-on-primary-tint";
                              }

                              return (
                                <button
                                  key={oIdx}
                                  type="button"
                                  disabled={quizSubmitted}
                                  onClick={() =>
                                    setSelectedAnswers((prev) => ({ ...prev, [qIdx]: oIdx }))
                                  }
                                  className={`rounded-md border px-gutter-md py-gutter-sm text-right font-label text-label-md transition-colors ${cls}`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {quizSubmitted && q.explanation && (
                            <p className="mt-gutter-sm rounded bg-surface-container-lowest px-gutter-sm py-1.5 font-label text-label-md text-on-surface-variant">
                              التفسير: {q.explanation}
                            </p>
                          )}
                        </div>
                      );
                    })}

                    {!quizSubmitted && (
                      <button
                        type="button"
                        disabled={Object.keys(selectedAnswers).length < quizData.questions.length}
                        onClick={() => setQuizSubmitted(true)}
                        className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-secondary px-gutter-md font-label text-label-lg text-on-secondary disabled:opacity-50"
                      >
                        تصحيح الاختبار وعرض النتيجة
                      </button>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
