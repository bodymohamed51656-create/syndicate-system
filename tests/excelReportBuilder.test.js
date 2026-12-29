import { describe, expect, it } from "vitest";
import writeExcelFile from "write-excel-file/universal-single-thread";
import { buildSyndicateExcelSheets } from "../src/utils/excelReportBuilder.js";

describe("Excel syndicate report builder", () => {
  it("builds 9 RTL Arabic worksheets with valid tab names and accurate summary KPIs", async () => {
    const sampleData = {
      engineers: {
        eng1: {
          syndicateId: "001234",
          fullName: "م/ أحمد علي",
          division: "الهندسة المدنية",
          branch: "دمنهور",
          gradYear: 2020,
          phone: "01012345678",
          email: "ahmed@example.com",
          subscriptionStatus: "active",
          subscriptionExpiry: "2027-01-01",
          verifiedBySyndicate: true,
          cardCertCode: "BEH-2026-1001",
          createdAt: "2026-01-15T10:00:00.000Z",
        },
      },
      requests: {
        req1: {
          referenceCode: "REQ-2026-101",
          serviceTitle: "استخراج شهادة قيد",
          engineerName: "م/ أحمد علي",
          syndicateId: "001234",
          division: "الهندسة المدنية",
          fee: 150,
          status: "issued",
          receiptNumber: "RCP-2026-01",
          certCode: "BEH-2026-2001",
          createdAt: "2026-02-01T09:00:00.000Z",
          updatedAt: "2026-02-02T11:30:00.000Z",
        },
        req2: {
          referenceCode: "REQ-2026-102",
          serviceTitle: "تحديث بيانات",
          engineerName: "م/ أحمد علي",
          syndicateId: "001234",
          division: "الهندسة المدنية",
          fee: 0,
          status: "pending_review",
          createdAt: "2026-02-05T09:00:00.000Z",
        },
      },
      treasurySlots: {
        slot1: {
          ticketCode: "TR-01",
          queueNum: 1,
          engineerName: "م/ أحمد علي",
          syndicateId: "001234",
          serviceTitle: "استخراج شهادة قيد",
          date: "2026-02-02",
          timeSlot: "10:00 - 11:00",
          fee: 150,
          status: "paid",
          receiptNumber: "RCP-2026-01",
          certCode: "BEH-2026-2001",
        },
      },
      certificates: {
        "BEH-2026-2001": {
          certCode: "BEH-2026-2001",
          serviceTitle: "شهادة قيد",
          engineerName: "م/ أحمد علي",
          syndicateId: "001234",
          division: "الهندسة المدنية",
          status: "valid",
          issuedAt: "2026-02-02T11:30:00.000Z",
          receiptNumber: "RCP-2026-01",
        },
      },
      complaints: {},
      systemAuditLog: {
        aud1: {
          at: "2026-02-02T11:30:00.000Z",
          action: "إصدار شهادة",
          entity: "requests",
          actorName: "مدير النظام",
          summary: "اعتماد الطلب REQ-2026-101",
        },
      },
      aiLogs: {
        ai1: {
          timestamp: Date.UTC(2026, 1, 2, 12, 0, 0),
          module_type: "assistant",
          division: "الهندسة المدنية",
          query_input: "ما رسوم شهادة القيد؟",
          ai_response: "رسوم شهادة القيد 150 جنيهاً.",
        },
      },
      news: {
        n1: { title: "ندوة هندسية", category: "فعاليات", status: "published", createdAt: "2026-02-01" },
      },
      offers: {},
      opportunities: {},
    };

    const { sheets, totalRecords } = buildSyndicateExcelSheets(
      sampleData,
      "2026-02-06T08:00:00.000Z"
    );

    expect(sheets).toHaveLength(9);
    expect(totalRecords).toBe(8);

    sheets.forEach((sheet) => {
      expect(sheet.sheet.length).toBeLessThanOrEqual(31);
      expect(sheet.rightToLeft).toBe(true);
      expect(sheet.stickyRowsCount).toBe(1);
      expect(sheet.orientation).toBe("landscape");
      expect(sheet.data.length).toBeGreaterThanOrEqual(2);
    });

    // Leading-zero phone & syndicateId must preserve text format "@"
    const membersSheet = sheets.find((s) => s.sheet === "الأعضاء المهندسون");
    expect(membersSheet.data[1][0].value).toBe("001234");
    expect(membersSheet.data[1][0].format).toBe("@");
    expect(membersSheet.data[1][5].value).toBe("01012345678");
    expect(membersSheet.data[1][5].format).toBe("@");

    // Empty sheet omits autoFilter and renders friendly empty row
    const complaintsSheet = sheets.find((s) => s.sheet === "الشكاوى والمقترحات");
    expect(complaintsSheet.autoFilter).toBeUndefined();
    expect(membersSheet.autoFilter).toEqual({
      from: { row: 1, column: 1 },
      to: { row: 2, column: 12 },
    });

    // End-to-end binary .xlsx generation check (ZIP header "PK")
    const buf = await writeExcelFile(sheets, {
      fontFamily: "Calibri",
      fontSize: 11,
    }).toArrayBuffer();
    const bytes = new Uint8Array(buf);
    expect(bytes.length).toBeGreaterThan(2000);
    expect(bytes[0]).toBe(0x50); // 'P'
    expect(bytes[1]).toBe(0x4b); // 'K'
  });

  it("handles completely empty database snapshot safely without crashing", async () => {
    const { sheets, totalRecords } = buildSyndicateExcelSheets({}, "2026-02-06T08:00:00.000Z");
    expect(sheets).toHaveLength(9);
    expect(totalRecords).toBe(0);

    const buf = await writeExcelFile(sheets).toArrayBuffer();
    expect(buf.byteLength).toBeGreaterThan(1000);
  });
});
