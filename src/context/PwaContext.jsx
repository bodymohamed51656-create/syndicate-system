import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

const PwaContext = createContext(null);

function detectStandalone() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)")?.matches === true ||
    window.navigator?.standalone === true
  );
}

function detectIos() {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const ua = navigator.userAgent || "";
  return /iphone|ipad|ipod/i.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
}

export function PwaProvider({ children }) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );
  const [justReconnected, setJustReconnected] = useState(false);
  const [isInstalled, setIsInstalled] = useState(() => detectStandalone());
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [waitingWorker, setWaitingWorker] = useState(null);
  const [installing, setInstalling] = useState(false);

  const wasOfflineRef = useRef(!isOnline);
  const reconnectTimerRef = useRef(null);
  const isIos = useMemo(() => detectIos(), []);

  // Track online / offline connectivity
  useEffect(() => {
    const handleOffline = () => {
      wasOfflineRef.current = true;
      setIsOnline(false);
      setJustReconnected(false);
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
    };

    const handleOnline = () => {
      setIsOnline(true);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setJustReconnected(true);
        reconnectTimerRef.current = window.setTimeout(() => {
          setJustReconnected(false);
          reconnectTimerRef.current = null;
        }, 3500);
      }
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
      }
    };
  }, []);

  // Capture beforeinstallprompt & appinstalled events
  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    const mql = window.matchMedia?.("(display-mode: standalone)");
    const handleDisplayModeChange = (e) => {
      if (e.matches) {
        setIsInstalled(true);
        setDeferredPrompt(null);
      }
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);
    if (mql?.addEventListener) {
      mql.addEventListener("change", handleDisplayModeChange);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
      if (mql?.removeEventListener) {
        mql.removeEventListener("change", handleDisplayModeChange);
      }
    };
  }, []);

  // Register Service Worker & track available updates
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return undefined;

    let mounted = true;
    let refreshing = false;

    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener("controllerchange", handleControllerChange);

    const registerSw = async () => {
      try {
        const reg = await navigator.serviceWorker.register("/sw.js");
        if (!mounted) return;

        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
        }

        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (
              mounted &&
              newWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(newWorker);
            }
          });
        });
      } catch {
        // Ignore registration errors in unsupported environments
      }
    };

    if (document.readyState === "complete") {
      registerSw();
    } else {
      window.addEventListener("load", registerSw, { once: true });
    }

    return () => {
      mounted = false;
      navigator.serviceWorker.removeEventListener("controllerchange", handleControllerChange);
      window.removeEventListener("load", registerSw);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    if (isInstalled) {
      return { outcome: "installed" };
    }
    if (!deferredPrompt) {
      return { outcome: "manual" };
    }
    setInstalling(true);
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === "accepted") {
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
      return { outcome: choice?.outcome || "dismissed" };
    } catch {
      return { outcome: "manual" };
    } finally {
      setInstalling(false);
    }
  }, [deferredPrompt, isInstalled]);

  const applyUpdate = useCallback(() => {
    if (waitingWorker) {
      waitingWorker.postMessage({ type: "SKIP_WAITING" });
      setWaitingWorker(null);
    } else {
      window.location.reload();
    }
  }, [waitingWorker]);

  const value = useMemo(
    () => ({
      isOnline,
      justReconnected,
      isInstalled,
      isIos,
      canNativeInstall: Boolean(deferredPrompt) && !isInstalled,
      installing,
      updateAvailable: Boolean(waitingWorker),
      promptInstall,
      applyUpdate,
    }),
    [
      isOnline,
      justReconnected,
      isInstalled,
      isIos,
      deferredPrompt,
      installing,
      waitingWorker,
      promptInstall,
      applyUpdate,
    ]
  );

  return <PwaContext.Provider value={value}>{children}</PwaContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePwa() {
  const ctx = useContext(PwaContext);
  if (!ctx) {
    throw new Error("usePwa must be used inside PwaProvider");
  }
  return ctx;
}
