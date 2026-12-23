import { get, ref, update } from "firebase/database";
import { db } from "../config/firebase";

export const seedData = {
  meta: {
    seeded: true,
    version: "1.0",
    syndicateName: "نقابة المهندسين الفرعية بالبحيرة",
  },
  engineers: {
    eng_001: {
      id: "eng_001",
      syndicateId: "48120",
      fullName: "م/ أحمد محمد السيد",
      division: "هندسة الحاسبات والاتصالات",
      branch: "دمنهور",
      gradYear: 2024,
      phone: "01001234567",
      email: "ahmed.eng@example.com",
      subscriptionStatus: "active",
      subscriptionExpiry: "2027-12-31",
      cardCertCode: "ENG-2026-48120",
      skills: ["React", "AI", "Cloud", "Python", "UI/UX"],
    },
    eng_002: {
      id: "eng_002",
      syndicateId: "39405",
      fullName: "م/ سارة إبراهيم علي",
      division: "الهندسة المدنية",
      branch: "كفر الدوار",
      gradYear: 2019,
      phone: "01209876543",
      email: "sara.civil@example.com",
      subscriptionStatus: "due",
      subscriptionExpiry: "2026-12-31",
      cardCertCode: "ENG-2026-39405",
      skills: ["AutoCAD", "Revit", "إدارة مشروعات", "تحليل إنشائي"],
    },
  },
  services: {
    srv_renew: {
      id: "srv_renew",
      title: "تجديد الاشتراك السنوي",
      category: "معاملات عامة",
      fee: 350,
      estimatedDays: 1,
      requiredDocs: ["صورة كارنيه النقابة", "صورة بطاقة الرقم القومي"],
      description: "تجديد العضوية السنوية وتحديث حالة الكارنيه الرقمي.",
    },
    srv_cert: {
      id: "srv_cert",
      title: "استخراج شهادة قيد",
      category: "مزاولة المهنة",
      fee: 150,
      estimatedDays: 1,
      requiredDocs: ["صورة بطاقة الرقم القومي", "صورة كارنيه النقابة"],
      description: "شهادة قيد رقمية موثقة برمز QR للتحقق الفوري.",
    },
    srv_to_whom: {
      id: "srv_to_whom",
      title: "إفادة لمن يهمه الأمر",
      category: "مزاولة المهنة",
      fee: 100,
      estimatedDays: 1,
      requiredDocs: ["صورة كارنيه النقابة"],
      description: "خطاب رسمي موجه للبنوك أو السفارات أو جهات العمل.",
    },
    srv_card: {
      id: "srv_card",
      title: "بدل فاقد / تجديد كارنيه",
      category: "معاملات عامة",
      fee: 200,
      estimatedDays: 3,
      requiredDocs: ["صورة شخصية حديثة", "صورة بطاقة الرقم القومي"],
      description: "إعادة إصدار بطاقة العضوية النقابية.",
    },
    srv_medical: {
      id: "srv_medical",
      title: "طلب موافقة طبية / روشتة",
      category: "رعاية صحية",
      fee: 0,
      estimatedDays: 1,
      requiredDocs: ["صورة الروشتة أو التقرير الطبي", "صورة كارنيه العلاج"],
      description: "مراجعة أولية ذكية للروشتات وطلب موافقة الشبكة الطبية.",
    },
    srv_update: {
      id: "srv_update",
      title: "تحديث بيانات العضوية",
      category: "معاملات عامة",
      fee: 0,
      estimatedDays: 1,
      requiredDocs: ["صورة بطاقة الرقم القومي أو شهادة المهارة"],
      description: "تحديث رقم الهاتف والعنوان والمهارات والتخصص.",
    },
  },
  requests: {
    req_1001: {
      id: "req_1001",
      requestNumber: "REQ-2026-1001",
      engineerId: "eng_001",
      engineerName: "م/ أحمد محمد السيد",
      serviceId: "srv_cert",
      serviceTitle: "استخراج شهادة قيد",
      fee: 150,
      status: "issued",
      notes: "مطلوبة لتقديمها لجهة عمل.",
      adminNote: "تم اعتماد المستندات وإصدار الشهادة الرقمية.",
      paymentMethod: "online_demo",
      certCode: "BEH-2026-1001",
      createdAt: "2026-12-18T10:30:00Z",
      aiPrecheck: {
        isClear: true,
        docMatches: true,
        extractedName: "أحمد محمد السيد",
        extractedId: "48120",
        summary: "المستند واضح ومطابق لبيانات المهندس المسجلة.",
      },
      auditLog: [
        { action: "تقديم الطلب والفحص الذكي المبدئي", by: "المهندس", at: "2026-12-18T10:30:00Z" },
        { action: "اعتماد المراجعة والموافقة", by: "موظف النقابة", at: "2026-12-18T11:15:00Z" },
        { action: "تأكيد السداد وإصدار الشهادة", by: "النظام", at: "2026-12-18T11:20:00Z" },
      ],
    },
    req_1002: {
      id: "req_1002",
      requestNumber: "REQ-2026-1002",
      engineerId: "eng_002",
      engineerName: "م/ سارة إبراهيم علي",
      serviceId: "srv_medical",
      serviceTitle: "طلب موافقة طبية / روشتة",
      fee: 0,
      status: "pending_review",
      notes: "أشعة مقطعية بمستشفى الدرة التخصصي بدمنهور.",
      adminNote: "",
      paymentMethod: "",
      certCode: "",
      createdAt: "2026-12-20T09:15:00Z",
      aiPrecheck: {
        isClear: true,
        docMatches: true,
        extractedName: "سارة إبراهيم علي",
        extractedId: "39405",
        summary: "صورة الروشتة واضحة ومؤرخة بتاريخ حديث؛ يُنصح بمطابقة ختم الطبيب.",
      },
      auditLog: [
        { action: "تقديم الطلب والفحص الذكي المبدئي", by: "المهندس", at: "2026-12-20T09:15:00Z" },
      ],
    },
  },
  certificates: {
    "ENG-2026-48120": {
      certCode: "ENG-2026-48120",
      type: "بطاقة عضوية رقمية",
      engineerId: "eng_001",
      engineerName: "م/ أحمد محمد السيد",
      syndicateId: "48120",
      division: "هندسة الحاسبات والاتصالات",
      branch: "دمنهور",
      receiptNumber: "SUB-2026-48120",
      issuedAt: "2026-01-15",
      expiresAt: "2027-12-31",
      status: "valid",
    },
    "ENG-2026-39405": {
      certCode: "ENG-2026-39405",
      type: "بطاقة عضوية رقمية",
      engineerId: "eng_002",
      engineerName: "م/ سارة إبراهيم علي",
      syndicateId: "39405",
      division: "الهندسة المدنية",
      branch: "كفر الدوار",
      receiptNumber: "SUB-2026-39405",
      issuedAt: "2026-01-04",
      expiresAt: "2026-12-31",
      status: "valid",
    },
    "BEH-2026-1001": {
      certCode: "BEH-2026-1001",
      type: "شهادة قيد رقمية",
      engineerId: "eng_001",
      engineerName: "م/ أحمد محمد السيد",
      syndicateId: "48120",
      division: "هندسة الحاسبات والاتصالات",
      branch: "دمنهور",
      receiptNumber: "RCP-90451",
      issuedAt: "2026-12-18",
      expiresAt: "2027-03-18",
      status: "valid",
    },
  },
  treasurySlots: {
    slot_01: {
      id: "slot_01",
      date: "2026-12-21",
      time: "10:30",
      queueNumber: 1001,
      requestId: "req_1001",
      engineerName: "م/ أحمد محمد السيد",
      status: "completed",
    },
  },
  medicalNetwork: {
    med_01: {
      id: "med_01",
      name: "مستشفى دمنهور التخصصي",
      city: "دمنهور",
      category: "مستشفى",
      discountRate: 25,
      phone: "0453310000",
    },
    med_02: {
      id: "med_02",
      name: "معامل المختبر — فرع كفر الدوار",
      city: "كفر الدوار",
      category: "معمل تحاليل",
      discountRate: 30,
      phone: "0452214455",
    },
    med_03: {
      id: "med_03",
      name: "مركز النيل للأشعة — إيتاي البارود",
      city: "إيتاي البارود",
      category: "مركز أشعة",
      discountRate: 20,
      phone: "0453437788",
    },
    med_04: {
      id: "med_04",
      name: "صيدليات العزبي — كوم حمادة",
      city: "كوم حمادة",
      category: "صيدلية",
      discountRate: 15,
      phone: "0453681122",
    },
    med_05: {
      id: "med_05",
      name: "مستشفى رشيد المركزي — القسم الفندقي",
      city: "رشيد",
      category: "مستشفى",
      discountRate: 20,
      phone: "0452923344",
    },
  },
  opportunities: {
    opp_01: {
      id: "opp_01",
      title: "دورة تطبيقات الذكاء الاصطناعي في الأنظمة الهندسية",
      type: "دورة تدريبية",
      targetDivision: "هندسة الحاسبات والاتصالات",
      requiredSkills: ["AI", "Python", "React"],
      deadline: "2027-01-30",
      provider: "مركز تدريب نقابة البحيرة",
    },
    opp_02: {
      id: "opp_02",
      title: "مهندس واجهات أمامية (Frontend React)",
      type: "وظيفة",
      targetDivision: "هندسة الحاسبات والاتصالات",
      requiredSkills: ["React", "UI/UX", "Cloud"],
      deadline: "2027-01-15",
      provider: "شركة دلتا سوفت للحلول الرقمية",
    },
    opp_03: {
      id: "opp_03",
      title: "دورة BIM والنمذجة الإنشائية بـ Revit",
      type: "دورة تدريبية",
      targetDivision: "الهندسة المدنية",
      requiredSkills: ["Revit", "AutoCAD", "تحليل إنشائي"],
      deadline: "2027-02-05",
      provider: "لجنة التدريب والتطوير المهني",
    },
  },
  aiLogs: {
    log_01: {
      question: "ما هي الأوراق المطلوبة لتجديد الاشتراك السنوي؟",
      category: "اشتراكات",
      timestamp: "2026-12-19T14:00:00Z",
    },
    log_02: {
      question: "كيف أستخرج موافقة أشعة في دمنهور؟",
      category: "رعاية صحية",
      timestamp: "2026-12-19T18:20:00Z",
    },
    log_03: {
      question: "مواعيد عمل خزينة النقابة في كفر الدوار؟",
      category: "مواعيد ومقرات",
      timestamp: "2026-12-20T08:40:00Z",
    },
  },
};

export async function seedDatabase(force = false) {
  const seededSnap = await get(ref(db, "meta/seeded"));
  if (seededSnap.exists() && !force) {
    return { status: "exists", message: "البيانات التجريبية مرفوعة مسبقاً في قاعدة البيانات." };
  }

  const updates = {};
  Object.entries(seedData).forEach(([collection, value]) => {
    if (collection === "meta") {
      updates["meta"] = value;
      return;
    }
    if (value && typeof value === "object") {
      Object.entries(value).forEach(([id, record]) => {
        updates[`${collection}/${id}`] = record;
      });
    }
  });

  await update(ref(db), updates);
  return { status: "seeded", message: "تم رفع البيانات التجريبية إلى Firebase بنجاح." };
}