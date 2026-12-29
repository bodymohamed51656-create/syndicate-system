import { describe, expect, it } from "vitest";
import { canManageAdminSection } from "../src/utils/roles.js";
import {
  canModifyStaffMember,
  countSuperAdmins,
  normalizeAdminEntry,
  normalizeAdminsMap,
} from "../src/utils/staffHelpers.js";

describe("staff role permissions & safety guards", () => {
  it("grants staff management to super_admin only and audit log visibility to super_admin/reviewer only", () => {
    expect(canManageAdminSection("super_admin", "staff")).toBe(true);
    expect(canManageAdminSection("reviewer", "staff")).toBe(false);
    expect(canManageAdminSection("committee_editor", "staff")).toBe(false);
    expect(canManageAdminSection(null, "staff")).toBe(false);

    expect(canManageAdminSection("super_admin", "audit")).toBe(true);
    expect(canManageAdminSection("reviewer", "audit")).toBe(true);
    expect(canManageAdminSection("committee_editor", "audit")).toBe(false);
  });

  it("normalizes legacy boolean and structured admin records in priority order", () => {
    const list = normalizeAdminsMap({
      uid_ed: { role: "committee_editor", fullName: "أ/ سلمى", email: "SALMA@EXAMPLE.COM" },
      uid_root: true,
      uid_rev: { role: "reviewer", fullName: "أ/ كريم", email: "karim@example.com" },
      uid_bad: { role: "invalid_role", fullName: "خطأ" },
    });

    expect(list).toHaveLength(3);
    expect(list[0]).toMatchObject({ uid: "uid_root", role: "super_admin", isLegacy: true });
    expect(list[1]).toMatchObject({ uid: "uid_rev", role: "reviewer", isLegacy: false });
    expect(list[2]).toMatchObject({
      uid: "uid_ed",
      role: "committee_editor",
      email: "salma@example.com",
    });
    expect(countSuperAdmins(list)).toBe(1);
    expect(normalizeAdminEntry("", true)).toBeNull();
  });

  it("blocks self-modification and removing or demoting the last super_admin", () => {
    const singleSuperList = [
      { uid: "admin_1", role: "super_admin" },
      { uid: "rev_1", role: "reviewer" },
    ];

    expect(
      canModifyStaffMember({
        targetUid: "admin_1",
        currentUid: "admin_1",
        currentRole: "super_admin",
        nextRole: null,
        staffList: singleSuperList,
      }).ok
    ).toBe(false);

    expect(
      canModifyStaffMember({
        targetUid: "admin_1",
        currentUid: "other_admin",
        currentRole: "super_admin",
        nextRole: "reviewer",
        staffList: singleSuperList,
      }).ok
    ).toBe(false);

    expect(
      canModifyStaffMember({
        targetUid: "rev_1",
        currentUid: "admin_1",
        currentRole: "reviewer",
        nextRole: "committee_editor",
        staffList: singleSuperList,
      }).ok
    ).toBe(true);

    const twoSuperList = [
      { uid: "admin_1", role: "super_admin" },
      { uid: "admin_2", role: "super_admin" },
    ];
    expect(
      canModifyStaffMember({
        targetUid: "admin_2",
        currentUid: "admin_1",
        currentRole: "super_admin",
        nextRole: null,
        staffList: twoSuperList,
      }).ok
    ).toBe(true);
  });
});
