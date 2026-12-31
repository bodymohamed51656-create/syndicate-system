import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  browserLocalPersistence,
  browserSessionPersistence,
  createUserWithEmailAndPassword,
  deleteUser,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { get, onValue, ref, remove, set } from "firebase/database";
import { isInvalidUnverifiedEngineer } from "../components/admin/memberHelpers";
import { auth, db } from "../config/firebase";
import { todayCairoIso } from "../utils/date";
import {
  clearUserOfflineCaches,
  readOfflineCache,
  writeOfflineCache,
} from "../utils/offlineCache";
import {
  ACCESS_REVOKED_MESSAGE,
  requiresEmailVerification,
  resolveAccountAccess,
} from "../utils/roles";
import {
  isValidSyndicateId,
  normalizeEgyptPhone,
  normalizeSyndicateIdKey,
  SYNDICATE_ID_LENGTH,
} from "../utils/validation";

const INVALID_SYNDICATE_PURGED_MESSAGE = `تم حذف هذا الحساب تلقائياً لعدم مطابقة رقم القيد النقابي (يجب أن يتكوّن من ${SYNDICATE_ID_LENGTH} أرقام بالضبط) وعدم توثيقه. يمكنك إنشاء حساب جديد برقم قيد صحيح.`;

const AuthContext = createContext(null);
const SESSION_HINT_KEY = "ss360_session_hint_role";
const SESSION_ONLY_KEY = "ss360_session_only";

function readSessionHintRole() {
  if (typeof window === "undefined") return null;
  try {
    const val = window.localStorage.getItem(SESSION_HINT_KEY);
    return val === "admin" || val === "engineer" ? val : null;
  } catch {
    return null;
  }
}

function writeSessionHintRole(nextRole) {
  if (typeof window === "undefined") return;
  try {
    if (nextRole === "admin" || nextRole === "engineer") {
      if (window.sessionStorage.getItem(SESSION_ONLY_KEY) === "1") {
        window.localStorage.removeItem(SESSION_HINT_KEY);
        return;
      }
      window.localStorage.setItem(SESSION_HINT_KEY, nextRole);
    } else {
      window.localStorage.removeItem(SESSION_HINT_KEY);
      window.sessionStorage.removeItem(SESSION_ONLY_KEY);
    }
  } catch {
    // Ignore storage access errors in private browsing modes
  }
}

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
    case "auth/duplicate-syndicate-id":
      return "رقم القيد النقابي مسجل بالفعل لحساب آخر. لا يمكن إنشاء أكثر من حساب بنفس رقم القيد.";
    case "auth/invalid-syndicate-id":
      return `رقم القيد النقابي يجب أن يتكوّن من ${SYNDICATE_ID_LENGTH} أرقام بالضبط.`;
    case "auth/duplicate-phone":
      return "رقم الهاتف مسجل بالفعل لحساب آخر. لا يمكن إنشاء أكثر من حساب بنفس رقم الهاتف.";
    case "auth/unique-rules-not-deployed":
      return "تعذر التحقق من عدم تكرار رقم القيد أو الهاتف — يرجى نشر تحديث database.rules.json في Firebase Console.";
    case "auth/weak-password":
      return "كلمة المرور ضعيفة؛ يرجى اختيار 8 أحرف على الأقل.";
    case "auth/too-many-requests":
      return "تم إيقاف المحاولات مؤقتاً لكثرة المحاولات الخاطئة؛ انتظر قليلاً وحاول مجدداً.";
    case "auth/network-request-failed":
      return "تعذر الاتصال بالإنترنت. تحقق من الشبكة وحاول مرة أخرى.";
    case "auth/operation-not-allowed":
      return "تسجيل الحسابات أو الدخول بالبريد الإلكتروني غير مفعّل في Firebase Console بعد.";
    case "auth/access-revoked":
      return ACCESS_REVOKED_MESSAGE;
    case "auth/email-not-verified":
      return "يرجى تأكيد بريدك الإلكتروني أولاً عبر رابط التفعيل المرسل إليك.";
    default:
      return (typeof codeOrErr === "object" && codeOrErr?.message) || "حدث خطأ غير متوقع أثناء المصادقة. حاول مرة أخرى.";
  }
}

