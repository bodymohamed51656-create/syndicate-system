import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import IconTooltip from "./ui/IconTooltip";
import {
  markAllNotificationsRead,
  markNotificationRead,
  resolveNotificationLink,
  subscribeReadMap,
  subscribeUserNotifications,
} from "../services/notificationsService";

const TYPE_META = {
  event: {
    icon: "event",
    cls: "border-primary/25 bg-primary-tint text-on-primary-tint",
  },
  offer: {
    icon: "local_offer",
    cls: "border-primary/25 bg-primary-tint text-on-primary-tint",
  },
  opportunity: {
    icon: "work",
    cls: "border-primary/25 bg-primary-tint text-on-primary-tint",
  },
  request: {
    icon: "task_alt",
    cls: "border-secondary/30 bg-secondary-container/70 text-on-secondary-container",
  },
  alert: {
    icon: "campaign",
    cls: "border-tertiary/30 bg-tertiary-container text-on-tertiary-container",
  },
  info: {
    icon: "info",
    cls: "border-outline-variant bg-surface-container text-on-surface-variant",
  },
};

export default function NotificationsBell() {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [readMap, setReadMap] = useState({});
  const panelRef = useRef(null);
  const seenIdsRef = useRef(new Set());
  const initializedRef = useRef(false);
  const readMapRef = useRef({});

  useEffect(() => {
    readMapRef.current = readMap;
  }, [readMap]);

  useEffect(() => {
    if (!user?.uid) return undefined;
    initializedRef.current = false;
    seenIdsRef.current = new Set();

    const unsubNotifs = subscribeUserNotifications(
      user.uid,
      (list, meta) => {
        setItems(list);
        if (!meta?.ready) {
          list.forEach((n) => seenIdsRef.current.add(n.id));
          return;
        }
        if (!initializedRef.current) {
          initializedRef.current = true;
          list.forEach((n) => seenIdsRef.current.add(n.id));
          return;
        }

        const nowMs = Date.now();
        list.forEach((n) => {
          if (seenIdsRef.current.has(n.id)) return;
          seenIdsRef.current.add(n.id);
          if (readMapRef.current[n.id]) return;
          const createdMs = Date.parse(n.createdAt || "");
          if (Number.isFinite(createdMs) && nowMs - createdMs <= 90_000) {
            toast.info(n.title || "إشعار جديد من النقابة");
          }
        });
      },
      () => {}
    );
    const unsubReads = subscribeReadMap(user.uid, setReadMap);
    return () => {
      unsubNotifs();
      unsubReads();
    };
  }, [user?.uid, toast]);

  useEffect(() => {
    if (!open) return undefined;
    const onClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onClickOutside);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const unreadIds = useMemo(
    () => items.filter((item) => !readMap[item.id]).map((item) => item.id),
    [items, readMap]
  );

  const handleMarkAll = async () => {
    if (!user?.uid || unreadIds.length === 0) return;
    await markAllNotificationsRead(user.uid, unreadIds);
  };

  const handleNotificationClick = async (item) => {
    if (user?.uid && !readMap[item.id]) {
      try {
        await markNotificationRead(user.uid, item.id);
      } catch (err) {
        console.error("Failed to mark notification as read:", err);
      }
    }
    setOpen(false);
    navigate(resolveNotificationLink(item, role));
  };

  return (
    <div className="relative font-body" ref={panelRef}>
      <IconTooltip label="الإشعارات والتنبيهات" disabled={open} align="center">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="الإشعارات والتنبيهات"
          aria-expanded={open}
          className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-on-surface-variant transition-colors duration-150 hover:bg-surface-container-low hover:text-primary"
        >
          <span className="material-symbols-outlined text-[20px]" aria-hidden="true">
            notifications
          </span>
          {unreadIds.length > 0 && (
            <span className="tabular-nums absolute right-0.5 top-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-error px-1 font-label text-[10px] font-bold text-on-error">
              {unreadIds.length > 9 ? "9+" : unreadIds.length}
            </span>
          )}
        </button>
      </IconTooltip>

      {open && (
        <div className="fixed inset-x-3 top-16 z-40 overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest shadow-2xl sm:absolute sm:inset-x-auto sm:left-0 sm:top-12 sm:w-80 sm:rounded-xl sm:shadow-xl">
          <div className="flex items-center justify-between border-b border-outline-variant bg-surface-container-low/60 px-gutter-md py-gutter-sm">
            <div>
              <p className="font-headline text-title-md text-on-surface">الإشعارات والتنبيهات</p>
              <p className="font-label text-label-sm text-on-surface-variant">
                {unreadIds.length > 0
                  ? `${unreadIds.length} إشعار غير مقروء`
                  : "لا توجد تنبيهات جديدة"}
              </p>
            </div>
            <div className="flex items-center gap-1">
              {unreadIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAll}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 font-label text-label-sm text-primary transition-colors hover:bg-primary-tint"
                  title="تحديد الكل كمقروء"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    done_all
                  </span>
                  <span>قراءة الكل</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق الإشعارات"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-on-surface-variant transition-colors hover:bg-surface-container hover:text-on-surface"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
              </button>
            </div>
          </div>

          <div className="max-h-80 divide-y divide-outline-variant/60 overflow-y-auto">
            {items.length === 0 ? (
              <p className="px-gutter-md py-10 text-center font-label text-label-md text-on-surface-variant">
                لا توجد إشعارات مرسلة حالياً.
              </p>
            ) : (
              items.map((item) => {
                const isRead = Boolean(readMap[item.id]);
                const meta = TYPE_META[item.type] || TYPE_META.info;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={`flex w-full items-start gap-gutter-sm px-gutter-md py-gutter-sm text-right transition-colors duration-state-change hover:bg-surface-container-low ${
                      isRead ? "bg-surface-container-lowest" : "bg-primary-tint/40"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border ${meta.cls}`}
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        {meta.icon}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-title text-label-lg text-on-surface">{item.title}</p>
                        {!isRead && (
                          <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                        )}
                      </div>
                      <p className="mt-0.5 font-body text-label-md leading-relaxed text-on-surface-variant">
                        {item.body}
                      </p>
                      <p className="tabular-nums mt-1 font-label text-[11px] text-outline">
                        {(item.createdAt || "").slice(0, 10)}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
