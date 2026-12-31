// Note: "admins" is intentionally excluded from backup/restore to prevent privilege escalation.
export const BACKUP_COLLECTIONS = [
  "meta",
  "services",
  "engineers",
  "uniqueSyndicateIds",
  "uniquePhones",
  "requests",
  "requestAttachments",
  "certificates",
  "treasurySlots",
  "treasurySlotCounts",
  "news",
  "offers",
  "opportunities",
  "medicalNetwork",
  "complaints",
  "notifications",
  "aiLogs",
  "systemAuditLog",
  "committees",
  "libraryItems",
  "educationItems",
  "salaryGuide",
  "eventRegistrations",
  "eventRegistrationCounts",
  "serviceRatings",
];

const ALLOWED_COLLECTION_SET = new Set(BACKUP_COLLECTIONS);

/**
 * Validates and sanitizes a parsed backup JSON object before previewing or restoring.
 * Explicitly strips non-whitelisted keys (including "admins") to prevent privilege escalation.
 */
export function validateBackupObject(parsed) {
  if (!parsed || typeof parsed !== "object" || !parsed.data || typeof parsed.data !== "object") {
    throw new Error("صيغة ملف النسخة الاحتياطية غير مدعومة (حقل data مفقود).");
  }

  const sanitizedData = {};
  const counts = {};
  const skippedCollections = [];
  let totalRecords = 0;

  Object.entries(parsed.data).forEach(([key, val]) => {
    if (!ALLOWED_COLLECTION_SET.has(key)) {
      skippedCollections.push(key);
      return;
    }
    if (!val || typeof val !== "object" || Array.isArray(val)) {
      return;
    }
    const keys = Object.keys(val);
    if (keys.length === 0) return;

    sanitizedData[key] = val;
    const count = key === "meta" ? 1 : keys.length;
    counts[key] = count;
    totalRecords += count;
  });

  if (Object.keys(sanitizedData).length === 0) {
    throw new Error("الملف لا يحتوي على أي جداول تشغيلية صالحة للاستعادة.");
  }

  return {
    payload: {
      project: parsed.project || "Smart Syndicate Backup",
      exportedAt: parsed.exportedAt || "",
      data: sanitizedData,
    },
    counts,
    totalRecords,
    skippedCollections,
    exportedAt: parsed.exportedAt || "غير محدد",
    project: parsed.project || "غير محدد",
  };
}