function makeAuthError(code, message) {
  const err = new Error(message);
  err.code = code;
  return err;
}

async function sendVerificationLink(firebaseUser) {
  if (!firebaseUser) {
    throw new Error("لا توجد جلسة نشطة لإرسال رابط التفعيل.");
  }
  try {
    const origin = typeof window !== "undefined" ? window.location.origin : "";
    if (origin) {
      await sendEmailVerification(firebaseUser, { url: `${origin}/login` });
      return;
    }
  } catch (err) {
    if (err?.code === "auth/too-many-requests") {
      throw err;
    }
  }
  await sendEmailVerification(firebaseUser);
}

async function claimUniqueKey(nodeName, key, uid) {
  if (!key || !uid) return { ok: false, reason: "invalid" };
  const keyRef = ref(db, `${nodeName}/${key}`);
  try {
    // Write-only claim: RTDB security rules reject with PERMISSION_DENIED if the key
    // already belongs to another uid, eliminating any need for cross-user .read access.
    await set(keyRef, uid);
    return { ok: true };
  } catch (err) {
    const msg = String(err?.message || err?.code || "").toLowerCase();
    if (msg.includes("permission_denied") || msg.includes("permission denied")) {
      return { ok: false, reason: "taken" };
    }
    throw err;
  }
}

function ensureEngineerUniqueIndexes(uid, engProfile) {
  if (!uid || !engProfile) return;
  const synKey = normalizeSyndicateIdKey(engProfile.syndicateId);
  const phoneKey = normalizeEgyptPhone(engProfile.phone);
  if (synKey) {
    claimUniqueKey("uniqueSyndicateIds", synKey, uid).catch(() => {});
  }
  if (phoneKey) {
    claimUniqueKey("uniquePhones", phoneKey, uid).catch(() => {});
  }
}

