import { get, ref, set, update } from "firebase/database";
import { db } from "../config/firebase";

export const OFFICIAL_SERVICE_CATEGORIES = [
  "مزاولة المهنة والشهادات",
  "الرعاية الطبية والاجتماعية",
  "الرحلات والنادي والترفيه",
  "الإسكان والمشروعات",
  "التدريب والمعاملات النقابية",
];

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
      verifiedBySyndicate: true,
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
  uniqueSyndicateIds: {
    "48120": "eng_001",
    "39405": "eng_002",
  },
  uniquePhones: {
    "01001234567": "eng_001",
    "01209876543": "eng_002",
  },
  services: {
    srv_cert: {
      id: "srv_cert",
      title: "استخراج شهادة قيد",
      category: "مزاولة المهنة والشهادات",
      fee: 150,
      estimatedDays: 1,
      requiredDocs: ["صورة بطاقة الرقم القومي", "صورة كارنيه النقابة"],
      description: "شهادة قيد رسمية رقمية موثقة برمز QR للتحقق الفوري.",
    },
    srv_to_whom: {
      id: "srv_to_whom",
      title: "إفادة لمن يهمه الأمر",
      category: "مزاولة المهنة والشهادات",
      fee: 100,
      estimatedDays: 1,
      requiredDocs: ["صورة كارنيه النقابة"],
      description: "خطاب رسمي موثق موجه للبنوك أو السفارات أو جهات العمل.",
    },
    srv_eng_approval: {
      id: "srv_eng_approval",
      title: "شهادة إشراف هندسي / اعتماد لوحات",
      category: "مزاولة المهنة والشهادات",
      fee: 250,
      estimatedDays: 2,
      requiredDocs: ["صورة اللوحة أو التقرير الهندسي", "صورة كارنيه النقابة"],
      description: "تقديم طلب إصدار شهادة إشراف هندسي أو اعتماد لوحات وتقارير فنية بمقر النقابة الفرعية بالبحيرة.",
    },
    srv_medical: {
      id: "srv_medical",
      title: "طلب موافقة تحويل طبي / روشتة",
      category: "الرعاية الطبية والاجتماعية",
      fee: 0,
      estimatedDays: 1,
      requiredDocs: ["صورة الروشتة أو التقرير الطبي", "صورة كارنيه العلاج"],
      description: "تقديم الروشتة أو التقرير الطبي للحصول على موافقة تحويل للجهات المتعاقدة بالشبكة الطبية.",
    },
    srv_children_award: {
      id: "srv_children_award",
      title: "تكريم ومنحة تفوق أبناء المهندسين",
      category: "الرعاية الطبية والاجتماعية",
      fee: 0,
      estimatedDays: 2,
      requiredDocs: ["شهادة التفوق الدراسي", "صورة كارنيه النقابة"],
      description: "التقديم في حفل التكريم السنوي ومنح التفوق الدراسي لأبناء المهندسين بجميع المراحل التعليمية.",
    },
    srv_trips: {
      id: "srv_trips",
      title: "حجز رحلات ومصايف وحفلات النقابة",
      category: "الرحلات والنادي والترفيه",
      fee: 300,
      estimatedDays: 1,
      requiredDocs: ["صورة كارنيه النقابة", "صورة بطاقة الرقم القومي"],
      description: "حجز الرحلات العائلية والمصايف المدعومة وحفلات نقابة المهندسين الفرعية بالبحيرة.",
    },
    srv_club_hall: {
      id: "srv_club_hall",
      title: "حجز قاعات نادي المهندسين بالبحيرة",
      category: "الرحلات والنادي والترفيه",
      fee: 250,
      estimatedDays: 1,
      requiredDocs: ["صورة كارنيه النقابة", "صورة بطاقة الرقم القومي"],
      description: "حجز قاعات المناسبات والاجتماعات والأنشطة الاجتماعية والرياضية بنادي المهندسين.",
    },
    srv_housing: {
      id: "srv_housing",
      title: "تسجيل رغبة في مشروعات الإسكان بالبحيرة",
      category: "الإسكان والمشروعات",
      fee: 0,
      estimatedDays: 2,
      requiredDocs: ["صورة كارنيه النقابة", "صورة بطاقة الرقم القومي"],
      description: "تسجيل رغبة الحجز والاستعلام عن طروحات الوحدات السكنية والمشروعات العقارية التابعة للجنة الإسكان.",
    },
    srv_training_reg: {
      id: "srv_training_reg",
      title: "التسجيل في الدورات والمسابقات الهندسية",
      category: "التدريب والمعاملات النقابية",
      fee: 0,
      estimatedDays: 1,
      requiredDocs: ["صورة كارنيه النقابة"],
      description: "التسجيل في البرامج التدريبية وورش العمل والمسابقات التقنية التي تنظمها لجان النقابة.",
    },
    srv_update: {
      id: "srv_update",
      title: "تحديث بيانات العضوية والتخصص والمهارات",
      category: "التدريب والمعاملات النقابية",
      fee: 0,
      estimatedDays: 1,
      requiredDocs: ["صورة بطاقة الرقم القومي أو شهادة المهارة"],
      description: "تحديث رقم الهاتف والعنوان والمهارات الفنية والتخصص الهندسي بسجل العضوية.",
    },
  },
  requests: {
    req_1001: {
      id: "req_1001",
      referenceCode: "REQ-2026-1001",
      engineerId: "eng_001",
      engineerName: "م/ أحمد محمد السيد",
      syndicateId: "48120",
      division: "هندسة الحاسبات والاتصالات",
      branch: "دمنهور",
      serviceId: "srv_cert",
      serviceTitle: "استخراج شهادة قيد",
      serviceCategory: "مزاولة المهنة والشهادات",
      fee: 150,
      status: "issued",
      notes: "مطلوبة لتقديمها لجهة عمل.",
      adminNote: "تم اعتماد المستندات وإصدار الشهادة الرقمية.",
      receiptNumber: "RCP-90451",
      paymentMethod: "treasury",
      certCode: "BEH-2026-1001",
      createdAt: "2026-12-18T10:30:00Z",
      updatedAt: "2026-12-18T11:20:00Z",
      submittedAt: "2026-12-18T10:30:00Z",
      aiPrecheck: {
        isClear: true,
        looksLikeRequestedDoc: true,
        confidence: "high",
        recommendation: "pass",
        issues: [],
        summary: "المستند واضح ومطابق ظاهرياً لبيانات الطلب.",
      },
      auditLog: {
        log_1: { action: "تقديم الطلب والفحص الذكي المبدئي", status: "pending_review", by: "المهندس", role: "engineer", at: "2026-12-18T10:30:00Z" },
        log_2: { action: "اعتماد المراجعة والموافقة", status: "awaiting_payment", by: "موظف النقابة", role: "admin", at: "2026-12-18T11:15:00Z" },
        log_3: { action: "تأكيد السداد وإصدار الشهادة", status: "issued", by: "النظام", role: "admin", at: "2026-12-18T11:20:00Z" },
      },
    },
    req_1002: {
      id: "req_1002",
      referenceCode: "REQ-2026-1002",
      engineerId: "eng_002",
      engineerName: "م/ سارة إبراهيم علي",
      syndicateId: "39405",
      division: "الهندسة المدنية",
      branch: "كفر الدوار",
      serviceId: "srv_medical",
      serviceTitle: "طلب موافقة تحويل طبي / روشتة",
      serviceCategory: "الرعاية الطبية والاجتماعية",
      fee: 0,
      status: "pending_review",
      notes: "أشعة مقطعية بمستشفى دمنهور التخصصي.",
      adminNote: "",
      receiptNumber: "",
      paymentMethod: "",
      certCode: "",
      createdAt: "2026-12-20T09:15:00Z",
      updatedAt: "2026-12-20T09:15:00Z",
      submittedAt: "2026-12-20T09:15:00Z",
      aiPrecheck: {
        isClear: true,
        looksLikeRequestedDoc: true,
        confidence: "medium",
        recommendation: "manual_review",
        issues: ["يُنصح بمطابقة ختم الطبيب وتاريخ الروشتة يدوياً."],
        summary: "صورة الروشتة واضحة ومؤرخة بتاريخ حديث؛ يُنصح بمطابقة ختم الطبيب.",
      },
      auditLog: {
        log_1: { action: "تقديم الطلب والفحص الذكي المبدئي", status: "pending_review", by: "المهندس", role: "engineer", at: "2026-12-20T09:15:00Z" },
      },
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
      requestId: "req_1001",
      referenceCode: "REQ-2026-1001",
      engineerId: "eng_001",
      engineerName: "م/ أحمد محمد السيد",
      syndicateId: "48120",
      division: "هندسة الحاسبات والاتصالات",
      branch: "دمنهور",
      serviceId: "srv_cert",
      serviceTitle: "استخراج شهادة قيد",
      fee: 150,
      date: "2026-12-21",
      timeSlot: "09:00 ص – 11:00 ص",
      ticketCode: "T21-0101",
      status: "paid",
      receiptNumber: "RCP-90451",
      certCode: "BEH-2026-1001",
      createdAt: "2026-12-18T11:16:00Z",
      paidAt: "2026-12-18T11:20:00Z",
    },
  },
  news: {
    news_01: {
      id: "news_01",
      title: "إطلاق البوابة الرقمية الموحدة لخدمات مهندسي البحيرة",
      category: "أخبار النقابة",
      summary: "تقديم الطلبات النقابية إلكترونياً وحجز مواعيد الخزينة واستخراج الشهادات الموثّقة برمز QR من مكان واحد.",
      content:
        "تعلن نقابة المهندسين الفرعية بالبحيرة عن إتاحة البوابة الرقمية الموحدة لجميع الأعضاء، بما يتيح تقديم 10 خدمات نقابية إلكترونياً، ومتابعة حالة الطلبات لحظياً، وحجز مواعيد الخزينة بدمنهور، والتواصل مع نقيبي الذكي بالصوت والنص.",
      status: "published",
      expiresAt: "2027-12-31",
      committeeId: "cm_digital",
      committeeName: "لجنة التحول الرقمي والذكاء الاصطناعي",
      registrationEnabled: false,
      capacity: 0,
      eventDate: "",
      eventLocation: "",
      createdBy: "إدارة النقابة",
      approvedBy: "إدارة النقابة",
      createdAt: "2027-01-01T08:00:00Z",
      publishedAt: "2027-01-01T08:00:00Z",
    },
    news_02: {
      id: "news_02",
      title: "ندوة التحول الرقمي والذكاء الاصطناعي في العمل الهندسي",
      category: "فعاليات ومؤتمرات",
      summary: "ورشة تطبيقية مجانية لمهندسي البحيرة حول توظيف الذكاء الاصطناعي وأدوات BIM في المشاريع الحديثة.",
      content:
        "تدعو لجنة التحول الرقمي ولجنة التدريب جميع مهندسي محافظة البحيرة لحضور ندوة تطبيقية متخصصة حول استخدام الذكاء الاصطناعي في التصميم الهندسي وإدارة المشروعات. يمكن تسجيل الحضور مباشرة من البوابة للحصول على تذكرة إلكترونية برمز QR.",
      status: "published",
      expiresAt: "2027-12-31",
      committeeId: "cm_digital",
      committeeName: "لجنة التحول الرقمي والذكاء الاصطناعي",
      registrationEnabled: true,
      capacity: 80,
      eventDate: "2027-02-15",
      eventLocation: "قاعة المؤتمرات — مقر نقابة المهندسين بدمنهور",
      createdBy: "لجنة التحول الرقمي",
      approvedBy: "إدارة النقابة",
      createdAt: "2027-01-01T08:10:00Z",
      publishedAt: "2027-01-01T08:10:00Z",
    },
    news_03: {
      id: "news_03",
      title: "الرحلة العائلية لمهندسي البحيرة وأسرهم إلى الإسكندرية",
      category: "رحلات",
      summary: "رحلة اليوم الواحد المدعومة لأعضاء النقابة وأسرهم شاملة الانتقالات ودخول الشاطئ وبرنامج ترفيهي للأطفال.",
      content:
        "تنظّم نقابة المهندسين بالبحيرة رحلة عائلية مميزة لمهندسي المحافظة وأسرهم إلى مدينة الإسكندرية بأسعار مدعومة. بادر بحجز مقعدك من خلال زر تسجيل الحضور لإصدار التذكرة الإلكترونية فورياً.",
      status: "published",
      expiresAt: "2027-12-31",
      committeeId: "cm_training",
      committeeName: "لجنة الأنشطة والرحلات",
      registrationEnabled: true,
      capacity: 50,
      eventDate: "2027-03-05",
      eventLocation: "التجمع أمام نادي المهندسين بدمنهور",
      createdBy: "إدارة النقابة",
      approvedBy: "إدارة النقابة",
      createdAt: "2027-01-01T08:20:00Z",
      publishedAt: "2027-01-01T08:20:00Z",
    },
  },
  offers: {
    offer_01: {
      id: "offer_01",
      providerName: "مركز دمنهور التخصصي للعيون والليزك",
      category: "طبي / مستشفى",
      offerTitle: "خصم حصري على الكشف والفحوصات وعمليات تصحيح الإبصار لمهندسي البحيرة وأسرهم",
      discountText: "خصم 25%",
      terms: "يُشترط إبراز كارنيه نقابة المهندسين الساري أو الكارنيه الرقمي من البوابة.",
      validFrom: "2027-01-01",
      expiresAt: "2027-12-31",
      contact: "0453324500 — شارع عبد السلام الشاذلي، دمنهور",
      status: "active",
      createdBy: "إدارة النقابة",
      createdAt: "2027-01-01T08:00:00Z",
    },
    offer_02: {
      id: "offer_02",
      providerName: "أكاديمية البحيرة للتدريب الهندسي",
      category: "تدريب وتعليم",
      offerTitle: "خصم خاص على دبلومات BIM وRevit وAutoCAD وتصميم الشبكات للمهندسين وحديثي التخرج",
      discountText: "خصم 30%",
      terms: "متاح لجميع أعضاء النقابة بالبحيرة وأبنائهم من طلاب كليات الهندسة.",
      validFrom: "2027-01-01",
      expiresAt: "2027-12-31",
      contact: "01023456789 — دمنهور / تدريب أونلاين",
      status: "active",
      createdBy: "لجنة التدريب والتطوير المهني",
      createdAt: "2027-01-01T08:05:00Z",
    },
    offer_03: {
      id: "offer_03",
      providerName: "دار الهندسة للتوريدات والأجهزة الهندسية",
      category: "شركات وخدمات",
      offerTitle: "تخفيضات على أجهزة اللابتوب الهندسي ومستلزمات الطباعة الهندسية واللوحات",
      discountText: "خصم 15%",
      terms: "يسري العرض عند الدفع النقدي أو بالتقسيط البنكي لحاملي كارنيه النقابة.",
      validFrom: "2027-01-01",
      expiresAt: "2027-12-31",
      contact: "0452218899 — كفر الدوار ودمنهور",
      status: "active",
      createdBy: "إدارة النقابة",
      createdAt: "2027-01-01T08:10:00Z",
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
      type: "training",
      organization: "مركز تدريب نقابة البحيرة",
      specialization: "هندسة الحاسبات والاتصالات",
      location: "دمنهور — مقر النقابة",
      requirements: "إلمام أساسي بـ Python وReact ومفاهيم الذكاء الاصطناعي.",
      deadline: "2027-01-30",
      applyMethod: "training@behira-syndicate.example",
      status: "published",
      createdAt: "2026-12-10T09:00:00Z",
      publishedAt: "2026-12-11T09:00:00Z",
      approvedBy: "مسؤول النقابة",
    },
    opp_02: {
      id: "opp_02",
      title: "مهندس واجهات أمامية (Frontend React)",
      type: "job",
      organization: "شركة دلتا سوفت للحلول الرقمية",
      specialization: "هندسة الحاسبات والاتصالات",
      location: "دمنهور / هجين",
      requirements: "خبرة سنة فأكثر في React وTailwind وتصميم UI/UX.",
      deadline: "2027-01-15",
      applyMethod: "careers@deltasoft.example",
      status: "published",
      createdAt: "2026-12-12T10:00:00Z",
      publishedAt: "2026-12-13T10:00:00Z",
      approvedBy: "مسؤول النقابة",
    },
    opp_03: {
      id: "opp_03",
      title: "دورة BIM والنمذجة الإنشائية بـ Revit",
      type: "training",
      organization: "لجنة التدريب والتطوير المهني",
      specialization: "الهندسة المدنية",
      location: "كفر الدوار — مركز التدريب",
      requirements: "مهندس مدني أو معماري ومعرفة مبدئية بـ AutoCAD.",
      deadline: "2027-02-05",
      applyMethod: "bim@behira-syndicate.example",
      status: "published",
      createdAt: "2026-12-14T11:00:00Z",
      publishedAt: "2026-12-15T11:00:00Z",
      approvedBy: "مسؤول النقابة",
    },
  },
  aiLogs: {
    log_01: {
      engineer_id: "eng_001",
      module_type: "assistant",
      query_input: "ما هي الأوراق المطلوبة لاستخراج شهادة قيد؟",
      ai_response: "المطلوب صورة بطاقة الرقم القومي وصورة كارنيه النقابة وتقديم الطلب عبر البوابة.",
      division: "هندسة الحاسبات والاتصالات",
      timestamp: 1797688800000,
    },
    log_02: {
      engineer_id: "eng_002",
      module_type: "assistant",
      query_input: "كيف أستخرج موافقة أشعة في دمنهور؟",
      ai_response: "يمكنك تقديم طلب موافقة طبية وإرفاق صورة الروشتة وكارنيه العلاج.",
      division: "الهندسة المدنية",
      timestamp: 1797704400000,
    },
    log_03: {
      engineer_id: "eng_001",
      module_type: "assistant",
      query_input: "ما خطوات حجز موعد الخزينة؟",
      ai_response: "بعد الاعتماد المبدئي للطلب انتقل إلى صفحة طلباتي واضغط حجز موعد الخزينة.",
      division: "هندسة الحاسبات والاتصالات",
      timestamp: 1797756000000,
    },
  },
  committees: {
    cm_digital: {
      id: "cm_digital",
      name: "لجنة التحول الرقمي والذكاء الاصطناعي",
      icon: "memory",
      description: "تطوير الخدمات الإلكترونية للنقابة ودعم مبادرات الابتكار والتحول الرقمي بالبحيرة.",
      responsibilities: [
        "إدارة وتطوير البوابة الإلكترونية ومنظومة الخدمات الذكية.",
        "تنظيم مسابقات رواد الهندسة الرقمية وورش الذكاء الاصطناعي.",
        "وضع ضوابط أمن المعلومات وحماية خصوصية الأعضاء.",
      ],
      chairTitle: "رئيس لجنة التحول الرقمي",
      meetingSchedule: "الاثنين الأول من كل شهر — 06:00 م بمقر دمنهور",
      contactEmail: "digital@behira-syndicate.example",
      active: true,
    },
    cm_training: {
      id: "cm_training",
      name: "لجنة التدريب والتطوير المهني",
      icon: "school",
      description: "تأهيل المهندسين وحديثي التخرج بمسارات تدريبية معتمدة تواكب سوق العمل.",
      responsibilities: [
        "إعداد برامج تدريبية عملية في BIM وAutoCAD والذكاء الاصطناعي.",
        "التنسيق مع الشركات لتوفير فرص تدريب وتوظيف موثّقة.",
        "مراجعة وإثراء المكتبة الهندسية الرقمية بالتراخيص المعتمدة.",
      ],
      chairTitle: "رئيس لجنة التدريب",
      meetingSchedule: "الأربعاء كل أسبوعين — 05:30 م",
      contactEmail: "training@behira-syndicate.example",
      active: true,
    },
    cm_health: {
      id: "cm_health",
      name: "لجنة الرعاية الصحية",
      icon: "medical_services",
      description: "الإشراف على مشروع العلاج والشبكة الطبية والتعاقدات المخفضة للمهندسين وأسرهم.",
      responsibilities: [
        "مراجعة طلبات الموافقات الطبية والروشتات عبر البوابة.",
        "التعاقد مع المستشفيات ومعامل التحاليل ومراكز الأشعة بمراكز البحيرة.",
        "متابعة جودة الخدمة وتلقي شكاوى المنتفعين بالمشروع العلاجي.",
      ],
      chairTitle: "رئيس لجنة الرعاية الصحية",
      meetingSchedule: "الخميس الأول والثالث من كل شهر — 05:00 م",
      contactEmail: "health@behira-syndicate.example",
      active: true,
    },
    cm_housing: {
      id: "cm_housing",
      name: "لجنة الإسكان والمشروعات",
      icon: "apartment",
      description: "متابعة مشروعات الإسكان النقابية والتسهيلات العقارية للأعضاء.",
      responsibilities: [
        "الإعلان بشفافية عن الطروحات وشروط الحجز والأولويات.",
        "التنسيق مع الجهات التنفيذية والمكاتب الاستشارية.",
        "تحديث نسب الإنجاز ومواعيد التسليم عبر قسم الأخبار.",
      ],
      chairTitle: "رئيس لجنة الإسكان",
      meetingSchedule: "الثلاثاء الثاني من كل شهر — 06:00 م",
      contactEmail: "housing@behira-syndicate.example",
      active: true,
    },
    cm_trips: {
      id: "cm_trips",
      name: "لجنة الرحلات والأنشطة الاجتماعية",
      icon: "luggage",
      description: "تنظيم الرحلات العائلية والمصايف والأنشطة الثقافية والرياضية لأسر المهندسين.",
      responsibilities: [
        "تنظيم رحلات نصف العام والمصايف السنوية بأسعار مدعومة.",
        "إعداد الحفلات والتكريمات لأبناء المهندسين المتفوقين.",
        "نشر شروط الاشتراك ومواعيد الحجز وإرسال التنبيهات الدورية.",
      ],
      chairTitle: "رئيس لجنة الرحلات",
      meetingSchedule: "السبت الأول من كل شهر — 04:00 م",
      contactEmail: "trips@behira-syndicate.example",
      active: true,
    },
  },
  libraryItems: {
    lib_01: {
      id: "lib_01",
      title: "الكود المصري لتصميم وتنفيذ المنشآت الخرسانية",
      codeNumber: "ECP 203",
      division: "الهندسة المدنية",
      type: "code",
      summary: "دليل تعريفي بأبرز متطلبات التصميم الإنشائي ومراقبة جودة الخرسانة في المشاريع المصرية.",
      licenseType: "reference_only",
      copyrightNotice: "حقوق الطبع محفوظة للمركز القومي لبحوث الإسكان والبناء — يُعرض كمرجع تعريفي فقط بدون تحميل غير مصرح.",
      downloadAllowed: false,
      fileUrl: "",
      status: "published",
      createdAt: "2026-12-01T10:00:00Z",
    },
    lib_02: {
      id: "lib_02",
      title: "دليل أساسيات نمذجة معلومات البناء (BIM) للمبتدئين",
      codeNumber: "GUIDE-BIM-01",
      division: "الهندسة المعمارية",
      type: "guide",
      summary: "ملخص مفتوح يشرح خطوات إدارة النماذج الهندسية والتنسيق بين التخصصات المدنية والمعمارية وMEP.",
      licenseType: "open_access",
      copyrightNotice: "محتوى مفتوح المصدر للاستخدام التعليمي غير التجاري مع ذكر المصدر.",
      downloadAllowed: true,
      fileUrl: "https://www.buildingsmart.org/standards/bsi-standards/",
      status: "published",
      createdAt: "2026-12-05T10:00:00Z",
    },
    lib_03: {
      id: "lib_03",
      title: "مواصفات السلامة المهنية في مواقع العمل الهندسي",
      codeNumber: "SPEC-HSE-2026",
      division: "الهندسة الميكانيكية",
      type: "spec",
      summary: "قوائم فحص مرجعية لإجراءات السلامة والصحة المهنية داخل الورش ومواقع التشييد.",
      licenseType: "open_access",
      copyrightNotice: "مرجع إرشادي متاح للتحميل والتداول بين الأعضاء مع ذكر المصدر.",
      downloadAllowed: true,
      fileUrl: "https://www.osha.gov/construction",
      status: "published",
      createdAt: "2026-12-08T10:00:00Z",
    },
    lib_04: {
      id: "lib_04",
      title: "دليل التأسيسات الكهربائية وحماية الشبكات منخفضة الجهد",
      codeNumber: "ECP 501 / REF",
      division: "الهندسة الكهربائية",
      type: "code",
      summary: "بطاقة مرجعية توضح محاور التصميم والحماية والتأريض للوحات التوزيع بالمباني السكنية.",
      licenseType: "reference_only",
      copyrightNotice: "محمي بحقوق النشر الرسمية — متاح للاطلاع في مكتبة مقر النقابة بدمنهور.",
      downloadAllowed: false,
      fileUrl: "",
      status: "published",
      createdAt: "2026-12-10T10:00:00Z",
    },
    lib_05: {
      id: "lib_05",
      title: "مرجع مبادئ أمن المعلومات لتطبيقات التحول الرقمي",
      codeNumber: "BOOK-SEC-09",
      division: "هندسة الحاسبات والاتصالات",
      type: "book",
      summary: "ملخص عملي لمعايير حماية واجهات الويب (OWASP Top 10) وممارسات تأمين قواعد البيانات.",
      licenseType: "syndicate_licensed",
      copyrightNotice: "مادة تعليمية مرخّصة للاستخدام الشخصي لأعضاء نقابة المهندسين بالبحيرة.",
      downloadAllowed: true,
      fileUrl: "https://owasp.org/www-project-top-ten/",
      status: "published",
      createdAt: "2026-12-12T10:00:00Z",
    },
  },
  educationItems: {
    edu_01: {
      id: "edu_01",
      title: "مراجعة الكسور العادية والعمليات عليها",
      stage: "المرحلة الابتدائية",
      grade: "الصف الخامس الابتدائي",
      subject: "الرياضيات",
      resourceType: "مراجعة",
      summary: "شرح مبسط لتوحيد المقامات وجمع وطرح الكسور مع أمثلة محلولة وتدريبات.",
      lessonContent: "1) الكسر يتكون من بسط ومقام.\n2) لجمع أو طرح كسرين نوحّد المقامات باستخدام المضاعف المشترك الأصغر.\n3) عند ضرب كسرين نضرب البسط في البسط والمقام في المقام.\n4) عند قسمة كسرين نضرب الكسر الأول في مقلوب الكسر الثاني.\n5) نضع الناتج دائماً في أبسط صورة ممكنة.",
      licenseNotice: "محتوى تعليمي إرشادي لأبناء المهندسين.",
      status: "published",
      createdAt: "2026-12-02T10:00:00Z",
    },
    edu_02: {
      id: "edu_02",
      title: "القوى والحركة وقانون نيوتن الثاني",
      stage: "المرحلة الإعدادية",
      grade: "الصف الثالث الإعدادي",
      subject: "العلوم",
      resourceType: "ملخص",
      summary: "مفاهيم السرعة والعجلة وتأثير القوة المحصلة على حركة الأجسام.",
      lessonContent: "1) السرعة هي المسافة المقطوعة خلال وحدة الزمن (ع = ف / ز).\n2) العجلة هي معدل تغير السرعة خلال وحدة الزمن (ج = Δع / ز).\n3) عندما يتحرك الجسم بسرعة منتظمة تكون العجلة تساوي صفراً.\n4) القوة المحصلة تسبب تغيراً في سرعة الجسم أو اتجاه حركته.\n5) وحدات القياس الأساسية: المسافة بالمتر، الزمن بالثانية، السرعة م/ث.",
      licenseNotice: "محتوى تعليمي إرشادي لأبناء المهندسين.",
      status: "published",
      createdAt: "2026-12-04T10:00:00Z",
    },
    edu_03: {
      id: "edu_03",
      title: "قواعد اللغة الإنجليزية: الأزمنة الأساسية للمراجعة",
      stage: "المرحلة الإعدادية",
      grade: "الصف الثاني الإعدادي",
      subject: "اللغة الإنجليزية",
      resourceType: "بنك أسئلة",
      summary: "مقارنة سريعة بين المضارع البسيط والمضارع المستمر والماضي البسيط.",
      lessonContent: "1) Present Simple يستخدم للعادات والحقائق الثابتة مع الكلمات (always, usually, every day).\n2) Present Continuous يستخدم للأحداث الجارية الآن (am/is/are + verb-ing).\n3) Past Simple يستخدم لأحداث انتهت في الماضي مع (yesterday, last week, ago).\n4) للسؤال في المضارع البسيط نستخدم Do/Does، وفي الماضي نستخدم Did متبوعاً بالمصدر.",
      licenseNotice: "محتوى تعليمي إرشادي لأبناء المهندسين.",
      status: "published",
      createdAt: "2026-12-06T10:00:00Z",
    },
    edu_04: {
      id: "edu_04",
      title: "المعادلات الكهربائية وقانون أوم للدوائر البسيطة",
      stage: "المرحلة الثانوية",
      grade: "الصف الثالث الثانوي",
      subject: "الفيزياء",
      resourceType: "مراجعة",
      summary: "تطبيقات عملية لقانون أوم وتوصيل المقاومات على التوالي والتوازي.",
      lessonContent: "1) قانون أوم: شدة التيار (I) تتناسب طردياً مع فرق الجهد (V) عند ثبوت درجة الحرارة (V = I × R).\n2) في التوصيل على التوالي: المقاومة المكافئة تساوي مجموع المقاومات ويكون التيار ثابتاً.\n3) في التوصيل على التوازي: مقلوب المقاومة المكافئة يساوي مجموع مقلوب المقاومات ويكون فرق الجهد ثابتاً.\n4) القدرة الكهربائية المستهلكة تُحسب من العلاقة P = V × I = I²R.",
      licenseNotice: "محتوى تعليمي إرشادي لأبناء المهندسين.",
      status: "published",
      createdAt: "2026-12-09T10:00:00Z",
    },
    edu_05: {
      id: "edu_05",
      title: "أساسيات التفاضل ومشتقات الدوال كثيرة الحدود",
      stage: "المرحلة الثانوية",
      grade: "الصف الثاني الثانوي",
      subject: "الرياضيات",
      resourceType: "ملخص",
      summary: "قواعد الاشتقاق الأساسية مع تفسيرها الهندسي كميل المماس.",
      lessonContent: "1) المشتقة الأولى تمثل ميل المماس للمنحنى عند نقطة معينة.\n2) مشتقة الثابت تساوي صفراً.\n3) قاعدة القوة: مشتقة x^n هي n × x^(n-1).\n4) مشتقة مجموع أو فرق دالتين تساوي مجموع أو فرق مشتقتيهما.\n5) يُستخدم التفاضل لتحديد القيم العظمى والصغرى المحلية.",
      licenseNotice: "محتوى تعليمي إرشادي لأبناء المهندسين.",
      status: "published",
      createdAt: "2026-12-11T10:00:00Z",
    },
  },
  salaryGuide: {
    sal_01: {
      id: "sal_01",
      specialization: "هندسة الحاسبات والبرمجيات",
      experienceBand: "0-2 سنة",
      location: "البحيرة / الدلتا",
      meanSalary: 14500,
      medianSalary: 13000,
      minSalary: 9000,
      maxSalary: 22000,
      sampleSize: 42,
      dataSource: "بيانات استرشادية لسوق العمل الهندسي — نقابة المهندسين بالبحيرة",
      collectedAt: "2026-12",
      methodology: "استبيان تصوّري لشرائح الرواتب الشهرية الصافية بالجنيه المصري مع استبعاد القيم الشاذة.",
      isIllustrative: true,
    },
    sal_02: {
      id: "sal_02",
      specialization: "هندسة الحاسبات والبرمجيات",
      experienceBand: "3-5 سنوات",
      location: "القاهرة الكبرى",
      meanSalary: 32000,
      medianSalary: 29500,
      minSalary: 20000,
      maxSalary: 48000,
      sampleSize: 55,
      dataSource: "بيانات استرشادية لسوق العمل الهندسي — نقابة المهندسين بالبحيرة",
      collectedAt: "2026-12",
      methodology: "استبيان تصوّري لشرائح الرواتب الشهرية الصافية بالجنيه المصري مع استبعاد القيم الشاذة.",
      isIllustrative: true,
    },
    sal_03: {
      id: "sal_03",
      specialization: "الهندسة المدنية",
      experienceBand: "0-2 سنة",
      location: "البحيرة / الدلتا",
      meanSalary: 9500,
      medianSalary: 8800,
      minSalary: 6500,
      maxSalary: 14000,
      sampleSize: 64,
      dataSource: "بيانات استرشادية لسوق العمل الهندسي — نقابة المهندسين بالبحيرة",
      collectedAt: "2026-12",
      methodology: "استبيان تصوّري لشرائح الرواتب الشهرية الصافية بالجنيه المصري مع استبعاد القيم الشاذة.",
      isIllustrative: true,
    },
    sal_04: {
      id: "sal_04",
      specialization: "الهندسة المدنية",
      experienceBand: "6-10 سنوات",
      location: "الإسكندرية",
      meanSalary: 24500,
      medianSalary: 22500,
      minSalary: 16000,
      maxSalary: 36000,
      sampleSize: 38,
      dataSource: "بيانات استرشادية لسوق العمل الهندسي — نقابة المهندسين بالبحيرة",
      collectedAt: "2026-12",
      methodology: "استبيان تصوّري لشرائح الرواتب الشهرية الصافية بالجنيه المصري مع استبعاد القيم الشاذة.",
      isIllustrative: true,
    },
    sal_05: {
      id: "sal_05",
      specialization: "الهندسة الكهربائية",
      experienceBand: "3-5 سنوات",
      location: "البحيرة / الدلتا",
      meanSalary: 16800,
      medianSalary: 15500,
      minSalary: 11000,
      maxSalary: 24000,
      sampleSize: 31,
      dataSource: "بيانات استرشادية لسوق العمل الهندسي — نقابة المهندسين بالبحيرة",
      collectedAt: "2026-12",
      methodology: "استبيان تصوّري لشرائح الرواتب الشهرية الصافية بالجنيه المصري مع استبعاد القيم الشاذة.",
      isIllustrative: true,
    },
    sal_06: {
      id: "sal_06",
      specialization: "الهندسة المعمارية",
      experienceBand: "3-5 سنوات",
      location: "الإسكندرية",
      meanSalary: 18200,
      medianSalary: 17000,
      minSalary: 12000,
      maxSalary: 26000,
      sampleSize: 27,
      dataSource: "بيانات استرشادية لسوق العمل الهندسي — نقابة المهندسين بالبحيرة",
      collectedAt: "2026-12",
      methodology: "استبيان تصوّري لشرائح الرواتب الشهرية الصافية بالجنيه المصري مع استبعاد القيم الشاذة.",
      isIllustrative: true,
    },
  },
};

