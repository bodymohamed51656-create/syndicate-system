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

export const EDU_STAGES = [
  "المرحلة الابتدائية",
  "المرحلة الإعدادية",
  "المرحلة الثانوية",
];

function normalizeEducationList(rawVal) {
  return Object.entries(rawVal || {})
    .filter(([, item]) => item && typeof item === "object")
    .map(([id, item]) => ({ id, ...item }))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export function subscribePublishedEducation(callback, onError) {
  const q = query(ref(db, "educationItems"), orderByChild("status"), equalTo("published"));
  return onValue(
    q,
    (snap) => callback(snap.exists() ? normalizeEducationList(snap.val()) : []),
    onError
  );
}

export function subscribeAllEducation(callback, onError) {
  return onValue(
    ref(db, "educationItems"),
    (snap) => callback(snap.exists() ? normalizeEducationList(snap.val()) : []),
    onError
  );
}

export async function saveEducationItem(data, existingId = null) {
  const now = new Date().toISOString();
  const payload = {
    title: String(data.title || "").trim(),
    stage: EDU_STAGES.includes(data.stage) ? data.stage : EDU_STAGES[0],
    grade: String(data.grade || "").trim(),
    subject: String(data.subject || "").trim(),
    resourceType: String(data.resourceType || "مراجعة").trim(),
    summary: String(data.summary || "").trim(),
    lessonContent: String(data.lessonContent || "").trim(),
    licenseNotice:
      String(data.licenseNotice || "").trim() ||
      "محتوى تعليمي استرشادي أُعد لأبناء المهندسين مع مراعاة حقوق الملكية الفكرية.",
    updatedAt: now,
  };

  if (existingId) {
    await update(ref(db, `educationItems/${existingId}`), payload);
    return existingId;
  }

  const newRef = push(ref(db, "educationItems"));
  await set(newRef, {
    ...payload,
    status: "draft",
    createdBy: data.createdBy || "مسؤول النقابة",
    createdAt: now,
    publishedAt: "",
  });
  return newRef.key;
}

export async function setEducationStatus(id, status, adminName = "مسؤول النقابة") {
  const now = new Date().toISOString();
  const payload = { status, updatedAt: now };
  if (status === "published") {
    payload.publishedAt = now;
    payload.approvedBy = adminName;
  }
  await update(ref(db, `educationItems/${id}`), payload);
}

export async function deleteEducationItem(id) {
  await remove(ref(db, `educationItems/${id}`));
}