async function resolveUserRoleAndProfile(firebaseUser) {
  const adminSnap = await get(ref(db, `admins/${firebaseUser.uid}`));
  const adminVal = adminSnap.exists() ? adminSnap.val() : null;
  const adminAccess = resolveAccountAccess({
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: firebaseUser.displayName,
    adminVal,
    engineerVal: null,
  });
  if (adminAccess.role === "admin") {
    return adminAccess;
  }

  const engSnap = await get(ref(db, `engineers/${firebaseUser.uid}`));
  return resolveAccountAccess({
    uid: firebaseUser.uid,
    email: firebaseUser.email,
    displayName: firebaseUser.displayName,
    adminVal: null,
    engineerVal: engSnap.exists() ? engSnap.val() : null,
  });
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [emailVerified, setEmailVerified] = useState(false);
  const [role, setRole] = useState(null);
  const [sessionHintRole, setSessionHintRole] = useState(() => readSessionHintRole());
  const [adminRole, setAdminRole] = useState(null);
  const [allowedCommittees, setAllowedCommittees] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState("");
  const profileUnsubRef = useRef(null);
  const registeringRef = useRef(false);
  const loggingInRef = useRef(false);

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
            setEmailVerified(Boolean(firebaseUser?.emailVerified));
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
        if (!resolved.role) {
          clearProfileListener();
          clearUserOfflineCaches(firebaseUser.uid);
          writeSessionHintRole(null);
          setSessionHintRole(null);
          setUser(firebaseUser);
          setEmailVerified(Boolean(firebaseUser?.emailVerified));
          setRole(null);
          setAdminRole(null);
          setAllowedCommittees(null);
          setProfile(null);
          setAuthError(resolved.accessDeniedReason || ACCESS_REVOKED_MESSAGE);
          return resolved;
        }
        if (
          resolved.role === "engineer" &&
          isInvalidUnverifiedEngineer(resolved.profile, todayCairoIso())
        ) {
          const uid = firebaseUser.uid;
          const synKey = normalizeSyndicateIdKey(resolved.profile?.syndicateId);
          const phoneKey = normalizeEgyptPhone(resolved.profile?.phone);
          if (synKey) {
            await remove(ref(db, `uniqueSyndicateIds/${synKey}`)).catch(() => {});
          }
          if (phoneKey) {
            await remove(ref(db, `uniquePhones/${phoneKey}`)).catch(() => {});
          }
          let profileRemoved = false;
          try {
            await remove(ref(db, `engineers/${uid}`));
            profileRemoved = true;
          } catch {
            profileRemoved = false;
          }
          clearProfileListener();
          clearUserOfflineCaches(uid);
          if (profileRemoved) {
            await deleteUser(firebaseUser).catch(async () => {
              await signOut(auth).catch(() => {});
            });
          } else {
            await signOut(auth).catch(() => {});
          }
          setUser(null);
          setEmailVerified(false);
          setRole(null);
          writeSessionHintRole(null);
          setSessionHintRole(null);
          setAdminRole(null);
          setAllowedCommittees(null);
          setProfile(null);
          setAuthError(INVALID_SYNDICATE_PURGED_MESSAGE);
          return {
            role: null,
            adminRole: null,
            allowedCommittees: null,
            profile: null,
            accessDeniedReason: INVALID_SYNDICATE_PURGED_MESSAGE,
          };
        }
        setUser(firebaseUser);
        setEmailVerified(Boolean(firebaseUser?.emailVerified));
        setRole(resolved.role);
        writeSessionHintRole(resolved.role);
        setSessionHintRole(resolved.role);
        setAdminRole(resolved.adminRole);
        setAllowedCommittees(resolved.allowedCommittees);
        setProfile(resolved.profile);
        if (resolved.role === "engineer") {
          if (resolved.profile) {
            writeOfflineCache(`engineer_profile_${firebaseUser.uid}`, resolved.profile);
            ensureEngineerUniqueIndexes(firebaseUser.uid, resolved.profile);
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
          setEmailVerified(Boolean(firebaseUser?.emailVerified));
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
        setEmailVerified(Boolean(firebaseUser?.emailVerified));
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
        if (registeringRef.current || loggingInRef.current) return;
        clearProfileListener();
        writeSessionHintRole(null);
        setSessionHintRole(null);
        setUser(null);
        setEmailVerified(false);
        setRole(null);
        setAdminRole(null);
        setAllowedCommittees(null);
        setProfile(null);
        setAuthError("");
        setLoading(false);
        return;
      }

      if (registeringRef.current || loggingInRef.current) return;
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
    loggingInRef.current = true;
    try {
      if (typeof window !== "undefined") {
        try {
          if (rememberMe) {
            window.sessionStorage.removeItem(SESSION_ONLY_KEY);
          } else {
            window.sessionStorage.setItem(SESSION_ONLY_KEY, "1");
            window.localStorage.removeItem(SESSION_HINT_KEY);
          }
        } catch {
          // Ignore storage access errors
        }
      }
      await setPersistence(
        auth,
        rememberMe ? browserLocalPersistence : browserSessionPersistence
      );
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      const resolved = await loadRoleForUser(cred.user);
      if (!resolved) {
        throw new Error("تعذر التحقق من صلاحيات الحساب حالياً. حاول مرة أخرى.");
      }
      if (!resolved.role) {
        await signOut(auth).catch(() => {});
        setUser(null);
        setAuthError("");
        throw makeAuthError(
          "auth/access-revoked",
          resolved.accessDeniedReason || ACCESS_REVOKED_MESSAGE
        );
      }
      return resolved;
    } finally {
      loggingInRef.current = false;
    }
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
    const cleanSyndicateId = normalizeSyndicateIdKey(syndicateId);
    const cleanPhone = normalizeEgyptPhone(phone);

    if (!isValidSyndicateId(cleanSyndicateId)) {
      throw makeAuthError(
        "auth/invalid-syndicate-id",
        `رقم القيد النقابي يجب أن يتكوّن من ${SYNDICATE_ID_LENGTH} أرقام بالضبط.`
      );
    }
    if (!/^01[0125]\d{8}$/.test(cleanPhone)) {
      throw makeAuthError(
        "auth/invalid-phone",
        "يرجى إدخال رقم هاتف مصري صحيح مكوّن من 11 رقماً."
      );
    }

    registeringRef.current = true;
    try {
      // 1) Firebase Auth enforces email uniqueness atomically (auth/email-already-in-use).
      //    Full name is intentionally allowed to repeat across different accounts.
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      const uid = cred.user.uid;
      let claimedSyndicate = false;
      let claimedPhone = false;

      const rollback = async () => {
        if (claimedPhone) {
          await remove(ref(db, `uniquePhones/${cleanPhone}`)).catch(() => {});
        }
        if (claimedSyndicate) {
          await remove(ref(db, `uniqueSyndicateIds/${cleanSyndicateId}`)).catch(() => {});
        }
        await deleteUser(cred.user).catch(() => {});
      };

      const newEngineer = {
        id: uid,
        syndicateId: cleanSyndicateId,
        fullName: formattedName,
        division,
        branch,
        gradYear: Number(gradYear),
        phone: cleanPhone,
        email: cleanEmail,
        subscriptionStatus: "due",
        subscriptionExpiry: "—",
        verifiedBySyndicate: false,
        cardCertCode: "",
        createdAt: new Date().toISOString(),
      };

      try {
        // 2) Atomically claim unique syndicateId & phone before creating the engineer profile
        const synClaim = await claimUniqueKey("uniqueSyndicateIds", cleanSyndicateId, uid);
        if (!synClaim.ok) {
          if (synClaim.reason === "permission_denied") {
            throw makeAuthError("auth/unique-rules-not-deployed", "قواعد عدم التكرار غير منشورة.");
          }
          throw makeAuthError(
            "auth/duplicate-syndicate-id",
            "رقم القيد النقابي مسجل بالفعل لحساب آخر."
          );
        }
        claimedSyndicate = true;

        const phoneClaim = await claimUniqueKey("uniquePhones", cleanPhone, uid);
        if (!phoneClaim.ok) {
          if (phoneClaim.reason === "permission_denied") {
            throw makeAuthError("auth/unique-rules-not-deployed", "قواعد عدم التكرار غير منشورة.");
          }
          throw makeAuthError("auth/duplicate-phone", "رقم الهاتف مسجل بالفعل لحساب آخر.");
        }
        claimedPhone = true;

        await updateProfile(cred.user, { displayName: formattedName });
        await set(ref(db, `engineers/${uid}`), newEngineer);
      } catch (writeErr) {
        await rollback();
        throw writeErr;
      }

      let verificationSent = true;
      try {
        await sendVerificationLink(cred.user);
      } catch (verifyErr) {
        verificationSent = false;
        console.warn("Initial verification email send failed:", verifyErr);
      }

      setUser(cred.user);
      setEmailVerified(Boolean(cred.user.emailVerified));
      setRole("engineer");
      writeSessionHintRole("engineer");
      setSessionHintRole("engineer");
      setAdminRole(null);
      setAllowedCommittees(null);
      setProfile(newEngineer);
      writeOfflineCache(`engineer_profile_${uid}`, newEngineer);
      setAuthError("");
      setLoading(false);
      attachEngineerProfileListener(uid);
      return { ...newEngineer, verificationSent };
    } finally {
      registeringRef.current = false;
    }
  };

  const resendVerificationEmail = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) {
      throw new Error("لا توجد جلسة نشطة لإرسال رابط التفعيل.");
    }
    await sendVerificationLink(current);
  }, []);

  const refreshEmailVerification = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    const verified = Boolean(current.emailVerified);
    if (verified) {
      await current.getIdToken(true);
    }
    setEmailVerified(verified);
    return verified;
  }, []);

  const resetPassword = async (email) => {
    await sendPasswordResetEmail(auth, email.trim());
  };

  const logout = async () => {
    const currentUid = auth.currentUser?.uid || user?.uid;
    if (currentUid) {
      clearUserOfflineCaches(currentUid);
    }
    clearProfileListener();
    writeSessionHintRole(null);
    setSessionHintRole(null);
    setAuthError("");
    setEmailVerified(false);
    setAdminRole(null);
    setAllowedCommittees(null);
    await signOut(auth);
  };

  const needsEmailVerification = requiresEmailVerification({
    role,
    emailVerified,
    profile,
  });

  return (
    <AuthContext.Provider
      value={{
        user,
        emailVerified,
        needsEmailVerification,
        role,
        sessionHintRole,
        adminRole,
        allowedCommittees,
        profile,
        loading,
        authError,
        retryProfileLoad,
        login,
        registerEngineer,
        resendVerificationEmail,
        refreshEmailVerification,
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