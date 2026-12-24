import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { get, onValue, ref, set } from "firebase/database";
import { auth, db } from "../config/firebase";
import {
  clearUserOfflineCaches,
  readOfflineCache,
  writeOfflineCache,
} from "../utils/offlineCache";

const AuthContext = createContext(null);

// eslint-disable-next-line react-refresh/only-export-components
export function mapAuthError(codeOrErr) {
  const code = typeof codeOrErr === "string" ? codeOrErr : codeOrErr?.code || "";
  switch (code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    case "auth/invalid-email":
      return "صيغة البريد الإلكتروني غير صحيحة.";
    case "auth/email-already-in-use":
      return "هذا البريد الإلكتروني مسجل بالفعل — يمكنك تسجيل الدخول.";
    case "auth/weak-password":
      return "كلمة المرور ضعيفة؛ يرجى اختيار 8 أحرف على الأقل.";
    case "auth/too-many-requests":
      return "تم إيقاف المحاولات مؤقتاً لكثرة المحاولات الخاطئة؛ انتظر قليلاً وحاول مجدداً.";
    case "auth/network-request-failed":
      return "تعذر الاتصال بالإنترنت. تحقق من الشبكة وحاول مرة أخرى.";
    case "auth/operation-not-allowed":
      return "تسجيل الحسابات أو الدخول بالبريد الإلكتروني غير مفعّل في Firebase Console بعد.";
    default:
      return (typeof codeOrErr === "object" && codeOrErr?.message) || "حدث خطأ غير متوقع أثناء المصادقة. حاول مرة أخرى.";
  }
}

const VALID_ADMIN_ROLES = new Set(["super_admin", "reviewer", "committee_editor"]);

