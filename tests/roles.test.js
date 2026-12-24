import { describe, expect, it } from "vitest";
import { canManageAdminSection } from "../src/utils/roles.js";

describe("admin RBAC permissions", () => {
  it("grants full access to super_admin", () => {
    expect(canManageAdminSection("super_admin", "backup")).toBe(true);
    expect(canManageAdminSection("super_admin", "seed")).toBe(true);
    expect(canManageAdminSection("super_admin", "radar")).toBe(true);
    expect(canManageAdminSection("super_admin", "members")).toBe(true);
  });

  it("restricts reviewer from destructive maintenance tools", () => {
    expect(canManageAdminSection("reviewer", "requests")).toBe(true);
    expect(canManageAdminSection("reviewer", "treasury")).toBe(true);
    expect(canManageAdminSection("reviewer", "radar")).toBe(true);
    expect(canManageAdminSection("reviewer", "backup")).toBe(false);
    expect(canManageAdminSection("reviewer", "seed")).toBe(false);
  });

  it("limits committee_editor strictly to content sections", () => {
    expect(canManageAdminSection("committee_editor", "overview")).toBe(true);
    expect(canManageAdminSection("committee_editor", "news")).toBe(true);
    expect(canManageAdminSection("committee_editor", "offers")).toBe(true);
    expect(canManageAdminSection("committee_editor", "committees")).toBe(true);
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
