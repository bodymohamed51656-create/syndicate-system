import { onValue, ref } from "firebase/database";
import { db } from "../config/firebase";

function snapToObjectList(snap) {
  if (!snap.exists()) return [];
  return Object.entries(snap.val() || {})
    .filter(([, val]) => val && typeof val === "object")
    .map(([id, val]) => ({ id, ...val }));
}

/**
 * Subscribes to live overview counters and request streams for AdminHome,
 * keeping Firebase RTDB queries encapsulated in the services layer.
 */
export function subscribeAdminOverviewData(
  {
    canViewMembers = false,
    canViewRequests = false,
    canViewTreasury = false,
    canViewComplaints = false,
  } = {},
  {
    onEngineersCount,
    onRequests,
    onBookedTreasuryCount,
    onOpenComplaintsCount,
    onNewsCount,
    onOffersCount,
    onOpportunitiesCount,
    onCommitteesCount,
  } = {}
) {
  const unsubs = [];

  if (canViewMembers) {
    unsubs.push(
      onValue(
        ref(db, "engineers"),
        (s) => onEngineersCount?.(s.exists() ? Object.keys(s.val() || {}).length : 0),
        () => {}
      )
    );
  }

  if (canViewRequests) {
    unsubs.push(
      onValue(
        ref(db, "requests"),
        (s) => onRequests?.(snapToObjectList(s)),
        () => onRequests?.([])
      )
    );
  }

  if (canViewTreasury) {
    unsubs.push(
      onValue(
        ref(db, "treasurySlots"),
        (s) => {
          if (!s.exists()) {
            onBookedTreasuryCount?.(0);
            return;
          }
          const booked = Object.values(s.val() || {}).filter((t) => t?.status === "booked").length;
          onBookedTreasuryCount?.(booked);
        },
        () => {}
      )
    );
  }

  if (canViewComplaints) {
    unsubs.push(
      onValue(
        ref(db, "complaints"),
        (s) => {
          if (!s.exists()) {
            onOpenComplaintsCount?.(0);
            return;
          }
          const open = Object.values(s.val() || {}).filter((item) => item?.status !== "resolved").length;
          onOpenComplaintsCount?.(open);
        },
        () => {}
      )
    );
  }

  unsubs.push(
    onValue(
      ref(db, "news"),
      (s) => onNewsCount?.(s.exists() ? Object.keys(s.val() || {}).length : 0),
      () => {}
    )
  );

  if (onOffersCount) {
    unsubs.push(
      onValue(
        ref(db, "offers"),
        (s) => onOffersCount(s.exists() ? Object.keys(s.val() || {}).length : 0),
        () => {}
      )
    );
  }

  if (onOpportunitiesCount) {
    unsubs.push(
      onValue(
        ref(db, "opportunities"),
        (s) => onOpportunitiesCount(s.exists() ? Object.keys(s.val() || {}).length : 0),
        () => {}
      )
    );
  }

  if (onCommitteesCount) {
    unsubs.push(
      onValue(
        ref(db, "committees"),
        (s) => onCommitteesCount(s.exists() ? Object.keys(s.val() || {}).length : 0),
        () => {}
      )
    );
  }

  return () => {
    unsubs.forEach((fn) => fn());
  };
}

/**
 * Subscribes to anonymized analytics datasets used in AdminRadar.
 */
export function subscribeAdminRadarData({
  onRequests,
  onAiLogs,
  onComplaintsCount,
  onEngineersCount,
  onRatings,
  onStreamReady,
} = {}) {
  const unsubs = [
    onValue(
      ref(db, "requests"),
      (s) => {
        onRequests?.(snapToObjectList(s));
        onStreamReady?.();
      },
      () => onStreamReady?.()
    ),
    onValue(
      ref(db, "aiLogs"),
      (s) => {
        onAiLogs?.(snapToObjectList(s));
        onStreamReady?.();
      },
      () => onStreamReady?.()
    ),
    onValue(
      ref(db, "complaints"),
      (s) => {
        onComplaintsCount?.(s.exists() ? Object.keys(s.val() || {}).length : 0);
        onStreamReady?.();
      },
      () => onStreamReady?.()
    ),
    onValue(
      ref(db, "engineers"),
      (s) => {
        onEngineersCount?.(s.exists() ? Object.keys(s.val() || {}).length : 0);
        onStreamReady?.();
      },
      () => onStreamReady?.()
    ),
    onValue(
      ref(db, "serviceRatings"),
      (s) => {
        onRatings?.(snapToObjectList(s));
        onStreamReady?.();
      },
      () => {
        onRatings?.([]);
        onStreamReady?.();
      }
    ),
  ];

  return () => {
    unsubs.forEach((fn) => fn());
  };
}
