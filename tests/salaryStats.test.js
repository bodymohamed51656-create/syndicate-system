import { describe, expect, it } from "vitest";
import { computeSalaryStats } from "../src/utils/salaryStats.js";

describe("computeSalaryStats", () => {
  it("returns zeros for empty or invalid entries", () => {
    expect(computeSalaryStats([])).toEqual({
      count: 0,
      totalSampleSize: 0,
      avgMean: 0,
      overallMedian: 0,
      minSalary: 0,
      maxSalary: 0,
    });

    expect(
      computeSalaryStats([
        { meanSalary: 0, medianSalary: 10000, sampleSize: 5 },
        null,
      ]).count
    ).toBe(0);
  });

  it("computes weighted mean, even median, and min/max range accurately", () => {
    const stats = computeSalaryStats([
      { meanSalary: 10000, medianSalary: 9000, minSalary: 7000, maxSalary: 15000, sampleSize: 10 },
      { meanSalary: 20000, medianSalary: 19000, minSalary: 14000, maxSalary: 30000, sampleSize: 30 },
    ]);

    expect(stats).toEqual({
      count: 2,
      totalSampleSize: 40,
      avgMean: 17500,
      overallMedian: 14000,
      minSalary: 7000,
      maxSalary: 30000,
    });
  });

  it("computes odd median accurately", () => {
    const stats = computeSalaryStats([
      { meanSalary: 10000, medianSalary: 8000, sampleSize: 10 },
      { meanSalary: 16000, medianSalary: 15000, sampleSize: 10 },
      { meanSalary: 28000, medianSalary: 25000, sampleSize: 10 },
    ]);

    expect(stats.count).toBe(3);
    expect(stats.overallMedian).toBe(15000);
    expect(stats.avgMean).toBe(18000);
    expect(stats.minSalary).toBe(8000);
    expect(stats.maxSalary).toBe(28000);
  });
});
