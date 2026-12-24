import {
  equalTo,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  remove,
  set,
  update,
} from "firebase/database";
import { db } from "../config/firebase";
import { todayCairoIso } from "../utils/date";

const todayIso = todayCairoIso;

const ADMIN_LINK_MAP = {
  "/engineer": "/admin",
  "/engineer/new": "/admin/requests",
  "/engineer/requests": "/admin/requests",
  "/engineer/complaints": "/admin/complaints",
  "/engineer/news": "/admin/news",
  "/engineer/offers": "/admin/offers",
  "/engineer/opportunities": "/admin/offers",
};

function sanitizeInternalLink(rawLink) {
  if (typeof rawLink !== "string") return "";
  const trimmed = rawLink.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.includes("\\")) {
    return "";
  }
  return trimmed;
}

export function resolveNotificationLink(notif, role = "engineer") {
  const isAdmin = role === "admin";
  const safeLink = sanitizeInternalLink(notif?.link);

  if (safeLink) {
    if (isAdmin) {
      const pathOnly = safeLink.split(/[?#]/)[0];
      if (ADMIN_LINK_MAP[pathOnly]) return ADMIN_LINK_MAP[pathOnly];
    }
    return safeLink;
  }

  const type = String(notif?.type || "").toLowerCase();
  const text = `${notif?.title || ""} ${notif?.body || ""}`.toLowerCase();

  if (type === "treasury") {
    return isAdmin ? "/admin/treasury" : "/engineer/requests";
  }
  if (type === "request") {
    if (isAdmin && /خزينة|سداد|إيصال|دور|تحصيل/.test(text)) {
      return "/admin/treasury";
    }
    return isAdmin ? "/admin/requests" : "/engineer/requests";
  }
  if (type === "complaint") {
    return isAdmin ? "/admin/complaints" : "/engineer/complaints";
  }
  if (type === "offer") {
    return isAdmin ? "/admin/offers" : "/engineer/offers";
  }
  if (type === "job" || type === "opportunity") {
    return isAdmin ? "/admin/offers" : "/engineer/opportunities";
  }
  if (type === "news") {
    return isAdmin ? "/admin/news" : "/engineer/news";
  }

  // استنتاج المسار للإشعارات القديمة أو العامة (مثل type === "event")
  if (/خزينة|سداد|إيصال|دور|تحصيل/.test(text)) {
    return isAdmin ? "/admin/treasury" : "/engineer/requests";
  }
  if (/طلب|استكمال|شهادة|كارنيه|تجديد|وثيقة/.test(text)) {
    return isAdmin ? "/admin/requests" : "/engineer/requests";
  }
  if (/شكوى|شكاوي|شكاوى|مقترح|بلاغ|تظلم/.test(text)) {
    return isAdmin ? "/admin/complaints" : "/engineer/complaints";
  }
  if (/وظيفة|وظائف|فرصة|فرص|تدريب|منحة|توظيف/.test(text)) {
    return isAdmin ? "/admin/offers" : "/engineer/opportunities";
  }
  if (/عرض|عروض|خصم|خصومات|تخفيض|تعاقد/.test(text)) {
    return isAdmin ? "/admin/offers" : "/engineer/offers";
  }
  if (type === "event" || /خبر|أخبار|اخبار|فعالية|فعاليات|ندوة|مؤتمر|ورشة|إعلان|اعلان/.test(text)) {
    return isAdmin ? "/admin/news" : "/engineer/news";
  }

  return isAdmin ? "/admin" : "/engineer";
}

export function subscribeUserNotifications(uid, callback, onError) {
  let globalItems = [];
  let personalItems = [];

  const emit = () => {
    const today = todayIso();
    const merged = new Map();
    [...globalItems, ...personalItems].forEach((item) => {
      if (!item.expiresAt || item.expiresAt >= today) {
        merged.set(item.id, item);
      }
    });
    const list = Array.from(merged.values()).sort((a, b) =>
      (b.createdAt || "").localeCompare(a.createdAt || "")
    );
    callback(list);
  };

  const qGlobal = query(ref(db, "notifications"), orderByChild("target"), equalTo("all"));
  const qPersonal = query(ref(db, "notifications"), orderByChild("target"), equalTo(uid));

  const unsubGlobal = onValue(
    qGlobal,
    (snap) => {
      globalItems = snap.exists()
        ? Object.entries(snap.val()).map(([id, item]) => ({ id, ...item }))
        : [];
      emit();
    },
    onError
  );

  const unsubPersonal = onValue(
    qPersonal,
    (snap) => {
      personalItems = snap.exists()
        ? Object.entries(snap.val()).map(([id, item]) => ({ id, ...item }))
        : [];
      emit();
    },
    onError
  );

  return () => {
    unsubGlobal();
    unsubPersonal();
  };
}

export function subscribeAllNotifications(callback, onError) {
  return onValue(
    ref(db, "notifications"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      callback(list);
    },
    onError
  );
}

export function subscribeReadMap(uid, callback) {
  return onValue(ref(db, `notificationReads/${uid}`), (snap) => {
    callback(snap.exists() ? snap.val() : {});
  });
}

export async function markNotificationRead(uid, notifId) {
  await set(ref(db, `notificationReads/${uid}/${notifId}`), true);
}

export async function markAllNotificationsRead(uid, notifIds) {
  if (!notifIds.length) return;
  const patch = {};
  notifIds.forEach((id) => {
    patch[id] = true;
  });
  await update(ref(db, `notificationReads/${uid}`), patch);
}

export async function sendNotification({
  title,
  body = "",
  type = "event",
  target = "all",
  expiresAt = "",
  link = "",
  createdBy = "مسؤول النقابة",
}) {
  const newRef = push(ref(db, "notifications"));
  const safeLink = sanitizeInternalLink(link);

  const payload = {
    title: (title || "").trim(),
    body: (body || "").trim(),
    type,
    target,
    expiresAt,
    createdBy,
    createdAt: new Date().toISOString(),
  };

  if (safeLink) {
    payload.link = safeLink;
  }

  await set(newRef, payload);
  return newRef.key;
}

export async function deleteNotification(id) {
  await remove(ref(db, `notifications/${id}`));
}