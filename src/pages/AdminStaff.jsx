import { useEffect, useMemo, useState } from "react";
import AppShell from "../components/AppShell";
import StaffAddPanel from "../components/admin/StaffAddPanel";
import EmptyStateVisual from "../components/ui/EmptyStateVisual";
import FeedbackBanner from "../components/ui/FeedbackBanner";
import IconTooltip from "../components/ui/IconTooltip";
import ModalDialog from "../components/ui/ModalDialog";
import { mapAuthError, useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { recordSystemAuditSafe } from "../services/auditService";
import {
  createStaffAuthAccount,
  revokeAdminStaff,
  sendStaffPasswordReset,
  subscribeAdminStaff,
  upsertAdminStaff,
} from "../services/staffService";
import { matchesArabicQuery } from "../utils/arabicText";
import { ADMIN_ROLE_LABELS, ADMIN_ROLE_OPTIONS } from "../utils/roles";
import { canModifyStaffMember } from "../utils/staffHelpers";

const ROLE_ICONS = Object.fromEntries(
  ADMIN_ROLE_OPTIONS.map((opt) => [opt.value, opt.icon])
);

export default function AdminStaff() {
  const { user, profile } = useAuth();
  const toast = useToast();
  const adminName = profile?.fullName || user?.displayName || user?.email || "مدير النظام";

  const [staffList, setStaffList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [queryText, setQueryText] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [busy, setBusy] = useState(false);
  const [resetBusyUid, setResetBusyUid] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const [pendingAction, setPendingAction] = useState(null);
  const [confirmWord, setConfirmWord] = useState("");

  useEffect(() => {
    const unsub = subscribeAdminStaff(
      (list) => {
        setStaffList(list);
        setLoading(false);
      },
      (err) => {
        setFeedback({ type: "error", text: `تعذر تحميل فريق الإدارة: ${err.message}` });
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  // Show only team members (exclude the currently signed-in admin's own account)
  const visibleStaff = useMemo(
    () => staffList.filter((item) => item.uid !== user?.uid),
    [staffList, user?.uid]
  );

  const hasOtherSuperAdmins = useMemo(
    () => visibleStaff.some((item) => item.role === "super_admin"),
    [visibleStaff]
  );

  const filterChips = useMemo(() => {
    const chips = [
      { value: "all", label: "الكل" },
      { value: "reviewer", label: "مراجع معتمد" },
      { value: "committee_editor", label: "محرر لجنة" },
    ];
    if (hasOtherSuperAdmins) {
      chips.splice(1, 0, { value: "super_admin", label: "مدير النظام" });
    }
    return chips;
  }, [hasOtherSuperAdmins]);

  const filteredStaff = useMemo(() => {
    return visibleStaff.filter((item) => {
      const roleOk = roleFilter === "all" || item.role === roleFilter;
      const textOk = matchesArabicQuery(queryText, item.fullName, item.email);
      return roleOk && textOk;
    });
  }, [visibleStaff, roleFilter, queryText]);

  const executeCreate = async (payload, onSuccessReset) => {
    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      const created = await createStaffAuthAccount({
        email: payload.email,
        password: payload.password,
        fullName: payload.fullName,
      });

      await upsertAdminStaff({
        uid: created.uid,
        role: payload.role,
        fullName: created.fullName,
        email: created.email,
        assignedBy: adminName,
      });

      let resetNote = "";
      if (payload.sendResetLink) {
        try {
          await sendStaffPasswordReset(created.email);
          resetNote = " وتم إرسال رابط تعيين كلمة مرور خاصة إلى بريده.";
        } catch {
          resetNote = "";
        }
      }

      await recordSystemAuditSafe({
        action: "إنشاء حساب موظف إداري جديد",
        entity: "staff",
        entityId: created.uid,
        summary: `${created.fullName} (${created.email}) — الدور: ${
          ADMIN_ROLE_LABELS[payload.role] || payload.role
        }`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });

      onSuccessReset?.();
      const msg = `تمت إضافة «${created.fullName}» بصلاحية ${ADMIN_ROLE_LABELS[payload.role]}${resetNote}`;
      toast.success(msg);
      setFeedback({ type: "success", text: msg });
    } catch (err) {
      const errMsg = mapAuthError(err);
      toast.error(errMsg);
      setFeedback({ type: "error", text: errMsg });
    } finally {
      setBusy(false);
    }
  };

  const executeRoleChange = async (member, nextRole) => {
    const guard = canModifyStaffMember({
      targetUid: member.uid,
      currentUid: user?.uid,
      currentRole: member.role,
      nextRole,
      staffList,
    });
    if (!guard.ok) {
      setFeedback({ type: "error", text: guard.reason });
      return;
    }

    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      await upsertAdminStaff({
        uid: member.uid,
        role: nextRole,
        fullName: member.fullName,
        email: member.email,
        assignedBy: adminName,
        createdAt: member.createdAt,
      });

      await recordSystemAuditSafe({
        action: "تعديل صلاحية موظف إداري",
        entity: "staff",
        entityId: member.uid,
        summary: `${member.fullName}: من ${ADMIN_ROLE_LABELS[member.role]} إلى ${ADMIN_ROLE_LABELS[nextRole]}`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });

      const msg = `تم تحديث صلاحية «${member.fullName}» إلى ${ADMIN_ROLE_LABELS[nextRole]}.`;
      toast.success(msg);
      setFeedback({ type: "success", text: msg });
    } catch (err) {
      const errMsg = `تعذر تحديث الصلاحية: ${err.message}`;
      toast.error(errMsg);
      setFeedback({ type: "error", text: errMsg });
    } finally {
      setBusy(false);
    }
  };

  const executeRevoke = async (member) => {
    const guard = canModifyStaffMember({
      targetUid: member.uid,
      currentUid: user?.uid,
      currentRole: member.role,
      nextRole: null,
      staffList,
    });
    if (!guard.ok) {
      setFeedback({ type: "error", text: guard.reason });
      return;
    }

    setBusy(true);
    setFeedback({ type: "", text: "" });
    try {
      await revokeAdminStaff(member.uid);

      await recordSystemAuditSafe({
        action: "سحب صلاحية موظف إداري",
        entity: "staff",
        entityId: member.uid,
        summary: `تم سحب صلاحية (${ADMIN_ROLE_LABELS[member.role]}) من ${member.fullName} (${
          member.email || member.uid
        })`,
        actorName: adminName,
        actorUid: user?.uid || "",
      });

      const msg = `تم سحب الصلاحية الإدارية من «${member.fullName}».`;
      toast.success(msg);
      setFeedback({ type: "success", text: msg });
    } catch (err) {
      const errMsg = `تعذر سحب الصلاحية: ${err.message}`;
      toast.error(errMsg);
      setFeedback({ type: "error", text: errMsg });
    } finally {
      setBusy(false);
    }
  };

  const handleRequestCreate = (payload, resetCb) => {
    if (payload.role === "super_admin") {
      setConfirmWord("");
      setPendingAction({
        type: "create",
        requireWord: true,
        title: "تأكيد إنشاء حساب «مدير النظام»",
        description: `أنت على وشك إنشاء حساب لـ «${payload.fullName}» (${payload.email}) بصلاحية كاملة على المنظومة.`,
        payload,
        resetCb,
      });
      return;
    }
    executeCreate(payload, resetCb);
  };

  const handleRequestRoleChange = (member, nextRole) => {
    if (nextRole === member.role) return;
    const guard = canModifyStaffMember({
      targetUid: member.uid,
      currentUid: user?.uid,
      currentRole: member.role,
      nextRole,
      staffList,
    });
    if (!guard.ok) {
      setFeedback({ type: "error", text: guard.reason });
      return;
    }
    if (nextRole === "super_admin" || member.role === "super_admin") {
      setConfirmWord("");
      setPendingAction({
        type: "role_change",
        requireWord: true,
        title: "تأكيد تعديل صلاحية «مدير النظام»",
        description: `سيتم تغيير صلاحية «${member.fullName}» من (${ADMIN_ROLE_LABELS[member.role]}) إلى (${ADMIN_ROLE_LABELS[nextRole]}).`,
        member,
        nextRole,
      });
      return;
    }
    executeRoleChange(member, nextRole);
  };

  const handleRequestRevoke = (member) => {
    const guard = canModifyStaffMember({
      targetUid: member.uid,
      currentUid: user?.uid,
      currentRole: member.role,
      nextRole: null,
      staffList,
    });
    if (!guard.ok) {
      setFeedback({ type: "error", text: guard.reason });
      return;
    }
    setConfirmWord("");
    setPendingAction({
      type: "revoke",
      requireWord: member.role === "super_admin",
      title: "تأكيد سحب الصلاحية",
      description: `سيتم إيقاف دخول «${member.fullName}» (${ADMIN_ROLE_LABELS[member.role]}) إلى لوحة الإدارة فوراً.`,
      member,
    });
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction) return;
    if (pendingAction.requireWord && confirmWord.trim() !== "تأكيد") return;
    const action = pendingAction;
    setPendingAction(null);
    setConfirmWord("");

    if (action.type === "create") {
      await executeCreate(action.payload, action.resetCb);
    } else if (action.type === "role_change") {
      await executeRoleChange(action.member, action.nextRole);
    } else if (action.type === "revoke") {
      await executeRevoke(action.member);
    }
  };

  const handleSendPasswordReset = async (member) => {
    if (!member.email) return;
    setResetBusyUid(member.uid);
    try {
      await sendStaffPasswordReset(member.email);
      toast.success(`تم إرسال رابط تغيير كلمة المرور إلى ${member.email}`);
    } catch (err) {
      toast.error(mapAuthError(err));
    } finally {
      setResetBusyUid("");
    }
  };

  return (
    <AppShell
      title="الموظفون والصلاحيات"
      subtitle="إنشاء حسابات فريق الإدارة وتنظيم صلاحياتهم"
    >
      <div className="mx-auto flex max-w-4xl flex-col gap-6 font-body text-on-surface">
        <FeedbackBanner
          type={feedback.type || "info"}
          message={feedback.text}
          onDismiss={() => setFeedback({ type: "", text: "" })}
        />

        {/* Step 1: Clean Horizontal Add Strip */}
        <StaffAddPanel busy={busy} onSubmitCreate={handleRequestCreate} />

        {/* Step 2: Clean Vertical Staff List */}
        <section className="flex flex-col gap-3.5" aria-label="فريق الإدارة">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="flex items-center gap-2 font-headline text-title-md text-on-surface">
                <span>فريق الإدارة</span>
                <span className="tabular-nums rounded-full bg-primary-tint px-2.5 py-0.5 font-label text-xs font-bold text-on-primary-tint">
                  {visibleStaff.length}
                </span>
              </h2>

              <div className="flex flex-wrap items-center gap-1" role="tablist">
                {filterChips.map((chip) => {
                  const active = roleFilter === chip.value;
                  return (
                    <button
                      key={chip.value}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setRoleFilter(chip.value)}
                      className={`rounded-full border px-3 py-1 font-label text-xs font-semibold transition-colors ${
                        active
                          ? "border-primary-soft bg-primary-tint text-on-primary-tint"
                          : "border-transparent text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative w-full sm:w-56">
              <span
                className="material-symbols-outlined pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[17px] text-ink-muted"
                aria-hidden="true"
              >
                search
              </span>
              <input
                type="search"
                value={queryText}
                onChange={(e) => setQueryText(e.target.value)}
                placeholder="ابحث بالاسم أو البريد..."
                className="min-h-[36px] w-full rounded-lg border border-border-subtle bg-surface-container-lowest pl-3 pr-9 font-body text-xs text-on-surface outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary-tint"
              />
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-border-subtle bg-surface-container-lowest p-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="skeleton-shimmer h-16 w-full rounded-xl" />
              ))}
            </div>
          ) : filteredStaff.length === 0 ? (
            <EmptyStateVisual
              icon="admin_panel_settings"
              title={
                visibleStaff.length === 0
                  ? "لا يوجد موظفون مضافون بعد"
                  : "لا توجد نتائج مطابقة للبحث"
              }
              description={
                visibleStaff.length === 0
                  ? "أضف أول مراجع معتمد أو محرر لجنة من الشريط بالأعلى ليظهر هنا مباشرة."
                  : "جرّب مسح نص البحث أو اختيار «الكل»."
              }
            />
          ) : (
            <div className="rounded-2xl border border-border-subtle bg-surface-container-lowest shadow-[0_2px_14px_-8px_rgba(0,38,130,0.07)]">
              <div className="divide-y divide-primary-tint">
                {filteredStaff.map((member) => {
                  const iconName = ROLE_ICONS[member.role] || "badge";
                  return (
                    <div
                      key={member.uid}
                      className="flex flex-col justify-between gap-3 px-4 py-3.5 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface sm:flex-row sm:items-center sm:px-5"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary-soft bg-primary-tint text-on-primary-tint">
                          <span
                            className="material-symbols-outlined text-[20px]"
                            aria-hidden="true"
                          >
                            {iconName}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="truncate font-headline text-[15px] font-bold text-on-surface">
                            {member.fullName}
                          </p>
                          {member.email && (
                            <p
                              dir="ltr"
                              className="truncate text-right font-mono text-[11.5px] text-ink-muted"
                            >
                              {member.email}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                        <select
                          aria-label={`صلاحية ${member.fullName}`}
                          disabled={busy}
                          value={member.role}
                          onChange={(e) => handleRequestRoleChange(member, e.target.value)}
                          className="min-h-[36px] cursor-pointer rounded-full border border-primary-soft bg-primary-tint px-3.5 font-label text-xs font-bold text-on-primary-tint outline-none transition-colors hover:border-primary focus:border-primary disabled:opacity-60"
                        >
                          {ADMIN_ROLE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>

                        <div className="flex items-center gap-1.5">
                          {member.email && (
                            <IconTooltip label="إرسال رابط تغيير كلمة المرور" align="left">
                              <button
                                type="button"
                                disabled={resetBusyUid === member.uid}
                                onClick={() => handleSendPasswordReset(member)}
                                aria-label={`إرسال رابط تغيير كلمة المرور إلى ${member.fullName}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-primary hover:bg-primary-tint hover:text-primary disabled:opacity-60"
                              >
                                <span
                                  className="material-symbols-outlined text-[18px]"
                                  aria-hidden="true"
                                >
                                  lock_reset
                                </span>
                              </button>
                            </IconTooltip>
                          )}

                          <IconTooltip label="سحب الصلاحية" align="left">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleRequestRevoke(member)}
                              aria-label={`سحب الصلاحية من ${member.fullName}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border-subtle bg-surface-container-lowest text-on-surface-variant transition-colors hover:border-danger-border hover:bg-danger-surface hover:text-danger-ink disabled:opacity-60"
                            >
                              <span
                                className="material-symbols-outlined text-[18px]"
                                aria-hidden="true"
                              >
                                person_remove
                              </span>
                            </button>
                          </IconTooltip>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Confirmation Modal */}
      <ModalDialog
        open={Boolean(pendingAction)}
        onClose={() => !busy && setPendingAction(null)}
        title={pendingAction?.title || "تأكيد الإجراء"}
        size="md"
      >
        {pendingAction && (
          <div className="flex flex-col gap-gutter-md font-body text-body-md text-on-surface">
            <FeedbackBanner type="warning" message={pendingAction.description} />

            {pendingAction.requireWord && (
              <div>
                <label
                  htmlFor="staff-confirm-word"
                  className="mb-1 block font-label text-label-lg text-on-surface"
                >
                  للتأكيد، اكتب كلمة <strong>تأكيد</strong> في الخانة التالية:
                </label>
                <input
                  id="staff-confirm-word"
                  type="text"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  placeholder="تأكيد"
                  className="w-full rounded-md border border-outline-variant bg-surface px-3.5 py-2.5 font-body text-body-md outline-none focus:border-primary"
                />
              </div>
            )}

            <div className="flex flex-wrap justify-end gap-gutter-sm">
              <button
                type="button"
                disabled={busy}
                onClick={() => setPendingAction(null)}
                className="inline-flex min-h-10 items-center rounded-md border border-outline-variant bg-surface-container-lowest px-gutter-md font-label text-label-lg text-on-surface hover:bg-surface-container-low"
              >
                إلغاء
              </button>
              <button
                type="button"
                disabled={busy || (pendingAction.requireWord && confirmWord.trim() !== "تأكيد")}
                onClick={handleConfirmPendingAction}
                className={`inline-flex min-h-10 items-center gap-gutter-xs rounded-md px-gutter-md font-label text-label-lg transition-opacity disabled:opacity-50 ${
                  pendingAction.type === "revoke"
                    ? "bg-error text-on-error"
                    : "bg-primary text-on-primary hover:bg-primary-container"
                }`}
              >
                <span
                  className={`material-symbols-outlined text-title-md ${busy ? "animate-spin" : ""}`}
                  aria-hidden="true"
                >
                  {busy ? "progress_activity" : "check"}
                </span>
                <span>تأكيد</span>
              </button>
            </div>
          </div>
        )}
      </ModalDialog>
    </AppShell>
  );
}
