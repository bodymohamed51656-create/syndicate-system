/**
 * Resolves a consistent Material Symbols icon name for a syndicate service or request.
 */
export function getServiceIcon(item) {
  const text = `${item?.serviceId || item?.id || ""} ${item?.serviceCategory || item?.category || ""} ${
    item?.serviceTitle || item?.title || ""
  }`.toLowerCase();

  if (/كارنيه|كارنية|card|بدل فاقد/.test(text)) return "badge";
  if (/طب|روشت|صح|health|medical/.test(text)) return "medical_services";
  if (/اشتراك|تجديد|مالي|رسوم|سداد|renew|sub/.test(text)) return "autorenew";
  if (/شهاد[ةه]|قيد|cert/.test(text)) return "workspace_premium";
  if (/إفاد[ةه]|افاد[ةه]|خطاب|وثيق/.test(text)) return "description";
  if (/فني|ورش|تصريح|معاين|tech|workshop/.test(text)) return "build";
  if (/تحديث|بيانات|ملف|عضوي|update|profile/.test(text)) return "manage_accounts";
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
