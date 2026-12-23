import { onValue, ref } from "firebase/database";
import { db } from "../config/firebase";

export function subscribeEngineersList(callback, onError) {
  return onValue(
    ref(db, "engineers"),
    (snap) => {
      if (!snap.exists()) {
        callback([]);
        return;
      }
      const list = Object.entries(snap.val())
        .map(([id, item]) => ({ id, ...item }))
        .sort((a, b) => (a.fullName || "").localeCompare(b.fullName || "", "ar"));
      callback(list);
    },
    onError
  );
}