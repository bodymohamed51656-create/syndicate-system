export const ADMIN_ROLE_LABELS = {
  super_admin: "مدير النظام",
  reviewer: "مراجع معتمد",
  committee_editor: "محرر لجنة",
};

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
  ]),
  committee_editor: new Set(["overview", "news", "offers", "committees"]),
};

export function canManageAdminSection(adminRole, section) {
  if (!adminRole || !Object.prototype.hasOwnProperty.call(ROLE_SECTION_ACCESS, adminRole)) {
    return false;
  }
  return ROLE_SECTION_ACCESS[adminRole].has(section);
}
