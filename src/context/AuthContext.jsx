import { createContext, useContext, useEffect, useState } from "react";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { get, ref, set } from "firebase/database";
import { auth, db } from "../config/firebase";

const AuthContext = createContext(null);

export function mapAuthError(code) {
  switch (code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    case "auth/invalid-email":
      return "صيغة البريد الإلكتروني غير صحيحة.";
    case "auth/email-already-in-use":
      return "هذا البريد الإلكتروني مسجل بالفعل — استخدم تبويب تسجيل الدخول.";
    case "auth/weak-password":
      return "كلمة المرور ضعيفة؛ استخدم 6 أحرف على الأقل.";
    case "auth/too-many-requests":
      return "تم إيقاف المحاولات مؤقتاً لكثرة المحاولات الخاطئة؛ انتظر قليلاً وحاول مجدداً.";
    case "auth/network-request-failed":
      return "تعذر الاتصال بالإنترنت. تحقق من الشبكة وحاول مرة أخرى.";
    case "auth/operation-not-allowed":
      return "تسجيل الدخول بالبريد الإلكتروني غير مفعّل في Firebase Console بعد.";
    default:
      return "حدث خطأ غير متوقع أثناء المصادقة. حاول مرة أخرى.";
  }
}

async function resolveUserRoleAndProfile(firebaseUser) {
  const adminSnap = await get(ref(db, `admins/${firebaseUser.uid}`));
  if (adminSnap.exists() && adminSnap.val() === true) {
    return {
      role: "admin",
      profile: {
        id: firebaseUser.uid,
        fullName: firebaseUser.displayName || "مسؤول النقابة",
        email: firebaseUser.email,
      },
    };
  }

  const engSnap = await get(ref(db, `engineers/${firebaseUser.uid}`));
  return {
    role: "engineer",
    profile: engSnap.exists() ? engSnap.val() : null,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setRole(null);
        setProfile(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      try {
        const resolved = await resolveUserRoleAndProfile(firebaseUser);
        setUser(firebaseUser);
        setRole(resolved.role);
        setProfile(resolved.profile);
      } catch (err) {
        console.error("Auth role check failed:", err);
        setUser(firebaseUser);
        setRole("engineer");
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, []);

  const login = async (email, password) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const resolved = await resolveUserRoleAndProfile(cred.user);
    setUser(cred.user);
    setRole(resolved.role);
    setProfile(resolved.profile);
    return resolved.role;
  };

  const registerEngineer = async ({
    fullName,
    syndicateId,
    division,
    branch,
    gradYear,
    phone,
    email,
    password,
  }) => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim();
    const formattedName = cleanName.startsWith("م/") ? cleanName : `م/ ${cleanName}`;

    const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
    await updateProfile(cred.user, { displayName: formattedName });

    const newEngineer = {
      id: cred.user.uid,
      syndicateId: syndicateId.trim(),
      fullName: formattedName,
      division,
      branch,
      gradYear: Number(gradYear),
      phone: phone.trim(),
      email: cleanEmail,
      subscriptionStatus: "due",
      subscriptionExpiry: "—",
      cardCertCode: "",
      createdAt: new Date().toISOString(),
    };

    await set(ref(db, `engineers/${cred.user.uid}`), newEngineer);
    setUser(cred.user);
    setRole("engineer");
    setProfile(newEngineer);
    return newEngineer;
  };

  const resetPassword = async (email) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{ user, role, profile, loading, login, registerEngineer, resetPassword, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}