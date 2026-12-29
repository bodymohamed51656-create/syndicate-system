import { equalTo, get, orderByChild, query, ref } from "firebase/database";
import { db } from "../config/firebase";

const SEARCH_QUERIES = [
  ["services", () => ref(db, "services")],
  ["committees", () => ref(db, "committees")],
  ["news", () => query(ref(db, "news"), orderByChild("status"), equalTo("published"))],
  ["offers", () => query(ref(db, "offers"), orderByChild("status"), equalTo("active"))],
  ["opportunities", () => query(ref(db, "opportunities"), orderByChild("status"), equalTo("published"))],
  ["libraryItems", () => query(ref(db, "libraryItems"), orderByChild("status"), equalTo("published"))],
  ["educationItems", () => query(ref(db, "educationItems"), orderByChild("status"), equalTo("published"))],
];

/**
 * Fetches published/active searchable syndicate collections for GlobalSearch,
 * matching server-enforced Firebase Realtime Database query rules.
 */
export async function fetchGlobalSearchCollections() {
  const entries = await Promise.all(
    SEARCH_QUERIES.map(([key, buildQuery]) =>
      get(buildQuery())
        .then((snap) => [key, snap.exists() ? snap.val() : {}])
        .catch(() => [key, {}])
    )
  );
  return Object.fromEntries(entries);
}
