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

function normalizeOpportunitiesList(rawVal) {
  return Object.entries(rawVal || {})
    .filter(([, item]) => item && typeof item === "object")
    .map(([id, item]) => ({ id, ...item }))
    .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
}

export function subscribePublishedOpportunities(callback, onError) {
  const q = query(ref(db, "opportunities"), orderByChild("status"), equalTo("published"));
  return onValue(
    q,
    (snap) => callback(snap.exists() ? normalizeOpportunitiesList(snap.val()) : []),
    onError
  );
}

export function subscribeOpportunities(callback, onError) {
  return onValue(
    ref(db, "opportunities"),
    (snap) => callback(snap.exists() ? normalizeOpportunitiesList(snap.val()) : []),
    onError
  );
}

export async function saveOpportunityItem(data, existingId = null) {
  const now = new Date().toISOString();
  const payload = {
    title: data.title.trim(),
    type: data.type === "training" ? "training" : "job",
    organization: data.organization.trim(),
    specialization: data.specialization.trim(),
    location: (data.location || "").trim(),
    requirements: (data.requirements || "").trim(),
    deadline: data.deadline || "",
    applyMethod: data.applyMethod.trim(),
    updatedAt: now,
  };

  if (existingId) {
    await update(ref(db, `opportunities/${existingId}`), payload);
    return existingId;
  }

  const newRef = push(ref(db, "opportunities"));
  await set(newRef, {
    ...payload,
    status: "draft",
    createdBy: data.createdBy || "مسؤول النقابة",
    createdAt: now,
    approvedBy: "",
    publishedAt: "",
  });
  return newRef.key;
}

export async function setOpportunityStatus(id, status, adminName = "مسؤول النقابة") {
  const now = new Date().toISOString();
  const payload = { status, updatedAt: now };
  if (status === "published") {
    payload.approvedBy = adminName;
    payload.publishedAt = now;
  }
  await update(ref(db, `opportunities/${id}`), payload);
}

export async function deleteOpportunityItem(id) {
  await remove(ref(db, `opportunities/${id}`));
}