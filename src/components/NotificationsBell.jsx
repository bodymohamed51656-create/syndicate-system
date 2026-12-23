import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, Calendar, CheckCheck, FileCheck2, Info, Megaphone, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import {
  markAllNotificationsRead,
  markNotificationRead,
  resolveNotificationLink,
  subscribeReadMap,
  subscribeUserNotifications,
} from "../services/notificationsService";

const TYPE_META = {
  event: { icon: Calendar, cls: "bg-blue-50 text-blue-700 border-blue-100" },
  request: { icon: FileCheck2, cls: "bg-emerald-50 text-emerald-700 border-emerald-100" },
  alert: { icon: Megaphone, cls: "bg-amber-50 text-amber-700 border-amber-100" },
  info: { icon: Info, cls: "bg-slate-100 text-slate-700 border-slate-200" },
};

export default function NotificationsBell() {
  const { user, role } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [readMap, setReadMap] = useState({});
  const panelRef = useRef(null);

  useEffect(() => {
    if (!user?.uid) return undefined;
    const unsubNotifs = subscribeUserNotifications(user.uid, setItems, () => setItems([]));
    const unsubReads = subscribeReadMap(user.uid, setReadMap);
    return () => {
      unsubNotifs();
      unsubReads();
    };
  }, [user?.uid]);

  useEffect(() => {
    if (!open) return undefined;
    const onClickOutside = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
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
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="الإشعارات والتنبيهات"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadIds.length > 0 && (
          <span className="tabular-nums absolute -left-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-extrabold text-white">
            {unreadIds.length > 9 ? "9+" : unreadIds.length}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-11 z-40 w-80 max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div>
              <p className="text-xs font-extrabold text-slate-900">الإشعارات والتنبيهات</p>
              <p className="text-[10px] text-slate-500">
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
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[10px] font-bold text-blue-700 hover:bg-blue-50"
                  title="تحديد الكل كمقروء"
                >
                  <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  قراءة الكل
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="إغلاق الإشعارات"
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {items.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs font-semibold text-slate-500">
                لا توجد إشعارات مرسلة حالياً.
              </p>
            ) : (
              items.map((item) => {
                const isRead = Boolean(readMap[item.id]);
                const meta = TYPE_META[item.type] || TYPE_META.info;
                const Icon = meta.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={`flex w-full items-start gap-3 px-4 py-3 text-right transition hover:bg-slate-50 ${
                      isRead ? "bg-white" : "bg-blue-50/40"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${meta.cls}`}
                    >
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-extrabold text-slate-900">{item.title}</p>
                        {!isRead && (
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                        )}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                        {item.body}
                      </p>
                      <p className="tabular-nums mt-1 text-[10px] font-semibold text-slate-400">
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