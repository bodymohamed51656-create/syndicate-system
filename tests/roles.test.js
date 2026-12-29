import { describe, expect, it } from "vitest";
import {
  ACCESS_REVOKED_MESSAGE,
  canManageAdminSection,
  resolveAccountAccess,
} from "../src/utils/roles.js";

describe("admin RBAC permissions", () => {
  it("grants full access to super_admin", () => {
    expect(canManageAdminSection("super_admin", "backup")).toBe(true);
    expect(canManageAdminSection("super_admin", "seed")).toBe(true);
    expect(canManageAdminSection("super_admin", "radar")).toBe(true);
    expect(canManageAdminSection("super_admin", "members")).toBe(true);
    expect(canManageAdminSection("super_admin", "audit")).toBe(true);
    expect(canManageAdminSection("super_admin", "staff")).toBe(true);
  });

  it("restricts reviewer from destructive maintenance tools and staff management", () => {
    expect(canManageAdminSection("reviewer", "requests")).toBe(true);
    expect(canManageAdminSection("reviewer", "treasury")).toBe(true);
    expect(canManageAdminSection("reviewer", "radar")).toBe(true);
    expect(canManageAdminSection("reviewer", "audit")).toBe(true);
    expect(canManageAdminSection("reviewer", "staff")).toBe(false);
    expect(canManageAdminSection("reviewer", "backup")).toBe(false);
    expect(canManageAdminSection("reviewer", "seed")).toBe(false);
  });

  it("limits committee_editor strictly to content sections and denies audit log", () => {
    expect(canManageAdminSection("committee_editor", "overview")).toBe(true);
    expect(canManageAdminSection("committee_editor", "news")).toBe(true);
    expect(canManageAdminSection("committee_editor", "offers")).toBe(true);
    expect(canManageAdminSection("committee_editor", "committees")).toBe(true);
    expect(canManageAdminSection("committee_editor", "audit")).toBe(false);
    expect(canManageAdminSection("committee_editor", "staff")).toBe(false);
    expect(canManageAdminSection("committee_editor", "treasury")).toBe(false);
    expect(canManageAdminSection("committee_editor", "members")).toBe(false);
    expect(canManageAdminSection("committee_editor", "backup")).toBe(false);
  });

  it("fails closed when adminRole is missing or unknown", () => {
    expect(canManageAdminSection(undefined, "backup")).toBe(false);
    expect(canManageAdminSection(null, "overview")).toBe(false);
    expect(canManageAdminSection("unknown_role", "seed")).toBe(false);
    expect(canManageAdminSection("toString", "overview")).toBe(false);
  });
});

describe("account access resolution (revoked staff guard)", () => {
  it("resolves valid admin roles including legacy boolean super_admin", () => {
    const legacy = resolveAccountAccess({
      uid: "adm1",
      email: "root@syndicate.org",
      adminVal: true,
    });
    expect(legacy.role).toBe("admin");
    expect(legacy.adminRole).toBe("super_admin");
    expect(legacy.accessDeniedReason).toBe("");

    const editor = resolveAccountAccess({
      uid: "adm2",
      email: "editor@syndicate.org",
      adminVal: { role: "committee_editor", fullName: "محرر أخبار" },
    });
    expect(editor.role).toBe("admin");
    expect(editor.adminRole).toBe("committee_editor");
    expect(editor.profile.fullName).toBe("محرر أخبار");
  });

  it("resolves registered engineer profiles cleanly", () => {
    const eng = resolveAccountAccess({
      uid: "eng1",
      email: "eng@example.com",
      engineerVal: { id: "eng1", fullName: "م/ أحمد علي", syndicateId: "1234" },
    });
    expect(eng.role).toBe("engineer");
    expect(eng.profile.syndicateId).toBe("1234");
    expect(eng.accessDeniedReason).toBe("");
  });

  it("blocks revoked staff accounts that have neither an admin nor an engineer record", () => {
    const revoked = resolveAccountAccess({
      uid: "revoked-staff-uid",
      email: "former@example.com",
      adminVal: null,
      engineerVal: null,
    });
    expect(revoked.role).toBeNull();
    expect(revoked.profile).toBeNull();
    expect(revoked.accessDeniedReason).toBe(ACCESS_REVOKED_MESSAGE);
  });

  it("blocks invalid admin role objects when no engineer profile exists", () => {
    const invalid = resolveAccountAccess({
      uid: "bad-role-uid",
      email: "bad@example.com",
      adminVal: { role: "hacker" },
      engineerVal: null,
    });
    expect(invalid.role).toBeNull();
    expect(invalid.accessDeniedReason).toBe(ACCESS_REVOKED_MESSAGE);
  });
});
