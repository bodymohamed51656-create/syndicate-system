import { deleteApp, initializeApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  inMemoryPersistence,
  sendPasswordResetEmail,
  setPersistence,
  signOut,
  updateProfile,
} from "firebase/auth";
import { onValue, ref, remove, set } from "firebase/database";
import { auth, db } from "../config/firebase";
import { isValidAdminRole, normalizeAdminsMap } from "../utils/staffHelpers";

export function subscribeAdminStaff(callback, onError) {
  return onValue(
    ref(db, "admins"),
    (snap) => {
      callback(snap.exists() ? normalizeAdminsMap(snap.val()) : []);
    },
    onError
  );
}

/**
 * Assigns or updates an admin staff record under /admins/{uid}.
 * Enforced server-side in database.rules.json to super_admin only.
 */
export async function upsertAdminStaff({
  uid,
  role,
  fullName = "",
  email = "",
  assignedBy = "مدير النظام",
  createdAt = "",
}) {
  const cleanUid = String(uid || "").trim();
  if (!cleanUid || !/^[A-Za-z0-9_-]{6,128}$/.test(cleanUid)) {
    throw new Error("معرّف المستخدم (UID) غير صالح.");
  }
  if (!isValidAdminRole(role)) {
    throw new Error("الدور الإداري غير صالح.");
  }

  const now = new Date().toISOString();
  const payload = {
    role,
    fullName: String(fullName || "موظف إداري").trim().slice(0, 120),
    email: String(email || "").trim().toLowerCase().slice(0, 160),
    assignedBy: String(assignedBy || "مدير النظام").trim().slice(0, 120),
    createdAt: createdAt || now,
    updatedAt: now,
  };

  await set(ref(db, `admins/${cleanUid}`), payload);
  return { uid: cleanUid, ...payload };
}

/**
 * Revokes admin permissions immediately by removing /admins/{uid}.
 */
export async function revokeAdminStaff(uid) {
  const cleanUid = String(uid || "").trim();
  if (!cleanUid) throw new Error("معرّف الموظف غير صالح.");
  await remove(ref(db, `admins/${cleanUid}`));
}

/**
 * Creates a brand-new Firebase Auth account using an isolated in-memory secondary app
 * so the current super_admin session is never interrupted or replaced.
 */
export async function createStaffAuthAccount({ email, password, fullName }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanName = String(fullName || "").trim();
  if (!cleanEmail) throw new Error("يرجى إدخال البريد الإلكتروني للموظف.");
  if (!password || password.length < 8) {
    throw new Error("كلمة المرور المبدئية يجب أن تكون 8 أحرف على الأقل.");
  }

  const secondaryName = `staff-creator-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const secondaryApp = initializeApp(auth.app.options, secondaryName);
  const secondaryAuth = getAuth(secondaryApp);

  try {
    await setPersistence(secondaryAuth, inMemoryPersistence);
    const cred = await createUserWithEmailAndPassword(secondaryAuth, cleanEmail, password);
    if (cleanName) {
      await updateProfile(cred.user, { displayName: cleanName }).catch(() => {});
    }
    const uid = cred.user.uid;
    await signOut(secondaryAuth).catch(() => {});
    return { uid, email: cleanEmail, fullName: cleanName || cleanEmail };
  } finally {
    await deleteApp(secondaryApp).catch(() => {});
  }
}

export async function sendStaffPasswordReset(email) {
  const cleanEmail = String(email || "").trim();
  if (!cleanEmail) throw new Error("لا يوجد بريد إلكتروني مسجّل لهذا الحساب.");
  await sendPasswordResetEmail(auth, cleanEmail);
}
