import { THEME_COLORS } from "../config/theme";

const AUDIT_ENTITY_LABELS = {
  request: "الطلبات",
  treasury: "الخزينة",
  news: "الأخبار",
  offer: "العروض",
  opportunity: "الوظائف والتدريب",
  complaint: "الشكاوى",
  notification: "الإشعارات",
  member: "الأعضاء",
  certificate: "الشهادات",
  staff: "الموظفون والصلاحيات",
  backup: "النسخ الاحتياطي",
  committee: "اللجان",
  library: "المكتبة",
  education: "التعليمية",
  salary: "دليل الرواتب",
};

const REQUEST_STATUS_LABELS = {
  pending_review: "بانتظار المراجعة",
  needs_info: "مطلوب استكمال",
  awaiting_payment: "بانتظار السداد",
  issued: "معتمد وصادر",
  rejected: "مرفوض",
  draft: "مسودة",
};

const TREASURY_STATUS_LABELS = {
  booked: "محجوز",
  paid: "مدفوع وصادر",
  cancelled: "ملغي",
};

const CERT_STATUS_LABELS = {
  valid: "سارية",
  active: "سارية",
  revoked: "ملغاة",
  expired: "منتهية",
};

const COMPLAINT_STATUS_LABELS = {
  open: "مفتوحة",
  in_progress: "قيد المتابعة",
  resolved: "تم الرد والإغلاق",
};

const AI_MODULE_LABELS = {
  assistant: "نقيبي الذكي",
  doc_verify: "فحص المستندات الذكي",
  edu_helper: "المساعد التعليمي",
  content_review: "مراجعة المحتوى",
};

const HEADER_STYLE = {
  fontWeight: "bold",
  textColor: THEME_COLORS["on-primary-tint"],
  backgroundColor: THEME_COLORS["primary-tint"],
  align: "right",
  alignVertical: "center",
  height: 24,
  borderColor: THEME_COLORS["outline-variant"],
  borderStyle: "thin",
};

const CELL_BASE = {
  align: "right",
  alignVertical: "center",
  wrap: true,
};

function objectList(mapVal) {
  if (!mapVal || typeof mapVal !== "object") return [];
  return Object.entries(mapVal)
    .filter(([, val]) => val && typeof val === "object")
    .map(([id, val]) => ({ id, ...val }));
}

function safeText(value, maxLen = 400) {
  if (value === null || value === undefined || value === "") return "—";
  let str = String(value).replace(/\r\n/g, "\n").trim();
  if (!str) return "—";
  if (str.length > maxLen) str = `${str.slice(0, maxLen)}…`;
  return str;
}

function textCell(value, { forceText = false, maxLen = 400, bold = false } = {}) {
  const cell = {
    type: String,
    value: safeText(value, maxLen),
    ...CELL_BASE,
  };
  if (forceText) {
    cell.format = "@";
  }
  if (bold) {
    cell.fontWeight = "bold";
  }
  return cell;
}

function numCell(value, { bold = false } = {}) {
  const n = Number(value);
  const cell = {
    type: Number,
    value: Number.isFinite(n) ? n : 0,
    align: "right",
    alignVertical: "center",
  };
  if (bold) {
    cell.fontWeight = "bold";
  }
  return cell;
}

function fmtDate(val) {
  if (!val) return "—";
  if (typeof val === "number") {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? "—" : d.toISOString().slice(0, 16).replace("T", " ");
  }
  const s = String(val).trim();
  if (!s) return "—";
  return s.length >= 16 && s.includes("T") ? s.slice(0, 16).replace("T", " ") : s.slice(0, 19);
}

function buildSheet({ name, headers, rows, widths }) {
  const headerRow = headers.map((title) => ({
    type: String,
    value: title,
    ...HEADER_STYLE,
  }));

  const hasData = rows.length > 0;
  const bodyRows = hasData
    ? rows
    : [
        headers.map((_, idx) =>
          idx === 0
            ? textCell("لا توجد سجلات مسجّلة في هذا الجدول حتى تاريخ التصدير")
            : textCell("")
        ),
      ];

  const allRows = [headerRow, ...bodyRows];

  return {
    sheet: name.slice(0, 31),
    data: allRows,
    columns: widths.map((width) => ({ width })),
    rightToLeft: true,
    stickyRowsCount: 1,
    orientation: "landscape",
    ...(hasData
      ? {
          autoFilter: {
            from: { row: 1, column: 1 },
            to: { row: allRows.length, column: headers.length },
          },
        }
      : {}),
  };
}

