import { onValue, push, ref, remove, set, update } from "firebase/database";
import { db } from "../config/firebase";
import {
  EXPERIENCE_BANDS,
  SALARY_LOCATIONS,
  computeSalaryStats,
} from "../utils/salaryStats";

export { EXPERIENCE_BANDS, SALARY_LOCATIONS, computeSalaryStats };

export function subscribeSalaryGuide(callback, onError) {
  return onValue(
    ref(db, "salaryGuide"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val() || {})
        .filter(([, item]) => item && typeof item === "object")
        .map(([id, item]) => ({
          id,
          ...item,
          meanSalary: Number(item.meanSalary || 0),
          medianSalary: Number(item.medianSalary || 0),
          minSalary: Number(item.minSalary || 0),
          maxSalary: Number(item.maxSalary || 0),
          sampleSize: Number(item.sampleSize || 0),
        }))
        .sort((a, b) => String(a.specialization || "").localeCompare(String(b.specialization || ""), "ar"));
      callback(list);
    },
    onError
  );
}

export async function saveSalaryEntry(data, existingId = null) {
  const now = new Date().toISOString();
  const payload = {
    specialization: String(data.specialization || "").trim(),
    experienceBand: String(data.experienceBand || EXPERIENCE_BANDS[0]).trim(),
    location: String(data.location || SALARY_LOCATIONS[0]).trim(),
    meanSalary: Math.max(0, Number(data.meanSalary || 0)),
    medianSalary: Math.max(0, Number(data.medianSalary || 0)),
    minSalary: Math.max(0, Number(data.minSalary || 0)),
    maxSalary: Math.max(0, Number(data.maxSalary || 0)),
    sampleSize: Math.max(1, Number(data.sampleSize || 1)),
    dataSource:
      String(data.dataSource || "").trim() ||
      "بيانات استرشادية لسوق العمل الهندسي — نقابة المهندسين بالبحيرة",
    collectedAt: String(data.collectedAt || now.slice(0, 7)).trim(),
    methodology:
      String(data.methodology || "").trim() ||
      "تجميع شرائح الرواتب الشهرية الصافية بالجنيه المصري مع التمييز بين المتوسط والوسيط والنطاق التقريبي.",
    isIllustrative: data.isIllustrative !== false,
    updatedAt: now,
  };

  if (existingId) {
    await update(ref(db, `salaryGuide/${existingId}`), payload);
    return existingId;
  }

  const newRef = push(ref(db, "salaryGuide"));
  await set(newRef, { ...payload, createdAt: now });
  return newRef.key;
}

export async function deleteSalaryEntry(id) {
  await remove(ref(db, `salaryGuide/${id}`));
}