const CONTENT_SEED_COLLECTIONS = [
  "services",
  "news",
  "offers",
  "medicalNetwork",
  "opportunities",
  "committees",
  "libraryItems",
  "educationItems",
  "salaryGuide",
];

const COLLECTION_ARABIC_LABELS = {
  services: "دليل الخدمات",
  news: "الأخبار والفعاليات",
  offers: "العروض والخصومات",
  medicalNetwork: "الشبكة الطبية",
  opportunities: "الوظائف والتدريب",
  committees: "اللجان النقابية",
  libraryItems: "المكتبة الهندسية",
  educationItems: "الخدمات التعليمية",
  salaryGuide: "دليل الرواتب",
  engineers: "المهندسون",
  requests: "الطلبات",
  certificates: "الشهادات",
  treasurySlots: "الخزينة",
};

/**
 * Pure helper: computes non-destructive RTDB updates that fill ONLY empty collections.
 * When the database was already seeded once, operational collections (engineers/requests/
 * certificates/treasurySlots) are never re-populated — only empty catalog & content sections.
 */
export function buildMissingSeedUpdates(existingCollectionsSet, { alreadySeeded = false, force = false } = {}) {
  const existing = existingCollectionsSet instanceof Set ? existingCollectionsSet : new Set();
  const targetCollections = force
    ? Object.keys(seedData).filter((k) => k !== "meta")
    : alreadySeeded
    ? CONTENT_SEED_COLLECTIONS
    : Object.keys(seedData).filter((k) => k !== "meta");

  const updates = {};
  const filledCollections = [];
  let addedRecords = 0;

  targetCollections.forEach((collection) => {
    const value = seedData[collection];
    if (!value || typeof value !== "object") return;
    if (!force && existing.has(collection)) return;

    const entries = Object.entries(value);
    if (entries.length === 0) return;

    entries.forEach(([id, record]) => {
      updates[`${collection}/${id}`] = record;
      addedRecords += 1;
    });
    filledCollections.push(collection);
  });

  if (!alreadySeeded || force) {
    updates["meta"] = seedData.meta;
  }

  return { updates, filledCollections, addedRecords };
}

