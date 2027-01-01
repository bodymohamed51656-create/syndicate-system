import {
  equalTo,
  onValue,
  orderByChild,
  query,
  ref,
  remove,
  runTransaction,
  set,
  update,
} from "firebase/database";
import { db } from "../config/firebase";
import { THEME_COLORS } from "../config/theme";
import { todayCairoIso } from "../utils/date";
import { generateSecureDigits } from "../utils/validation";

const DEFAULT_REGISTRABLE_CATEGORIES = new Set(["فعاليات ومؤتمرات", "رحلات", "مسابقات"]);

/**
 * Determines whether a published news/event item supports engineer RSVP & QR tickets.
 */
export function isEventRegistrable(item) {
  if (!item || typeof item !== "object") return false;
  if (typeof item.registrationEnabled === "boolean") {
    return item.registrationEnabled;
  }
  return DEFAULT_REGISTRABLE_CATEGORIES.has(String(item.category || "").trim());
}

export function buildEventRegistrationKey(eventId, uid) {
  return `${String(eventId || "").trim()}__${String(uid || "").trim()}`;
}

export function subscribeMyEventRegistrations(uid, callback, onError) {
  if (!uid) {
    callback({});
    return () => {};
  }
  const q = query(ref(db, "eventRegistrations"), orderByChild("engineerId"), equalTo(uid));
  return onValue(
    q,
    (snap) => {
      if (!snap.exists()) {
        callback({});
        return;
      }
      const byEventId = {};
      Object.entries(snap.val() || {}).forEach(([id, item]) => {
        if (item && typeof item === "object" && item.eventId) {
          byEventId[item.eventId] = { id, ...item };
        }
      });
      callback(byEventId);
    },
    onError
  );
}

export function subscribeEventCounts(callback, onError) {
  return onValue(
    ref(db, "eventRegistrationCounts"),
    (snap) => {
      if (!snap.exists()) {
        callback({});
        return;
      }
      const raw = snap.val() || {};
      const map = {};
      Object.entries(raw).forEach(([eventId, count]) => {
        map[eventId] = Math.max(0, Number(count || 0));
      });
      callback(map);
    },
    onError
  );
}

export function subscribeAllEventRegistrations(callback, onError) {
  return onValue(
    ref(db, "eventRegistrations"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val() || {})
        .filter(([, item]) => item && typeof item === "object")
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.registeredAt || "").localeCompare(a.registeredAt || ""));
      callback(list);
    },
    onError
  );
}

export async function registerForEvent({ event, engineer }) {
  if (!event?.id || !engineer?.id) {
    throw new Error("بيانات الفعالية أو المهندس غير مكتملة.");
  }

  const regKey = buildEventRegistrationKey(event.id, engineer.id);
  const regRef = ref(db, `eventRegistrations/${regKey}`);
  const capacity = Math.max(0, Number(event.capacity || 0));
  const countRef = ref(db, `eventRegistrationCounts/${event.id}`);

  let tx;
  try {
    tx = await runTransaction(countRef, (current) => {
      const val = Number(current || 0);
      if (capacity > 0 && val >= capacity) {
        return undefined; // Abort: event is full
      }
      return val + 1;
    });
  } catch (err) {
    if (String(err?.message || "").toLowerCase().includes("permission_denied")) {
      throw new Error(
        "تعذر التسجيل: تأكد من نشر أحدث قواعد الأمان (database.rules.json) في Firebase.",
        { cause: err }
      );
    }
    throw err;
  }

  if (!tx.committed) {
    throw new Error("عذراً، اكتمل العدد المتاح لهذه الفعالية.");
  }

  const now = new Date().toISOString();
  const year = todayCairoIso().slice(0, 4);
  const record = {
    eventId: event.id,
    eventTitle: String(event.title || "").trim(),
    eventCategory: String(event.category || "").trim(),
    eventDate: String(event.eventDate || event.expiresAt || "").trim(),
    eventLocation: String(event.eventLocation || "مقر نقابة المهندسين بالبحيرة — دمنهور").trim(),
    engineerId: engineer.id,
    engineerName: String(engineer.fullName || engineer.email || "مهندس").trim(),
    syndicateId: String(engineer.syndicateId || "—").trim(),
    division: String(engineer.division || "—").trim(),
    phone: String(engineer.phone || "—").trim(),
    ticketCode: `EVT-${year}-${generateSecureDigits(4)}`,
    status: "registered",
    registeredAt: now,
  };

  try {
    await set(regRef, record);
    return { id: regKey, ...record };
  } catch (err) {
    await runTransaction(countRef, (current) => Math.max(0, Number(current || 0) - 1)).catch(
      () => {}
    );
    if (String(err?.message || "").toLowerCase().includes("permission_denied")) {
      throw new Error(
        "تعذر إتمام التسجيل: قد تكون مسجلاً مسبقاً أو يلزم تحديث قواعد قاعدة البيانات.",
        { cause: err }
      );
    }
    throw err;
  }
}

