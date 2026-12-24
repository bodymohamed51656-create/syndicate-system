import { onValue, push, ref, remove, set, update } from "firebase/database";
import { db } from "../config/firebase";

export const EXPERIENCE_BANDS = [
  "0-2 سنة",
  "3-5 سنوات",
  "6-10 سنوات",
  "+10 سنوات",
];

export const SALARY_LOCATIONS = [
  "البحيرة / الدلتا",
  "الإسكندرية",
  "القاهرة الكبرى",
];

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

/**
 * Computes statistical summary across filtered salary guide entries.
 * Clearly distinguishes Mean (weighted by sampleSize), Median of medians, and overall Range.
 */
export function computeSalaryStats(entries = []) {
  const valid = (Array.isArray(entries) ? entries : []).filter(
    (e) => e && Number(e.meanSalary) > 0 && Number(e.medianSalary) > 0
  );

  if (valid.length === 0) {
    return {
      count: 0,
      totalSampleSize: 0,
      avgMean: 0,
      overallMedian: 0,
      minSalary: 0,
      maxSalary: 0,
    };
  }

  let weightedMeanSum = 0;
  let totalSampleSize = 0;
  let minSalary = Infinity;
  let maxSalary = -Infinity;
  const medians = [];

  valid.forEach((e) => {
    const sample = Math.max(1, Number(e.sampleSize || 1));
    weightedMeanSum += Number(e.meanSalary) * sample;
    totalSampleSize += Number(e.sampleSize || 0);
    medians.push(Number(e.medianSalary));

    const entryMin = Number(e.minSalary || e.medianSalary);
    const entryMax = Number(e.maxSalary || e.meanSalary);
    if (entryMin < minSalary) minSalary = entryMin;
    if (entryMax > maxSalary) maxSalary = entryMax;
  });

  const weightDenom = totalSampleSize > 0 ? totalSampleSize : valid.length;
  const avgMean = Math.round(weightedMeanSum / weightDenom);

  medians.sort((a, b) => a - b);
  const mid = Math.floor(medians.length / 2);
  const overallMedian =
    medians.length % 2 === 1
      ? Math.round(medians[mid])
      : Math.round((medians[mid - 1] + medians[mid]) / 2);

  return {
    count: valid.length,
    totalSampleSize,
    avgMean,
    overallMedian,
    minSalary: Number.isFinite(minSalary) ? Math.round(minSalary) : 0,
    maxSalary: Number.isFinite(maxSalary) ? Math.round(maxSalary) : 0,
  };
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
      "بيانات استرشادية تجريبية لأغراض العرض الأولي بالمسابقة",
    collectedAt: String(data.collectedAt || now.slice(0, 7)).trim(),
    methodology:
      String(data.methodology || "").trim() ||
      "تجميع شرائح مجهولة الهوية مع التمييز بين المتوسط الحسابي والوسيط والنطاق التقريبي.",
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
