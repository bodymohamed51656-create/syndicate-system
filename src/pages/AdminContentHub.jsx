import { useEffect, useState } from "react";
import AppShell from "../components/AppShell";
import CommitteesTab from "../components/admin/hub/CommitteesTab";
import EducationTab from "../components/admin/hub/EducationTab";
import LibraryTab from "../components/admin/hub/LibraryTab";
import SalaryGuideTab from "../components/admin/hub/SalaryGuideTab";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import { useAuth } from "../context/AuthContext";
import { recordSystemAuditSafe } from "../services/auditService";
import { sendContentBroadcastSafe } from "../services/notificationsService";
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
  dataSource: "بيانات استرشادية لسوق العمل الهندسي — نقابة المهندسين بالبحيرة",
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

        {tab === "committees" && (
          <CommitteesTab
            committees={committees}
            committeeForm={committeeForm}
            setCommitteeForm={setCommitteeForm}
            editingCommitteeId={editingCommitteeId}
            busy={busy}
            inputCls={INPUT_CLS}
            onSave={handleSaveCommittee}
            onCancelEdit={() => {
              setEditingCommitteeId(null);
              setCommitteeForm(EMPTY_COMMITTEE);
            }}
            onEdit={(c) => {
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
            onDelete={async (c) => {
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
          />
        )}

        {tab === "library" && (
          <LibraryTab
            libraryItems={libraryItems}
            libraryForm={libraryForm}
            setLibraryForm={setLibraryForm}
            editingLibraryId={editingLibraryId}
            busy={busy}
            inputCls={INPUT_CLS}
            onSave={handleSaveLibrary}
            onCancelEdit={() => {
              setEditingLibraryId(null);
              setLibraryForm(EMPTY_LIBRARY);
            }}
            onPublish={async (item) => {
              const wasPublished = item.status === "published";
              await setLibraryStatus(item.id, "published", adminName);
              const notifResult = !wasPublished
                ? await sendContentBroadcastSafe("library", item, adminName)
                : null;
              await recordSystemAuditSafe({
                action: "اعتماد ونشر مرجع مكتبة",
                entity: "library",
                entityId: item.id,
                summary: item.title,
                actorName: adminName,
                actorUid: user?.uid || "",
              });
              setFeedback(
                notifResult && !notifResult.sent
                  ? {
                      type: "warning",
                      text: `تم نشر المرجع، لكن تعذر إرسال الإشعار (${notifResult.error}).`,
                    }
                  : {
                      type: "success",
                      text: "تم نشر المرجع وإرسال إشعار للمهندسين بنجاح.",
                    }
              );
            }}
            onEdit={(item) => {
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
            onDelete={async (item) => {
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
          />
        )}

        {tab === "education" && (
          <EducationTab
            eduItems={eduItems}
            eduForm={eduForm}
            setEduForm={setEduForm}
            editingEduId={editingEduId}
            busy={busy}
            inputCls={INPUT_CLS}
            onSave={handleSaveEdu}
            onCancelEdit={() => {
              setEditingEduId(null);
              setEduForm(EMPTY_EDU);
            }}
            onPublish={async (item) => {
              const wasPublished = item.status === "published";
              await setEducationStatus(item.id, "published", adminName);
              const notifResult = !wasPublished
                ? await sendContentBroadcastSafe("education", item, adminName)
                : null;
              await recordSystemAuditSafe({
                action: "اعتماد ونشر مادة تعليمية",
                entity: "education",
                entityId: item.id,
                summary: item.title,
                actorName: adminName,
                actorUid: user?.uid || "",
              });
              setFeedback(
                notifResult && !notifResult.sent
                  ? {
                      type: "warning",
                      text: `تم نشر المادة التعليمية، لكن تعذر إرسال الإشعار (${notifResult.error}).`,
                    }
                  : {
                      type: "success",
                      text: "تم نشر المادة التعليمية وإرسال إشعار للمهندسين بنجاح.",
                    }
              );
            }}
            onEdit={(item) => {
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
            onDelete={async (item) => {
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
          />
        )}

        {tab === "salaries" && (
          <SalaryGuideTab
            salaryEntries={salaryEntries}
            salaryForm={salaryForm}
            setSalaryForm={setSalaryForm}
            editingSalaryId={editingSalaryId}
            busy={busy}
            inputCls={INPUT_CLS}
            onSave={handleSaveSalary}
            onCancelEdit={() => {
              setEditingSalaryId(null);
              setSalaryForm(EMPTY_SALARY);
            }}
            onEdit={(s) => {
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
            onDelete={async (s) => {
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
          />
        )}
      </div>
    </AppShell>
  );
}