export async function seedDatabase(force = false) {
  const seededSnap = await get(ref(db, "meta/seeded"));
  const alreadySeeded = seededSnap.exists();

  const collectionsToCheck = force
    ? []
    : alreadySeeded
    ? CONTENT_SEED_COLLECTIONS
    : Object.keys(seedData).filter((k) => k !== "meta");

  const existingSet = new Set();
  if (collectionsToCheck.length > 0) {
    const snaps = await Promise.all(
      collectionsToCheck.map(async (col) => {
        const snap = await get(ref(db, col));
        return [col, snap.exists() && snap.val() && Object.keys(snap.val()).length > 0];
      })
    );
    snaps.forEach(([col, hasData]) => {
      if (hasData) existingSet.add(col);
    });
  }

  const { updates, filledCollections, addedRecords } = buildMissingSeedUpdates(existingSet, {
    alreadySeeded,
    force,
  });

  if (filledCollections.length === 0) {
    return {
      status: "exists",
      filledCollections: [],
      addedRecords: 0,
      message: "جميع الأقسام تحتوي على بيانات بالفعل — لم يتم تعديل أي بيانات قديمة.",
    };
  }

  await update(ref(db), updates);
  const labels = filledCollections.map((c) => COLLECTION_ARABIC_LABELS[c] || c).join("، ");
  return {
    status: "seeded",
    filledCollections,
    addedRecords,
    message: `تمت تهيئة الأقسام الفارغة بنجاح (${addedRecords} سجل): ${labels}.`,
  };
}

/**
 * Ensures the live /services catalog matches the official 10 Beheira Sub-Syndicate services
 * (and removes deprecated General Syndicate renewal services if still present in RTDB).
 */
export async function syncOfficialServicesCatalog() {
  const servicesRef = ref(db, "services");
  const snap = await get(servicesRef);
  const current = snap.exists() ? snap.val() || {} : {};
  const officialKeys = Object.keys(seedData.services);
  const hasDeprecated = Boolean(current.srv_renew || current.srv_card);
  const missingOfficial = officialKeys.some(
    (key) => !current[key] || current[key].category !== seedData.services[key].category
  );

  if (!hasDeprecated && !missingOfficial) {
    return { updated: false };
  }

  await set(servicesRef, seedData.services);
  return { updated: true };
}