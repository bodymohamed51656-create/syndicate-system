const CACHE_PREFIX = "ss360_offline_v1_";
const DEFAULT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export function writeOfflineCache(key, data) {
  if (typeof window === "undefined" || !key) return;
  try {
    const payload = {
      savedAt: Date.now(),
      data,
    };
    window.localStorage.setItem(`${CACHE_PREFIX}${key}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function readOfflineCache(key, fallback = null, maxAgeMs = DEFAULT_MAX_AGE_MS) {
  if (typeof window === "undefined" || !key) return fallback;
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX}${key}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return fallback;
    if (
      typeof parsed.savedAt === "number" &&
      maxAgeMs > 0 &&
      Date.now() - parsed.savedAt > maxAgeMs
    ) {
      window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
      return fallback;
    }
    return parsed.data !== undefined ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

export function removeOfflineCache(key) {
  if (typeof window === "undefined" || !key) return;
  try {
    window.localStorage.removeItem(`${CACHE_PREFIX}${key}`);
  } catch {
    // Ignore
  }
}

export function clearUserOfflineCaches(uid) {
  if (typeof window === "undefined" || !uid) return;
  try {
    const suffix = `_${uid}`;
    const keysToDelete = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX) && k.endsWith(suffix)) {
        keysToDelete.push(k);
      }
    }
    keysToDelete.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore
  }
}
