const VALID_ROLES = new Set(["super_admin", "reviewer", "committee_editor"]);
const ROLE_ORDER = { super_admin: 0, reviewer: 1, committee_editor: 2 };

export function isValidAdminRole(role) {
  return typeof role === "string" && VALID_ROLES.has(role);
}

/**
 * Normalizes a raw /admins/{uid} entry (legacy boolean `true` or structured object).
 */
export function normalizeAdminEntry(uid, rawVal) {
  if (!uid) return null;
  if (rawVal === true) {
    return {
      uid,
      role: "super_admin",
      fullName: "مدير النظام (حساب أساسي)",
      email: "",
      assignedBy: "تهيئة النظام",
      createdAt: "",
      updatedAt: "",
      isLegacy: true,
    };
  }
  if (!rawVal || typeof rawVal !== "object" || !isValidAdminRole(rawVal.role)) {
    return null;
  }
  return {
    uid,
    role: rawVal.role,
    fullName: String(rawVal.fullName || "موظف إداري").trim(),
    email: String(rawVal.email || "").trim().toLowerCase(),
    assignedBy: String(rawVal.assignedBy || "").trim(),
    createdAt: String(rawVal.createdAt || ""),
    updatedAt: String(rawVal.updatedAt || ""),
    isLegacy: false,
  };
}

export function normalizeAdminsMap(rawObj) {
  if (!rawObj || typeof rawObj !== "object") return [];
  return Object.entries(rawObj)
    .map(([uid, val]) => normalizeAdminEntry(uid, val))
    .filter(Boolean)
    .sort((a, b) => {
      const ra = ROLE_ORDER[a.role] ?? 9;
      const rb = ROLE_ORDER[b.role] ?? 9;
      if (ra !== rb) return ra - rb;
      return a.fullName.localeCompare(b.fullName, "ar");
    });
}

export function countSuperAdmins(staffList = []) {
  return (Array.isArray(staffList) ? staffList : []).filter((s) => s?.role === "super_admin").length;
}

/**
 * Guards against self-lockout and removing/demoting the last super_admin.
 * Pass nextRole = null when revoking admin access completely.
 */
export function canModifyStaffMember({
  targetUid,
  currentUid,
  currentRole,
  nextRole = null,
  staffList = [],
}) {
  if (!targetUid) {
    return { ok: false, reason: "معرّف الموظف غير صالح." };
  }
  if (currentUid && targetUid === currentUid) {
    return {
      ok: false,
      reason: "لا يمكنك تعديل أو سحب صلاحية حسابك الحالي حتى لا تفقد الوصول للوحة الإدارة.",
    };
  }
  if (nextRole !== null && !isValidAdminRole(nextRole)) {
    return { ok: false, reason: "الدور الإداري المختار غير صالح." };
  }
  if (
    currentRole === "super_admin" &&
    nextRole !== "super_admin" &&
    countSuperAdmins(staffList) <= 1
  ) {
    return {
      ok: false,
      reason: "لا يمكن خفض أو إزالة آخر مدير نظام (super_admin) في المنظومة.",
    };
  }
  return { ok: true };
}
