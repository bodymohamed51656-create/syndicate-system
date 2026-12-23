import { get, ref } from "firebase/database";
import { db } from "../config/firebase";

const BACKUP_COLLECTIONS = [
  "meta",
  "services",
  "engineers",
  "requests",
  "certificates",
  "treasurySlots",
  "news",
  "offers",
  "opportunities",
  "medicalNetwork",
  "complaints",
  "notifications",
  "aiLogs",
];

export async function exportBackupJson() {
  const entries = await Promise.all(
    BACKUP_COLLECTIONS.map(async (name) => {
      const snap = await get(ref(db, name));
      return [name, snap.exists() ? snap.val() : {}];
    })
  );

  const data = Object.fromEntries(entries);
  const counts = {};
  let totalRecords = 0;

  Object.entries(data).forEach(([key, val]) => {
    const count = key === "meta" ? (Object.keys(val).length ? 1 : 0) : Object.keys(val).length;
    counts[key] = count;
    totalRecords += count;
  });

  const payload = {
    project: "Smart Syndicate 360 - نقابة المهندسين بالبحيرة",
    exportedAt: new Date().toISOString(),
    counts,
    data,
  };

  const dateTag = new Date().toISOString().slice(0, 10);
  const filename = `smart-syndicate-backup-${dateTag}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { filename, totalRecords, counts };
}