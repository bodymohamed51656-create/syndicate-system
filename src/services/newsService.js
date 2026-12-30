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

export function subscribePublishedNews(callback, onError) {
  const q = query(ref(db, "news"), orderByChild("status"), equalTo("published"));
  return onValue(
    q,
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const today = todayCairoIso();
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .filter((item) => !item.expiresAt || item.expiresAt >= today)
        .sort((a, b) => (b.publishedAt || b.createdAt || "").localeCompare(a.publishedAt || a.createdAt || ""));
      callback(list);
    },
    onError
  );
}

export function subscribeAllNews(callback, onError) {
  return onValue(
    ref(db, "news"),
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

export async function saveNewsItem(data, existingId = null) {
  const now = new Date().toISOString();
  const committeeFields = {
    committeeId: String(data.committeeId || "").trim(),
    committeeName: String(data.committeeName || "").trim(),
  };
  const parsedCapacity = Number(data.capacity);
  const eventFields = {
    registrationEnabled: Boolean(data.registrationEnabled),
    capacity: Number.isFinite(parsedCapacity) && parsedCapacity > 0 ? Math.floor(parsedCapacity) : 0,
    eventDate: String(data.eventDate || "").trim(),
    eventLocation: String(data.eventLocation || "").trim(),
  };

  if (existingId) {
    await update(ref(db, `news/${existingId}`), {
      title: data.title.trim(),
      category: data.category,
      summary: data.summary.trim(),
      content: data.content.trim(),
      expiresAt: data.expiresAt || "",
      ...committeeFields,
      ...eventFields,
      updatedAt: now,
    });
    return existingId;
  }

  const newRef = push(ref(db, "news"));
  const initialStatus = data.status || "published";
  const author = data.createdBy || "مسؤول النقابة";
  const record = {
    title: data.title.trim(),
    category: data.category,
    summary: data.summary.trim(),
    content: data.content.trim(),
    status: initialStatus,
    expiresAt: data.expiresAt || "",
    ...committeeFields,
    ...eventFields,
    createdBy: author,
    createdAt: now,
    publishedAt: initialStatus === "published" ? now : "",
    approvedBy: initialStatus === "published" ? author : "",
  };
  await set(newRef, record);
  return newRef.key;
}

export async function setNewsStatus(id, status, adminName = "مسؤول النقابة") {
  const now = new Date().toISOString();
  const payload = { status, updatedAt: now };
  if (status === "published") {
    payload.publishedAt = now;
    payload.approvedBy = adminName;
  }
  await update(ref(db, `news/${id}`), payload);
}

export async function deleteNewsItem(id) {
  await remove(ref(db, `news/${id}`));
}