export const ADMIN_ROLE_LABELS = {
  super_admin: "مدير النظام",
  reviewer: "مراجع معتمد",
  committee_editor: "محرر لجنة",
};

export const ADMIN_ROLE_OPTIONS = [
  {
    value: "committee_editor",
    label: "محرر لجنة",
    icon: "edit_note",
    badgeCls: "border-primary-soft bg-primary-tint text-on-primary-tint",
    summary: "إدارة الأخبار والفعاليات، العروض والوظائف، واللجان والمحتوى المعرفي فقط.",
    restrictions: "لا يطّلع على بيانات الأعضاء أو الطلبات أو الخزينة أو الشكاوى.",
  },
  {
    value: "reviewer",
    label: "مراجع معتمد",
    icon: "fact_check",
    badgeCls: "border-success-border bg-success-tint text-success-ink",
    summary: "مراجعة الطلبات، الخزينة، الأعضاء والشهادات، الشكاوى، الإشعارات، الرادار، والمحتوى.",
    restrictions: "لا يملك إدارة الموظفين أو تعديل الخدمات أو النسخ الاحتياطي.",
  },
  {
    value: "super_admin",
    label: "مدير النظام",
    icon: "admin_panel_settings",
    badgeCls: "border-warning-border bg-warning-surface text-warning-ink",
    summary: "صلاحية كاملة على جميع أقسام المنظومة وإدارة الموظفين والنسخ الاحتياطي والاستعادة.",
    restrictions: "يُمنح لأعلى مستوى إداري فقط مع توثيق كل إجراء في سجل المساءلة.",
  },
];

const ROLE_SECTION_ACCESS = {
  super_admin: new Set([
    "overview",
    "requests",
    "treasury",
    "members",
    "news",
    "complaints",
    "notifications",
    "offers",
    "committees",
    "radar",
    "audit",
    "staff",
    "backup",
    "seed",
  ]),
  reviewer: new Set([
    "overview",
    "requests",
    "treasury",
    "members",
    "news",
    "complaints",
    "notifications",
    "offers",
    "committees",
    "radar",
    "audit",
  ]),
  committee_editor: new Set(["overview", "news", "offers", "committees"]),
};

export function canManageAdminSection(adminRole, section) {
  if (!adminRole || !Object.prototype.hasOwnProperty.call(ROLE_SECTION_ACCESS, adminRole)) {
    return false;
  }
  return ROLE_SECTION_ACCESS[adminRole].has(section);
}

/**
 * Determines whether an authenticated account must verify its email before
 * accessing portal data & APIs.
 * Admins and previously syndicate-verified engineer accounts are exempt.
 */
export function requiresEmailVerification({
  role = null,
  emailVerified = false,
  profile = null,
} = {}) {
  if (role !== "engineer") return false;
  if (emailVerified === true) return false;
  if (profile?.verifiedBySyndicate === true) return false;
  return true;
}

export const ACCESS_REVOKED_MESSAGE =
  "تم إيقاف الصلاحية الإدارية لهذا الحساب أو لا يوجد ملف عضو مسجّل له. يُرجى التواصل مع مدير النظام.";

const VALID_ADMIN_ROLES = new Set(["super_admin", "reviewer", "committee_editor"]);

/**
 * Resolves portal role & profile from /admins/{uid} and /engineers/{uid}.
 * Fails closed (role: null) when neither record exists so revoked staff accounts
 * cannot enter the engineer portal with an empty profile.
 */
export function resolveAccountAccess({
  uid = "",
  email = "",
  displayName = "",
  adminVal = null,
  engineerVal = null,
} = {}) {
  const isLegacyBool = adminVal === true;
  const isRoleObj =
    Boolean(adminVal) &&
    typeof adminVal === "object" &&
    typeof adminVal.role === "string" &&
    VALID_ADMIN_ROLES.has(adminVal.role);

  if (isLegacyBool || isRoleObj) {
    const adminRole = isLegacyBool ? "super_admin" : adminVal.role;
    const allowedCommittees = isLegacyBool
      ? null
      : adminVal.committees && typeof adminVal.committees === "object"
      ? Object.keys(adminVal.committees).filter((k) => Boolean(adminVal.committees[k]))
      : [];

    return {
      role: "admin",
      adminRole,
      allowedCommittees,
      profile: {
        id: uid,
        fullName: (isRoleObj && adminVal.fullName) || displayName || "مسؤول النقابة",
        email,
      },
      accessDeniedReason: "",
    };
  }

  if (engineerVal && typeof engineerVal === "object") {
    return {
      role: "engineer",
      adminRole: null,
      allowedCommittees: null,
      profile: engineerVal,
      accessDeniedReason: "",
    };
  }

  return {
    role: null,
    adminRole: null,
    allowedCommittees: null,
    profile: null,
    accessDeniedReason: ACCESS_REVOKED_MESSAGE,
  };
}
