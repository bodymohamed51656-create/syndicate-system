import { equalTo, onValue, orderByChild, push, query, ref, set, update } from "firebase/database";
import { db } from "../config/firebase";

export function subscribeMyComplaints(uid, callback, onError) {
  const q = query(ref(db, "complaints"), orderByChild("engineerId"), equalTo(uid));
  return onValue(
    q,
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      callback(list);
    },
    onError
  );
}

export function subscribeAllComplaints(callback, onError) {
  return onValue(
    ref(db, "complaints"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      callback(list);
    },
    onError
  );
}

export async function submitComplaint({
  engineerId,
  engineerName,
  syndicateId,
  type,
  subject,
  message,
}) {
  const newRef = push(ref(db, "complaints"));
  await set(newRef, {
    engineerId,
    engineerName,
    syndicateId: syndicateId || "—",
    type,
    subject: subject.trim(),
    message: message.trim(),
    status: "open",
    adminReply: "",
    repliedBy: "",
    repliedAt: "",
    createdAt: new Date().toISOString(),
  });
  return newRef.key;
}

export async function replyToComplaint(id, { status, adminReply, repliedBy }) {
  await update(ref(db, `complaints/${id}`), {
    status,
    adminReply: adminReply.trim(),
    repliedBy: repliedBy || "مسؤول النقابة",
    repliedAt: new Date().toISOString(),
  });
}