export async function cancelEventRegistration({ eventId, uid }) {
  if (!eventId || !uid) return;
  const regKey = buildEventRegistrationKey(eventId, uid);
  const regRef = ref(db, `eventRegistrations/${regKey}`);

  await remove(regRef);
  const countRef = ref(db, `eventRegistrationCounts/${eventId}`);
  await runTransaction(countRef, (current) => Math.max(0, Number(current || 0) - 1)).catch(
    () => {}
  );
}

export async function toggleAttendeeCheckIn({ regId, checkedIn, adminName = "مسؤول النقابة" }) {
  if (!regId) return;
  const now = new Date().toISOString();
  await update(ref(db, `eventRegistrations/${regId}`), {
    status: checkedIn ? "checked_in" : "registered",
    checkedInAt: checkedIn ? now : "",
    checkedInBy: checkedIn ? adminName : "",
  });
}

export async function exportEventAttendeesExcel(eventItem, attendees = []) {
  const { default: writeXlsxFile } = await import("write-excel-file/universal-single-thread");

  const headers = [
    "م",
    "اسم المهندس",
    "رقم القيد",
    "الشعبة",
    "رقم الهاتف",
    "كود التذكرة",
    "حالة الحضور",
    "تاريخ التسجيل",
  ];

  const headerRow = headers.map((label) => ({
    value: label,
    fontWeight: "bold",
    color: THEME_COLORS["on-primary"],
    backgroundColor: THEME_COLORS.primary,
    align: "center",
    alignVertical: "center",
    borderStyle: "thin",
    borderColor: THEME_COLORS["on-primary-tint"],
  }));

  const dataRows = attendees.map((att, idx) => {
    const zebra = idx % 2 === 1 ? THEME_COLORS["surface-container-low"] : "#FFFFFF";
    const statusLabel = att.status === "checked_in" ? "تم الحضور" : "مسجّل";
    const vals = [
      idx + 1,
      att.engineerName || "—",
      String(att.syndicateId || "—"),
      att.division || "—",
      String(att.phone || "—"),
      att.ticketCode || "—",
      statusLabel,
      (att.registeredAt || "").slice(0, 10) || "—",
    ];
    return vals.map((val, colIdx) => {
      const isTextCode = colIdx === 2 || colIdx === 4 || colIdx === 5;
      return {
        value: val,
        type: colIdx === 0 ? Number : String,
        format: isTextCode ? "@" : undefined,
        align: colIdx === 0 || colIdx === 2 || colIdx === 5 || colIdx === 6 ? "center" : "right",
        alignVertical: "center",
        backgroundColor: zebra,
        borderStyle: "thin",
        borderColor: "#D8DCE8",
        wrap: true,
      };
    });
  });

  const rows = [headerRow, ...dataRows];
  const columns = [
    { width: 6 },
    { width: 28 },
    { width: 14 },
    { width: 24 },
    { width: 16 },
    { width: 18 },
    { width: 15 },
    { width: 16 },
  ];

  const blob = await writeXlsxFile(rows, {
    sheet: "كشف الحضور",
    columns,
    rightToLeft: true,
    stickyRowsCount: 1,
    orientation: "landscape",
    autoFilter:
      dataRows.length > 0
        ? { from: { row: 1, column: 1 }, to: { row: rows.length, column: headers.length } }
        : false,
  });

  const safeSlug = String(eventItem?.id || "event").replace(/[^a-zA-Z0-9_-]/g, "");
  const fileName = `event-attendees-${safeSlug}-${todayCairoIso()}.xlsx`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  return { fileName, count: attendees.length };
}
