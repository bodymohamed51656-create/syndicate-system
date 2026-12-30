/**
 * Resolves a consistent Material Symbols icon name for a syndicate service or request.
 */
export function getServiceIcon(item) {
  const text = `${item?.serviceId || item?.id || ""} ${item?.serviceCategory || item?.category || ""} ${
    item?.serviceTitle || item?.title || ""
  }`.toLowerCase();

  if (/إشراف|اشراف|لوحات|eng_approval|معماري/.test(text)) return "architecture";
  if (/تكريم|منحة|تفوق|أبناء|children_award/.test(text)) return "emoji_events";
  if (/رحل|مصايف|حفلات|trips/.test(text)) return "luggage";
  if (/قاع|نادي|club_hall/.test(text)) return "stadium";
  if (/إسكان|اسكان|سكن|عقار|housing/.test(text)) return "home_work";
  if (/دور|تدريب|مسابق|training/.test(text)) return "school";
  if (/طب|روشت|تحويل|صح|health|medical/.test(text)) return "medical_services";
  if (/شهاد[ةه]|قيد|cert/.test(text)) return "workspace_premium";
  if (/إفاد[ةه]|افاد[ةه]|خطاب|وثيق|to_whom/.test(text)) return "description";
  if (/تحديث|بيانات|ملف|عضوي|update|profile/.test(text)) return "manage_accounts";
  if (/فني|ورش|تصريح|معاين|tech|workshop/.test(text)) return "build";
  return "assignment";
}

/**
 * Shared visual metadata for AI document pre-check recommendations
 * used in both NewRequest (engineer) and AdminRequests (reviewer).
 */
export const AI_REC_META = {
  pass: {
    label: "مقبول ظاهرياً",
    adminLabel: "فحص مبدئي: مقبول ظاهرياً",
    cls: "border-secondary/30 bg-secondary-container/70 text-on-secondary-container",
    icon: "verified",
  },
  reupload: {
    label: "يُنصح بإعادة التصوير",
    adminLabel: "فحص مبدئي: يُنصح بإعادة الرفع",
    cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
    icon: "warning",
  },
  manual_review: {
    label: "يتطلب مراجعة دقيقة",
    adminLabel: "فحص مبدئي: يتطلب مراجعة دقيقة",
    cls: "border-primary/25 bg-primary-tint text-on-primary-tint",
    icon: "fact_check",
  },
  reject: {
    label: "مرفوض — عدم تطابق الاسم",
    adminLabel: "فحص مبدئي: مرفوض — عدم تطابق الاسم",
    cls: "border-error/45 bg-error-container text-on-error-container",
    icon: "cancel",
  },
};
