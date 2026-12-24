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

export const LIBRARY_TYPES = [
  { value: "code", label: "كود هندسي" },
  { value: "book", label: "كتاب / مرجع" },
  { value: "spec", label: "مواصفات فنية" },
  { value: "guide", label: "دليل إرشادي" },
];

export const LICENSE_META = {
  open_access: {
    label: "مفتوح المصدر / مسموح بالتنزيل",
    cls: "border-secondary/30 bg-secondary-container/70 text-on-secondary-container",
    icon: "lock_open",
  },
  syndicate_licensed: {
    label: "مرخّص لأعضاء النقابة",
    cls: "border-primary/25 bg-primary-tint text-on-primary-tint",
    icon: "verified_user",
  },
  reference_only: {
    label: "للاطلاع المرجعي فقط",
    cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
    icon: "menu_book",
  },
};

function normalizeLibraryList(rawVal) {
  return Object.entries(rawVal || {})
    .filter(([, item]) => item && typeof item === "object")
    .map(([id, item]) => ({ id, ...item }))
    .sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
}

export function subscribePublishedLibrary(callback, onError) {
  const q = query(ref(db, "libraryItems"), orderByChild("status"), equalTo("published"));
  return onValue(
    q,
    (snap) => callback(snap.exists() ? normalizeLibraryList(snap.val()) : []),
    onError
  );
}

export function subscribeAllLibrary(callback, onError) {
  return onValue(
    ref(db, "libraryItems"),
    (snap) => callback(snap.exists() ? normalizeLibraryList(snap.val()) : []),
    onError
  );
}

export async function saveLibraryItem(data, existingId = null) {
  const now = new Date().toISOString();
  const licenseType = LICENSE_META[data.licenseType] ? data.licenseType : "reference_only";
  const rawUrl = String(data.fileUrl || "").trim();
  const safeUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : "";
  const downloadAllowed = licenseType !== "reference_only" && Boolean(data.downloadAllowed) && Boolean(safeUrl);

  const payload = {
    title: String(data.title || "").trim(),
    codeNumber: String(data.codeNumber || "").trim(),
    division: String(data.division || "عام").trim(),
    type: LIBRARY_TYPES.some((t) => t.value === data.type) ? data.type : "code",
    summary: String(data.summary || "").trim(),
    licenseType,
    copyrightNotice:
      String(data.copyrightNotice || "").trim() ||
      "تُراعى حقوق النشر والتراخيص الرسمية عند الاستخدام أو الاقتباس.",
    downloadAllowed,
    fileUrl: safeUrl,
    updatedAt: now,
  };

  if (existingId) {
    await update(ref(db, `libraryItems/${existingId}`), payload);
    return existingId;
  }

  const newRef = push(ref(db, "libraryItems"));
  await set(newRef, {
    ...payload,
    status: "draft",
    createdBy: data.createdBy || "مسؤول النقابة",
    createdAt: now,
    publishedAt: "",
  });
  return newRef.key;
}

export async function setLibraryStatus(id, status, adminName = "مسؤول النقابة") {
  const now = new Date().toISOString();
  const payload = { status, updatedAt: now };
  if (status === "published") {
    payload.publishedAt = now;
    payload.approvedBy = adminName;
  }
  await update(ref(db, `libraryItems/${id}`), payload);
}

export async function deleteLibraryItem(id) {
  await remove(ref(db, `libraryItems/${id}`));
}