/**
 * Builds an array of styled Arabic RTL worksheet definitions ready for write-excel-file.
 * Pure & deterministic so it can be unit-tested independently from Firebase/DOM.
 */
export function buildSyndicateExcelSheets(data = {}, exportedAtIso = new Date().toISOString()) {
  const engineers = objectList(data.engineers).sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  const requests = objectList(data.requests).sort((a, b) =>
    String(b.updatedAt || b.createdAt || "").localeCompare(String(a.updatedAt || a.createdAt || ""))
  );
  const treasury = objectList(data.treasurySlots).sort((a, b) =>
    String(b.date || b.createdAt || "").localeCompare(String(a.date || a.createdAt || ""))
  );
  const certificates = objectList(data.certificates).sort((a, b) =>
    String(b.issuedAt || "").localeCompare(String(a.issuedAt || ""))
  );
  const complaints = objectList(data.complaints).sort((a, b) =>
    String(b.createdAt || "").localeCompare(String(a.createdAt || ""))
  );
  const auditLogs = objectList(data.systemAuditLog).sort((a, b) =>
    String(b.at || "").localeCompare(String(a.at || ""))
  );
  const aiLogs = objectList(data.aiLogs).sort((a, b) => Number(b.timestamp || 0) - Number(a.timestamp || 0));
  const news = objectList(data.news);
  const offers = objectList(data.offers);
  const opportunities = objectList(data.opportunities);

  const activeEngineers = engineers.filter((e) => e.subscriptionStatus === "active").length;
  const pendingRequests = requests.filter((r) => r.status === "pending_review").length;
  const issuedRequests = requests.filter((r) => r.status === "issued").length;
  const paidSlots = treasury.filter((t) => t.status === "paid");
  const totalTreasuryRevenue = paidSlots.reduce((sum, t) => sum + (Number(t.fee) || 0), 0);
  const openComplaints = complaints.filter((c) => c.status !== "resolved").length;

  const summaryRows = [
    [textCell("الجهة", { bold: true }), textCell("البوابة الرقمية لنقابة المهندسين بالبحيرة")],
    [textCell("تاريخ ووقت التصدير", { bold: true }), textCell(fmtDate(exportedAtIso), { forceText: true })],
    [textCell("إجمالي المهندسين المسجلين", { bold: true }), numCell(engineers.length)],
    [textCell("الأعضاء ذوو الاشتراك الساري", { bold: true }), numCell(activeEngineers)],
    [textCell("إجمالي الطلبات الإلكترونية", { bold: true }), numCell(requests.length)],
    [textCell("طلبات بانتظار المراجعة", { bold: true }), numCell(pendingRequests)],
    [textCell("طلبات معتمدة وصادرة", { bold: true }), numCell(issuedRequests)],
    [textCell("إجمالي حجوزات الخزينة", { bold: true }), numCell(treasury.length)],
    [textCell("الإيصالات المسدّدة بالخزينة", { bold: true }), numCell(paidSlots.length)],
    [textCell("إجمالي متحصلات الخزينة (ج.م)", { bold: true }), numCell(totalTreasuryRevenue, { bold: true })],
    [textCell("الشهادات الموثّقة الصادرة", { bold: true }), numCell(certificates.length)],
    [textCell("الشكاوى والمقترحات المفتوحة", { bold: true }), numCell(openComplaints)],
    [textCell("إجمالي الشكاوى والمقترحات", { bold: true }), numCell(complaints.length)],
    [textCell("الأخبار والفعاليات", { bold: true }), numCell(news.length)],
    [textCell("العروض والخصومات", { bold: true }), numCell(offers.length)],
    [textCell("الوظائف وفرص التدريب", { bold: true }), numCell(opportunities.length)],
    [textCell("تفاعلات الذكاء الاصطناعي", { bold: true }), numCell(aiLogs.length)],
    [textCell("سجل العمليات والمساءلة", { bold: true }), numCell(auditLogs.length)],
  ];

  const engineersRows = engineers.map((eng) => [
    textCell(eng.syndicateId, { forceText: true }),
    textCell(eng.fullName),
    textCell(eng.division),
    textCell(eng.branch),
    textCell(eng.gradYear ? String(eng.gradYear) : "—", { forceText: true }),
    textCell(eng.phone, { forceText: true }),
    textCell(eng.email, { forceText: true }),
    textCell(eng.subscriptionStatus === "active" ? "ساري" : "مستحق للتجديد"),
    textCell(eng.subscriptionExpiry, { forceText: true }),
    textCell(eng.verifiedBySyndicate || eng.subscriptionStatus === "active" ? "موثّق" : "غير موثّق"),
    textCell(eng.cardCertCode, { forceText: true }),
    textCell(fmtDate(eng.createdAt), { forceText: true }),
  ]);

  const requestsRows = requests.map((req) => [
    textCell(req.referenceCode || req.id.slice(-6).toUpperCase(), { forceText: true }),
    textCell(req.serviceTitle),
    textCell(req.engineerName),
    textCell(req.syndicateId, { forceText: true }),
    textCell(req.division),
    numCell(req.fee || 0),
    textCell(REQUEST_STATUS_LABELS[req.status] || req.status),
    textCell(fmtDate(req.createdAt), { forceText: true }),
    textCell(fmtDate(req.updatedAt), { forceText: true }),
    textCell(req.receiptNumber, { forceText: true }),
    textCell(req.certCode, { forceText: true }),
    textCell(req.adminNote || req.rejectionReason || "", { maxLen: 250 }),
  ]);

  const treasuryRows = treasury.map((slot) => [
    textCell(slot.ticketCode || slot.queueNumber, { forceText: true }),
    textCell(slot.queueNum ? `#${slot.queueNum}` : "—", { forceText: true }),
    textCell(slot.engineerName),
    textCell(slot.syndicateId, { forceText: true }),
    textCell(slot.serviceTitle),
    textCell(slot.date, { forceText: true }),
    textCell(slot.timeSlot || slot.slot),
    numCell(slot.fee || 0),
    textCell(TREASURY_STATUS_LABELS[slot.status] || slot.status),
    textCell(slot.receiptNumber, { forceText: true }),
    textCell(slot.certCode, { forceText: true }),
  ]);

  const certificatesRows = certificates.map((cert) => [
    textCell(cert.certCode || cert.id, { forceText: true }),
    textCell(cert.serviceTitle || cert.title || "شهادة نقابية"),
    textCell(cert.engineerName),
    textCell(cert.syndicateId, { forceText: true }),
    textCell(cert.division),
    textCell(CERT_STATUS_LABELS[cert.status] || cert.status || "سارية"),
    textCell(fmtDate(cert.issuedAt), { forceText: true }),
    textCell(cert.receiptNumber, { forceText: true }),
  ]);

  const complaintsRows = complaints.map((item) => [
    textCell(item.type === "suggestion" ? "مقترح" : "شكوى"),
    textCell(item.subject || item.title),
    textCell(item.engineerName),
    textCell(item.syndicateId, { forceText: true }),
    textCell(item.category),
    textCell(COMPLAINT_STATUS_LABELS[item.status] || item.status),
    textCell(item.message || item.details, { maxLen: 350 }),
    textCell(item.adminReply || "", { maxLen: 350 }),
    textCell(fmtDate(item.createdAt), { forceText: true }),
  ]);

  const auditRows = auditLogs.map((entry) => [
    textCell(fmtDate(entry.at), { forceText: true }),
    textCell(entry.action),
    textCell(AUDIT_ENTITY_LABELS[entry.entity] || entry.entity),
    textCell(entry.actorName),
    textCell(entry.summary, { maxLen: 350 }),
  ]);

  const aiRows = aiLogs.map((log) => [
    textCell(fmtDate(log.timestamp), { forceText: true }),
    textCell(AI_MODULE_LABELS[log.module_type] || log.module_type),
    textCell(log.division),
    textCell(log.query_input, { maxLen: 350 }),
    textCell(log.ai_response, { maxLen: 500 }),
  ]);

  const contentRows = [
    ...news.map((n) => [
      textCell("أخبار وفعاليات"),
      textCell(n.title),
      textCell(n.committeeName || n.category),
      textCell(n.status === "published" ? "منشور" : "مسودة"),
      textCell(fmtDate(n.publishedAt || n.createdAt), { forceText: true }),
      textCell(n.expiresAt || "—", { forceText: true }),
    ]),
    ...offers.map((o) => [
      textCell("عروض وخصومات"),
      textCell(`${o.providerName || ""} — ${o.offerTitle || ""}`),
      textCell(o.discountText || o.category),
      textCell(o.status === "active" ? "ساري" : "متوقف"),
      textCell(fmtDate(o.createdAt), { forceText: true }),
      textCell(o.expiresAt || "—", { forceText: true }),
    ]),
    ...opportunities.map((j) => [
      textCell(j.type === "training" ? "تدريب" : "وظيفة"),
      textCell(`${j.title || ""} — ${j.organization || ""}`),
      textCell(j.specialization || j.location),
      textCell(j.status === "published" ? "منشور" : "مسودة"),
      textCell(fmtDate(j.createdAt), { forceText: true }),
      textCell(j.deadline || "—", { forceText: true }),
    ]),
  ];

  const sheets = [
    buildSheet({
      name: "ملخص المنظومة",
      headers: ["المؤشر", "القيمة"],
      rows: summaryRows,
      widths: [34, 42],
    }),
    buildSheet({
      name: "الأعضاء المهندسون",
      headers: [
        "رقم القيد",
        "الاسم الكامل",
        "الشعبة الهندسية",
        "الفرع",
        "سنة التخرج",
        "الهاتف",
        "البريد الإلكتروني",
        "حالة الاشتراك",
        "انتهاء الاشتراك",
        "التوثيق",
        "كود الكارنيه",
        "تاريخ التسجيل",
      ],
      rows: engineersRows,
      widths: [14, 26, 24, 14, 12, 16, 28, 16, 15, 13, 18, 18],
    }),
    buildSheet({
      name: "الطلبات",
      headers: [
        "كود الطلب",
        "الخدمة",
        "اسم المهندس",
        "رقم القيد",
        "الشعبة",
        "الرسوم (ج.م)",
        "الحالة",
        "تاريخ التقديم",
        "آخر تحديث",
        "رقم الإيصال",
        "كود الشهادة",
        "ملاحظات الإدارة",
      ],
      rows: requestsRows,
      widths: [16, 24, 24, 14, 22, 13, 18, 18, 18, 16, 18, 30],
    }),
    buildSheet({
      name: "الخزينة والإيصالات",
      headers: [
        "كود التذكرة",
        "الدور",
        "اسم المهندس",
        "رقم القيد",
        "الخدمة",
        "التاريخ",
        "الفترة",
        "الرسوم (ج.م)",
        "الحالة",
        "رقم الإيصال",
        "كود الشهادة",
      ],
      rows: treasuryRows,
      widths: [16, 10, 24, 14, 24, 14, 18, 13, 16, 16, 18],
    }),
    buildSheet({
      name: "الشهادات",
      headers: [
        "كود التحقق",
        "نوع الوثيقة",
        "اسم المهندس",
        "رقم القيد",
        "الشعبة",
        "الحالة",
        "تاريخ الإصدار",
        "رقم الإيصال",
      ],
      rows: certificatesRows,
      widths: [18, 26, 24, 14, 22, 12, 18, 16],
    }),
    buildSheet({
      name: "الشكاوى والمقترحات",
      headers: [
        "النوع",
        "الموضوع",
        "المهندس",
        "رقم القيد",
        "التصنيف",
        "الحالة",
        "التفاصيل",
        "رد الإدارة",
        "التاريخ",
      ],
      rows: complaintsRows,
      widths: [12, 24, 22, 14, 16, 16, 36, 36, 18],
    }),
    buildSheet({
      name: "سجل العمليات",
      headers: ["التوقيت", "الإجراء", "القسم", "المنفّذ", "الملخص"],
      rows: auditRows,
      widths: [18, 26, 18, 22, 42],
    }),
    buildSheet({
      name: "الذكاء الاصطناعي",
      headers: ["التوقيت", "الوحدة", "الشعبة", "الاستفسار", "الرد"],
      rows: aiRows,
      widths: [18, 20, 22, 38, 48],
    }),
    buildSheet({
      name: "الأخبار والعروض والفرص",
      headers: ["القسم", "العنوان / الجهة", "التصنيف / التفاصيل", "الحالة", "تاريخ الإنشاء", "الصلاحية"],
      rows: contentRows,
      widths: [18, 32, 24, 14, 18, 16],
    }),
  ];

  const totalRecords =
    engineers.length +
    requests.length +
    treasury.length +
    certificates.length +
    complaints.length +
    auditLogs.length +
    aiLogs.length +
    contentRows.length;

  return { sheets, totalRecords };
}
