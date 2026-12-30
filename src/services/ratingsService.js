import { equalTo, onValue, orderByChild, query, ref, set } from "firebase/database";
import { db } from "../config/firebase";

/**
 * Aggregates service satisfaction ratings into KPI totals, star distribution, and per-service averages.
 */
export function computeRatingsSummary(ratings = []) {
  const valid = (Array.isArray(ratings) ? ratings : []).filter(
    (item) => item && Number(item.rating) >= 1 && Number(item.rating) <= 5
  );

  const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  if (valid.length === 0) {
    return { totalCount: 0, averageScore: 0, distribution, byService: [] };
  }

  let totalStars = 0;
  const serviceMap = new Map();

  valid.forEach((item) => {
    const score = Math.min(5, Math.max(1, Math.round(Number(item.rating))));
    totalStars += score;
    distribution[score] = (distribution[score] || 0) + 1;

    const key = item.serviceTitle || "خدمة نقابية";
    const entry = serviceMap.get(key) || { serviceTitle: key, sum: 0, count: 0 };
    entry.sum += score;
    entry.count += 1;
    serviceMap.set(key, entry);
  });

  const byService = Array.from(serviceMap.values())
    .map((entry) => ({
      serviceTitle: entry.serviceTitle,
      count: entry.count,
      average: Number((entry.sum / entry.count).toFixed(1)),
    }))
    .sort((a, b) => b.average - a.average || b.count - a.count);

  return {
    totalCount: valid.length,
    averageScore: Number((totalStars / valid.length).toFixed(1)),
    distribution,
    byService,
  };
}

export function subscribeMyServiceRatings(uid, callback, onError) {
  if (!uid) {
    callback({});
    return () => {};
  }
  const q = query(ref(db, "serviceRatings"), orderByChild("engineerId"), equalTo(uid));
  return onValue(
    q,
    (snap) => {
      if (!snap.exists()) {
        callback({});
        return;
      }
      const map = {};
      Object.entries(snap.val() || {}).forEach(([reqId, item]) => {
        if (item && typeof item === "object") {
          map[reqId] = { id: reqId, ...item };
        }
      });
      callback(map);
    },
    onError
  );
}

export function subscribeAllServiceRatings(callback, onError) {
  return onValue(
    ref(db, "serviceRatings"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val() || {})
        .filter(([, item]) => item && typeof item === "object")
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      callback(list);
    },
    onError
  );
}

export async function submitServiceRating({ request, engineerId, rating, comment = "" }) {
  const numericRating = Math.round(Number(rating));
  if (!request?.id || !engineerId) {
    throw new Error("بيانات الطلب غير مكتملة.");
  }
  if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
    throw new Error("اختر تقييماً من 1 إلى 5 نجوم.");
  }

  const record = {
    requestId: request.id,
    engineerId,
    serviceId: String(request.serviceId || "").trim(),
    serviceTitle: String(request.serviceTitle || "خدمة نقابية").trim(),
    rating: numericRating,
    comment: String(comment || "").trim().slice(0, 300),
    createdAt: new Date().toISOString(),
  };

  await set(ref(db, `serviceRatings/${request.id}`), record);
  return { id: request.id, ...record };
}
