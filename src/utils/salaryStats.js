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