async function resolveUserRoleAndProfile(firebaseUser) {
  const adminSnap = await get(ref(db, `admins/${firebaseUser.uid}`));
  if (adminSnap.exists()) {
    const adminVal = adminSnap.val();
    const isLegacyBool = adminVal === true;
    const isRoleObj =
      adminVal &&
      typeof adminVal === "object" &&
      typeof adminVal.role === "string" &&
      VALID_ADMIN_ROLES.has(adminVal.role);

    if (isLegacyBool || isRoleObj) {
      const adminRole = isLegacyBool ? "super_admin" : adminVal.role;
      const allowedCommittees = isLegacyBool
        ? null
        : adminVal.committees && typeof adminVal.committees === "object"
        ? Object.keys(adminVal.committees).filter((k) => Boolean(adminVal.committees[k]))
        : [];

      return {
        role: "admin",
        adminRole,
        allowedCommittees,
        profile: {
          id: firebaseUser.uid,
          fullName: (isRoleObj && adminVal.fullName) || firebaseUser.displayName || "مسؤول النقابة",
          email: firebaseUser.email,
        },
      };
    }
  }

  const engSnap = await get(ref(db, `engineers/${firebaseUser.uid}`));
  return {
    role: "engineer",
    adminRole: null,
    allowedCommittees: null,
    profile: engSnap.exists() ? engSnap.val() : null,
  };
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [adminRole, setAdminRole] = useState(null);
  const [allowedCommittees, setAllowedCommittees] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const profileUnsubRef = useRef(null);
  const registeringRef = useRef(false);

  const clearProfileListener = useCallback(() => {
    if (profileUnsubRef.current) {
      profileUnsubRef.current();
      profileUnsubRef.current = null;
    }
  }, []);

  const attachEngineerProfileListener = useCallback(
    (uid) => {
      clearProfileListener();
      profileUnsubRef.current = onValue(
        ref(db, `engineers/${uid}`),
        (snap) => {
          if (snap.exists()) {
            const nextProfile = snap.val();
            setProfile(nextProfile);
            writeOfflineCache(`engineer_profile_${uid}`, nextProfile);
          }
        },
        (err) => {
          console.warn("Live engineer profile listener failed:", err);
        }
      );
    },
    [clearProfileListener]
  );

  const loadRoleForUser = useCallback(
    async (firebaseUser) => {
      setLoading(true);
      setAuthError("");
      try {
        // Offline-first fallback ONLY for previously verified engineer profiles (never admin)
        if (typeof navigator !== "undefined" && !navigator.onLine) {
          const cachedEngineer = readOfflineCache(`engineer_profile_${firebaseUser.uid}`, null);
          if (cachedEngineer) {
            setUser(firebaseUser);
            setRole("engineer");
            setAdminRole(null);
            setAllowedCommittees(null);
            setProfile(cachedEngineer);
            attachEngineerProfileListener(firebaseUser.uid);
            return {
              role: "engineer",
              adminRole: null,
              allowedCommittees: null,
              profile: cachedEngineer,
            };
          }
        }

        const resolved = await resolveUserRoleAndProfile(firebaseUser);
        setUser(firebaseUser);
        setRole(resolved.role);
        setAdminRole(resolved.adminRole);
        setAllowedCommittees(resolved.allowedCommittees);
        setProfile(resolved.profile);
        if (resolved.role === "engineer") {
          if (resolved.profile) {
            writeOfflineCache(`engineer_profile_${firebaseUser.uid}`, resolved.profile);
          }
          attachEngineerProfileListener(firebaseUser.uid);
        } else {
          clearProfileListener();
        }
        return resolved;
      } catch (err) {
        console.error("Auth role check failed:", err);
        const cachedEngineer = readOfflineCache(`engineer_profile_${firebaseUser.uid}`, null);
        if (cachedEngineer && typeof navigator !== "undefined" && !navigator.onLine) {
          setUser(firebaseUser);
          setRole("engineer");
          setAdminRole(null);
          setAllowedCommittees(null);
          setProfile(cachedEngineer);
          attachEngineerProfileListener(firebaseUser.uid);
          return {
            role: "engineer",
            adminRole: null,
            allowedCommittees: null,
            profile: cachedEngineer,
          };
        }
        clearProfileListener();
        setUser(firebaseUser);
        setRole(null);
        setAdminRole(null);
        setAllowedCommittees(null);
        setProfile(null);
        setAuthError(
          "تعذر التحقق من صلاحيات الحساب بسبب خطأ في الاتصال بقاعدة البيانات. يرجى إعادة المحاولة."
        );
        return null;
      } finally {
        setLoading(false);
      }
    },
    [attachEngineerProfileListener, clearProfileListener]
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        if (registeringRef.current) return;
        clearProfileListener();
        setUser(null);
        setRole(null);
        setAdminRole(null);
        setAllowedCommittees(null);
        setProfile(null);
        setAuthError("");
        setLoading(false);
        return;
      }

      if (registeringRef.current) return;
      await loadRoleForUser(firebaseUser);
    });

    return () => {
      unsub();
      clearProfileListener();
    };
  }, [clearProfileListener, loadRoleForUser]);

  const retryProfileLoad = useCallback(async () => {
    if (!auth.currentUser) return null;
    return loadRoleForUser(auth.currentUser);
  }, [loadRoleForUser]);

  const login = async (email, password, rememberMe = true) => {
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence
    );
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    const resolved = await loadRoleForUser(cred.user);
    if (!resolved) {
      throw new Error("تعذر التحقق من صلاحيات الحساب حالياً. حاول مرة أخرى.");
    }
    return resolved;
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

    registeringRef.current = true;
    try {
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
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
        verifiedBySyndicate: false,
        cardCertCode: "",
        createdAt: new Date().toISOString(),
      };

      try {
        await updateProfile(cred.user, { displayName: formattedName });
        await set(ref(db, `engineers/${cred.user.uid}`), newEngineer);
      } catch (writeErr) {
        await deleteUser(cred.user).catch(() => {});
        throw writeErr;
      }

      setUser(cred.user);
      setRole("engineer");
      setAdminRole(null);
      setAllowedCommittees(null);
      setProfile(newEngineer);
      setAuthError("");
      setLoading(false);
      attachEngineerProfileListener(cred.user.uid);
      return newEngineer;
    } finally {
      registeringRef.current = false;
    }
  };

  const resetPassword = async (email) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    const currentUid = auth.currentUser?.uid || user?.uid;
    if (currentUid) {
      clearUserOfflineCaches(currentUid);
    }
    clearProfileListener();
    setAuthError("");
    setAdminRole(null);
    setAllowedCommittees(null);
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        adminRole,
        allowedCommittees,
        profile,
        loading,
        authError,
        retryProfileLoad,
        login,
        registerEngineer,
        resetPassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}