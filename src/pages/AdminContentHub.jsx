import { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { useAuth } from "../context/AuthContext";
import { recordSystemAuditSafe } from "../services/auditService";
import {
  deleteCommitteeItem,
  saveCommitteeItem,
  subscribeCommittees,
} from "../services/committeesService";
import {
  EDU_STAGES,
  deleteEducationItem,
  saveEducationItem,
  setEducationStatus,
  subscribeAllEducation,
} from "../services/educationService";
import {
  LIBRARY_TYPES,
  LICENSE_META,
  deleteLibraryItem,
  saveLibraryItem,
  setLibraryStatus,
  subscribeAllLibrary,
} from "../services/libraryService";
import {
  EXPERIENCE_BANDS,
  SALARY_LOCATIONS,
  deleteSalaryEntry,
  saveSalaryEntry,
  subscribeSalaryGuide,
} from "../services/salaryGuideService";

const INPUT_CLS =
  "w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body text-body-md text-on-surface outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

const EMPTY_COMMITTEE = {
  name: "",
  icon: "groups",
  description: "",
  responsibilities: "",
  chairTitle: "",
  meetingSchedule: "",
  contactEmail: "",
};

const EMPTY_LIBRARY = {
  title: "",
  codeNumber: "",
  division: "الهندسة المدنية",
  type: "code",
  summary: "",
  licenseType: "reference_only",
  copyrightNotice: "",
  downloadAllowed: false,
  fileUrl: "",
};

const EMPTY_EDU = {
  title: "",
  stage: EDU_STAGES[0],
  grade: "",
  subject: "",
  resourceType: "مراجعة",
  summary: "",
  lessonContent: "",
  licenseNotice: "",
};

const EMPTY_SALARY = {
  specialization: "هندسة الحاسبات والبرمجيات",
  experienceBand: EXPERIENCE_BANDS[0],
  location: SALARY_LOCATIONS[0],
  meanSalary: "",
  medianSalary: "",
  minSalary: "",
  maxSalary: "",
  sampleSize: "",
  dataSource: "بيانات استرشادية تجريبية مجهولة الهوية — عرض أولي للمسابقة",
  collectedAt: "2026-12",
  methodology: "",
};

export default function AdminContentHub() {
  const { user, profile } = useAuth();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مسؤول النقابة";

  const [tab, setTab] = useState("committees");
  const [committees, setCommittees] = useState([]);
  const [libraryItems, setLibraryItems] = useState([]);
  const [eduItems, setEduItems] = useState([]);
  const [salaryEntries, setSalaryEntries] = useState([]);

  const [committeeForm, setCommitteeForm] = useState(EMPTY_COMMITTEE);
  const [editingCommitteeId, setEditingCommitteeId] = useState(null);

  const [libraryForm, setLibraryForm] = useState(EMPTY_LIBRARY);
  const [editingLibraryId, setEditingLibraryId] = useState(null);

  const [eduForm, setEduForm] = useState(EMPTY_EDU);
  const [editingEduId, setEditingEduId] = useState(null);

  const [salaryForm, setSalaryForm] = useState(EMPTY_SALARY);
  const [editingSalaryId, setEditingSalaryId] = useState(null);

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  useEffect(() => {
    const u1 = subscribeCommittees(setCommittees, () => setCommittees([]));
    const u2 = subscribeAllLibrary(setLibraryItems, () => setLibraryItems([]));
    const u3 = subscribeAllEducation(setEduItems, () => setEduItems([]));
    const u4 = subscribeSalaryGuide(setSalaryEntries, () => setSalaryEntries([]));
    return () => {
      u1();
      u2();
      u3();
      u4();
    };
  }, []);

  const handleSaveCommittee = async (e) => {
    e.preventDefault();
    if (!committeeForm.name.trim()) return;
    setBusy(true);
    try {
      const id = await saveCommitteeItem(committeeForm, editingCommitteeId);
      await recordSystemAuditSafe({
        action: editingCommitteeId ? "تعديل لجنة نقابية" : "إضافة لجنة نقابية",
        entity: "committee",
        entityId: id,
        summary: committeeForm.name.trim(),
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setCommitteeForm(EMPTY_COMMITTEE);
      setEditingCommitteeId(null);
      setFeedback({ type: "success", text: "تم حفظ بيانات اللجنة بنجاح." });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveLibrary = async (e) => {
    e.preventDefault();
    if (!libraryForm.title.trim()) return;
    setBusy(true);
    try {
      const id = await saveLibraryItem({ ...libraryForm, createdBy: adminName }, editingLibraryId);
      await recordSystemAuditSafe({
        action: editingLibraryId ? "تعديل مرجع بالمكتبة" : "إضافة مسودة مرجع بالمكتبة",
        entity: "library",
        entityId: id,
        summary: libraryForm.title.trim(),
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setLibraryForm(EMPTY_LIBRARY);
      setEditingLibraryId(null);
      setFeedback({ type: "success", text: "تم حفظ المرجع الهندسي بنجاح." });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveEdu = async (e) => {
    e.preventDefault();
    if (!eduForm.title.trim()) return;
    setBusy(true);
    try {
      const id = await saveEducationItem({ ...eduForm, createdBy: adminName }, editingEduId);
      await recordSystemAuditSafe({
        action: editingEduId ? "تعديل مادة تعليمية" : "إضافة مسودة مادة تعليمية",
        entity: "education",
        entityId: id,
        summary: `${eduForm.title.trim()} (${eduForm.grade})`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setEduForm(EMPTY_EDU);
      setEditingEduId(null);
      setFeedback({ type: "success", text: "تم حفظ المادة التعليمية بنجاح." });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveSalary = async (e) => {
    e.preventDefault();
    if (!salaryForm.specialization.trim()) return;
    setBusy(true);
    try {
      const id = await saveSalaryEntry(salaryForm, editingSalaryId);
      await recordSystemAuditSafe({
        action: editingSalaryId ? "تعديل شريحة دليل الرواتب" : "إضافة شريحة لدليل الرواتب",
        entity: "salary",
        entityId: id,
        summary: `${salaryForm.specialization} (${salaryForm.experienceBand} — ${salaryForm.location})`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });
      setSalaryForm(EMPTY_SALARY);
      setEditingSalaryId(null);
      setFeedback({ type: "success", text: "تم حفظ شريحة الرواتب بنجاح." });
    } catch (err) {
      setFeedback({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title="إدارة اللجان والمحتوى المعرفي"
      subtitle="لوحة موحّدة لإدارة اللجان، المكتبة الهندسية بالتراخيص، الخدمات التعليمية، ودليل الرواتب"
    >
      <div className="flex flex-col gap-gutter-md font-body text-on-surface">
        {/* Tabs */}
        <div className="flex flex-wrap gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest p-1.5 shadow-sm">
          {[
            { key: "committees", label: `اللجان (${committees.length})`, icon: "groups" },
            { key: "library", label: `المكتبة (${libraryItems.length})`, icon: "menu_book" },
            { key: "education", label: `التعليمية (${eduItems.length})`, icon: "school" },
            { key: "salaries", label: `دليل الرواتب (${salaryEntries.length})`, icon: "bar_chart" },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setFeedback({ type: "", text: "" });
              }}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-gutter-md font-label text-label-md transition-colors ${
                tab === t.key
                  ? "bg-primary text-on-primary"
                  : "text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
              }`}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                {t.icon}
              </span>
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {/* Tab 1: Committees */}
        {tab === "committees" && (
          <div className="grid gap-gutter-lg lg:grid-cols-12">
            <form
              onSubmit={handleSaveCommittee}
              className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm lg:col-span-5"
            >
              <h2 className="font-headline text-title-lg">
                {editingCommitteeId ? "تعديل اللجنة" : "إضافة لجنة جديدة"}
              </h2>
              <input
                type="text"
                required
                placeholder="اسم اللجنة"
                value={committeeForm.name}
                onChange={(e) => setCommitteeForm((f) => ({ ...f, name: e.target.value }))}
                className={INPUT_CLS}
              />
              <textarea
                rows={2}
                required
                placeholder="وصف مختصر لاختصاص اللجنة"
                value={committeeForm.description}
                onChange={(e) => setCommitteeForm((f) => ({ ...f, description: e.target.value }))}
                className={INPUT_CLS}
              />
              <textarea
                rows={3}
                placeholder="المهام والمسؤوليات (سطر لكل مهمة)"
                value={committeeForm.responsibilities}
                onChange={(e) => setCommitteeForm((f) => ({ ...f, responsibilities: e.target.value }))}
                className={INPUT_CLS}
              />
              <div className="grid grid-cols-2 gap-gutter-sm">
                <input
                  type="text"
                  placeholder="مسمى المقرر/الرئيس"
                  value={committeeForm.chairTitle}
                  onChange={(e) => setCommitteeForm((f) => ({ ...f, chairTitle: e.target.value }))}
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  placeholder="أيقونة Material (مثل groups)"
                  dir="ltr"
                  value={committeeForm.icon}
                  onChange={(e) => setCommitteeForm((f) => ({ ...f, icon: e.target.value }))}
                  className={INPUT_CLS}
                />
              </div>
              <input
                type="text"
                placeholder="مواعيد الاجتماعات"
                value={committeeForm.meetingSchedule}
                onChange={(e) => setCommitteeForm((f) => ({ ...f, meetingSchedule: e.target.value }))}
                className={INPUT_CLS}
              />
              <input
                type="email"
                dir="ltr"
                placeholder="email@behira-syndicate.example"
                value={committeeForm.contactEmail}
                onChange={(e) => setCommitteeForm((f) => ({ ...f, contactEmail: e.target.value }))}
                className={INPUT_CLS}
              />
              <div className="flex gap-gutter-xs">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary disabled:opacity-60"
                >
                  حفظ اللجنة
                </button>
                {editingCommitteeId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCommitteeId(null);
                      setCommitteeForm(EMPTY_COMMITTEE);
                    }}
                    className="rounded-md border border-outline-variant px-gutter-md font-label text-label-md"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            <div className="flex flex-col gap-gutter-sm lg:col-span-7">
              {committees.map((c) => (
                <article
                  key={c.id}
                  className="flex flex-col gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-title text-title-md">{c.name}</h3>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCommitteeId(c.id);
                          setCommitteeForm({
                            name: c.name || "",
                            icon: c.icon || "groups",
                            description: c.description || "",
                            responsibilities: (c.responsibilities || []).join("\n"),
                            chairTitle: c.chairTitle || "",
                            meetingSchedule: c.meetingSchedule || "",
                            contactEmail: c.contactEmail || "",
                          });
                        }}
                        className="rounded border border-outline-variant px-2 py-1 font-label text-label-sm hover:bg-surface-container-low"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteCommitteeItem(c.id);
                          await recordSystemAuditSafe({
                            action: "حذف لجنة نقابية",
                            entity: "committee",
                            entityId: c.id,
                            summary: c.name,
                            actorName: adminName,
                            actorUid: user?.uid || "",
                          });
                        }}
                        className="rounded border border-error/30 bg-error-container px-2 py-1 font-label text-label-sm text-on-error-container"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                  <p className="text-on-surface-variant">{c.description}</p>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Tab 2: Library */}
        {tab === "library" && (
          <div className="grid gap-gutter-lg lg:grid-cols-12">
            <form
              onSubmit={handleSaveLibrary}
              className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm lg:col-span-5"
            >
              <h2 className="font-headline text-title-lg">
                {editingLibraryId ? "تعديل مرجع" : "إضافة مسودة مرجع هندسي"}
              </h2>
              <input
                type="text"
                required
                placeholder="عنوان الكتاب / الكود / الدليل"
                value={libraryForm.title}
                onChange={(e) => setLibraryForm((f) => ({ ...f, title: e.target.value }))}
                className={INPUT_CLS}
              />
              <div className="grid grid-cols-2 gap-gutter-sm">
                <input
                  type="text"
                  dir="ltr"
                  placeholder="ECP 203"
                  value={libraryForm.codeNumber}
                  onChange={(e) => setLibraryForm((f) => ({ ...f, codeNumber: e.target.value }))}
                  className={INPUT_CLS}
                />
                <select
                  value={libraryForm.type}
                  onChange={(e) => setLibraryForm((f) => ({ ...f, type: e.target.value }))}
                  className={INPUT_CLS}
                >
                  {LIBRARY_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                placeholder="الشعبة الهندسية"
                value={libraryForm.division}
                onChange={(e) => setLibraryForm((f) => ({ ...f, division: e.target.value }))}
                className={INPUT_CLS}
              />
              <textarea
                rows={2}
                required
                placeholder="ملخص المرجع"
                value={libraryForm.summary}
                onChange={(e) => setLibraryForm((f) => ({ ...f, summary: e.target.value }))}
                className={INPUT_CLS}
              />
              <select
                value={libraryForm.licenseType}
                onChange={(e) => setLibraryForm((f) => ({ ...f, licenseType: e.target.value }))}
                className={INPUT_CLS}
              >
                {Object.entries(LICENSE_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
              <textarea
                rows={2}
                placeholder="إقرار حقوق النشر والترخيص"
                value={libraryForm.copyrightNotice}
                onChange={(e) => setLibraryForm((f) => ({ ...f, copyrightNotice: e.target.value }))}
                className={INPUT_CLS}
              />
              <input
                type="url"
                dir="ltr"
                placeholder="https://... (رابط قانوني للتنزيل إن وُجد)"
                value={libraryForm.fileUrl}
                onChange={(e) => setLibraryForm((f) => ({ ...f, fileUrl: e.target.value }))}
                className={INPUT_CLS}
              />
              <label className="flex cursor-pointer items-center gap-2 font-label text-label-md">
                <input
                  type="checkbox"
                  disabled={libraryForm.licenseType === "reference_only"}
                  checked={libraryForm.downloadAllowed}
                  onChange={(e) => setLibraryForm((f) => ({ ...f, downloadAllowed: e.target.checked }))}
                  className="h-4 w-4 accent-primary"
                />
                <span>السماح بالتنزيل (يتطلب ترخيصاً قانونياً ورابطاً)</span>
              </label>
              <div className="flex gap-gutter-xs">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary disabled:opacity-60"
                >
                  حفظ المسودة
                </button>
                {editingLibraryId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingLibraryId(null);
                      setLibraryForm(EMPTY_LIBRARY);
                    }}
                    className="rounded-md border border-outline-variant px-gutter-md font-label text-label-md"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            <div className="flex flex-col gap-gutter-sm lg:col-span-7">
              {libraryItems.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-title text-title-md">{item.title}</h3>
                      <p className="font-label text-label-sm text-on-surface-variant">
                        {item.division} • {item.status === "published" ? "منشور" : "مسودة"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {item.status !== "published" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await setLibraryStatus(item.id, "published", adminName);
                            await recordSystemAuditSafe({
                              action: "اعتماد ونشر مرجع مكتبة",
                              entity: "library",
                              entityId: item.id,
                              summary: item.title,
                              actorName: adminName,
                              actorUid: user?.uid || "",
                            });
                          }}
                          className="rounded bg-secondary px-2 py-1 font-label text-label-sm text-on-secondary"
                        >
                          اعتماد ونشر
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingLibraryId(item.id);
                          setLibraryForm({
                            title: item.title || "",
                            codeNumber: item.codeNumber || "",
                            division: item.division || "",
                            type: item.type || "code",
                            summary: item.summary || "",
                            licenseType: item.licenseType || "reference_only",
                            copyrightNotice: item.copyrightNotice || "",
                            downloadAllowed: Boolean(item.downloadAllowed),
                            fileUrl: item.fileUrl || "",
                          });
                        }}
                        className="rounded border border-outline-variant px-2 py-1 font-label text-label-sm"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteLibraryItem(item.id);
                          await recordSystemAuditSafe({
                            action: "حذف مرجع مكتبة",
                            entity: "library",
                            entityId: item.id,
                            summary: item.title,
                            actorName: adminName,
                            actorUid: user?.uid || "",
                          });
                        }}
                        className="rounded border border-error/30 bg-error-container px-2 py-1 font-label text-label-sm text-on-error-container"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                  <p className="text-on-surface-variant">{item.copyrightNotice}</p>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Education */}
        {tab === "education" && (
          <div className="grid gap-gutter-lg lg:grid-cols-12">
            <form
              onSubmit={handleSaveEdu}
              className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm lg:col-span-5"
            >
              <h2 className="font-headline text-title-lg">
                {editingEduId ? "تعديل مادة تعليمية" : "إضافة مسودة مادة تعليمية"}
              </h2>
              <input
                type="text"
                required
                placeholder="عنوان الدرس / المراجعة"
                value={eduForm.title}
                onChange={(e) => setEduForm((f) => ({ ...f, title: e.target.value }))}
                className={INPUT_CLS}
              />
              <select
                value={eduForm.stage}
                onChange={(e) => setEduForm((f) => ({ ...f, stage: e.target.value }))}
                className={INPUT_CLS}
              >
                {EDU_STAGES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <input
                  type="text"
                  required
                  placeholder="الصف (مثال: الصف الثالث الإعدادي)"
                  value={eduForm.grade}
                  onChange={(e) => setEduForm((f) => ({ ...f, grade: e.target.value }))}
                  className={INPUT_CLS}
                />
                <input
                  type="text"
                  required
                  placeholder="المادة (مثال: العلوم)"
                  value={eduForm.subject}
                  onChange={(e) => setEduForm((f) => ({ ...f, subject: e.target.value }))}
                  className={INPUT_CLS}
                />
              </div>
              <input
                type="text"
                placeholder="نوع المحتوى (مراجعة / ملخص / بنك أسئلة)"
                value={eduForm.resourceType}
                onChange={(e) => setEduForm((f) => ({ ...f, resourceType: e.target.value }))}
                className={INPUT_CLS}
              />
              <textarea
                rows={2}
                required
                placeholder="ملخص قصير"
                value={eduForm.summary}
                onChange={(e) => setEduForm((f) => ({ ...f, summary: e.target.value }))}
                className={INPUT_CLS}
              />
              <textarea
                rows={4}
                required
                placeholder="محتوى الدرس المرجعي (يعتمد عليه المساعد الذكي)"
                value={eduForm.lessonContent}
                onChange={(e) => setEduForm((f) => ({ ...f, lessonContent: e.target.value }))}
                className={INPUT_CLS}
              />
              <div className="flex gap-gutter-xs">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary disabled:opacity-60"
                >
                  حفظ المسودة
                </button>
                {editingEduId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingEduId(null);
                      setEduForm(EMPTY_EDU);
                    }}
                    className="rounded-md border border-outline-variant px-gutter-md font-label text-label-md"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            <div className="flex flex-col gap-gutter-sm lg:col-span-7">
              {eduItems.map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col gap-gutter-xs rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-title text-title-md">{item.title}</h3>
                      <p className="font-label text-label-sm text-on-surface-variant">
                        {item.stage} • {item.grade} • {item.subject} •{" "}
                        {item.status === "published" ? "منشور" : "مسودة"}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      {item.status !== "published" && (
                        <button
                          type="button"
                          onClick={async () => {
                            await setEducationStatus(item.id, "published", adminName);
                            await recordSystemAuditSafe({
                              action: "اعتماد ونشر مادة تعليمية",
                              entity: "education",
                              entityId: item.id,
                              summary: item.title,
                              actorName: adminName,
                              actorUid: user?.uid || "",
                            });
                          }}
                          className="rounded bg-secondary px-2 py-1 font-label text-label-sm text-on-secondary"
                        >
                          نشر
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setEditingEduId(item.id);
                          setEduForm({
                            title: item.title || "",
                            stage: item.stage || EDU_STAGES[0],
                            grade: item.grade || "",
                            subject: item.subject || "",
                            resourceType: item.resourceType || "مراجعة",
                            summary: item.summary || "",
                            lessonContent: item.lessonContent || "",
                            licenseNotice: item.licenseNotice || "",
                          });
                        }}
                        className="rounded border border-outline-variant px-2 py-1 font-label text-label-sm"
                      >
                        تعديل
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteEducationItem(item.id);
                          await recordSystemAuditSafe({
                            action: "حذف مادة تعليمية",
                            entity: "education",
                            entityId: item.id,
                            summary: item.title,
                            actorName: adminName,
                            actorUid: user?.uid || "",
                          });
                        }}
                        className="rounded border border-error/30 bg-error-container px-2 py-1 font-label text-label-sm text-on-error-container"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Tab 4: Salary Guide */}
        {tab === "salaries" && (
          <div className="grid gap-gutter-lg lg:grid-cols-12">
            <form
              onSubmit={handleSaveSalary}
              className="flex flex-col gap-gutter-sm rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-lg shadow-sm lg:col-span-5"
            >
              <h2 className="font-headline text-title-lg">
                {editingSalaryId ? "تعديل شريحة رواتب" : "إضافة شريحة رواتب"}
              </h2>
              <input
                type="text"
                required
                placeholder="التخصص الهندسي"
                value={salaryForm.specialization}
                onChange={(e) => setSalaryForm((f) => ({ ...f, specialization: e.target.value }))}
                className={INPUT_CLS}
              />
              <div className="grid grid-cols-2 gap-gutter-sm">
                <select
                  value={salaryForm.experienceBand}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, experienceBand: e.target.value }))}
                  className={INPUT_CLS}
                >
                  {EXPERIENCE_BANDS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <select
                  value={salaryForm.location}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, location: e.target.value }))}
                  className={INPUT_CLS}
                >
                  {SALARY_LOCATIONS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <input
                  type="number"
                  required
                  placeholder="المتوسط (Mean)"
                  value={salaryForm.meanSalary}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, meanSalary: e.target.value }))}
                  className={INPUT_CLS}
                />
                <input
                  type="number"
                  required
                  placeholder="الوسيط (Median)"
                  value={salaryForm.medianSalary}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, medianSalary: e.target.value }))}
                  className={INPUT_CLS}
                />
                <input
                  type="number"
                  required
                  placeholder="الحد الأدنى"
                  value={salaryForm.minSalary}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, minSalary: e.target.value }))}
                  className={INPUT_CLS}
                />
                <input
                  type="number"
                  required
                  placeholder="الحد الأقصى"
                  value={salaryForm.maxSalary}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, maxSalary: e.target.value }))}
                  className={INPUT_CLS}
                />
              </div>
              <div className="grid grid-cols-2 gap-gutter-sm">
                <input
                  type="number"
                  required
                  placeholder="حجم العينة"
                  value={salaryForm.sampleSize}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, sampleSize: e.target.value }))}
                  className={INPUT_CLS}
                />
                <input
                  type="month"
                  value={salaryForm.collectedAt}
                  onChange={(e) => setSalaryForm((f) => ({ ...f, collectedAt: e.target.value }))}
                  className={INPUT_CLS}
                />
              </div>
              <input
                type="text"
                placeholder="مصدر البيانات"
                value={salaryForm.dataSource}
                onChange={(e) => setSalaryForm((f) => ({ ...f, dataSource: e.target.value }))}
                className={INPUT_CLS}
              />
              <textarea
                rows={2}
                placeholder="منهجية الجمع والتحليل"
                value={salaryForm.methodology}
                onChange={(e) => setSalaryForm((f) => ({ ...f, methodology: e.target.value }))}
                className={INPUT_CLS}
              />
              <div className="flex gap-gutter-xs">
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex min-h-10 flex-1 items-center justify-center rounded-md bg-primary px-gutter-md font-label text-label-lg text-on-primary disabled:opacity-60"
                >
                  حفظ الشريحة
                </button>
                {editingSalaryId && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSalaryId(null);
                      setSalaryForm(EMPTY_SALARY);
                    }}
                    className="rounded-md border border-outline-variant px-gutter-md font-label text-label-md"
                  >
                    إلغاء
                  </button>
                )}
              </div>
            </form>

            <div className="flex flex-col gap-gutter-sm lg:col-span-7">
              {salaryEntries.map((s) => (
                <article
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-outline-variant bg-surface-container-lowest p-gutter-md shadow-sm"
                >
                  <div>
                    <h3 className="font-title text-title-md">
                      {s.specialization} — {s.experienceBand}
                    </h3>
                    <p className="tabular-nums font-label text-label-sm text-on-surface-variant">
                      {s.location} • المتوسط: {s.meanSalary} | الوسيط: {s.medianSalary} | العينة:{" "}
                      {s.sampleSize}
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingSalaryId(s.id);
                        setSalaryForm({
                          specialization: s.specialization || "",
                          experienceBand: s.experienceBand || EXPERIENCE_BANDS[0],
                          location: s.location || SALARY_LOCATIONS[0],
                          meanSalary: s.meanSalary || "",
                          medianSalary: s.medianSalary || "",
                          minSalary: s.minSalary || "",
                          maxSalary: s.maxSalary || "",
                          sampleSize: s.sampleSize || "",
                          dataSource: s.dataSource || "",
                          collectedAt: s.collectedAt || "2026-12",
                          methodology: s.methodology || "",
                        });
                      }}
                      className="rounded border border-outline-variant px-2 py-1 font-label text-label-sm"
                    >
                      تعديل
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await deleteSalaryEntry(s.id);
                        await recordSystemAuditSafe({
                          action: "حذف شريحة دليل الرواتب",
                          entity: "salary",
                          entityId: s.id,
                          summary: `${s.specialization} (${s.experienceBand})`,
                          actorName: adminName,
                          actorUid: user?.uid || "",
                        });
                      }}
                      className="rounded border border-error/30 bg-error-container px-2 py-1 font-label text-label-sm text-on-error-container"
                    >
                      حذف
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
