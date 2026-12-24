const CAIRO_TZ = "Africa/Cairo";

const cairoDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: CAIRO_TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Returns today's date as YYYY-MM-DD in Africa/Cairo timezone.
 */
export function todayCairoIso() {
  return cairoDateFormatter.format(new Date());
}

/**
 * Returns the date one calendar year from today (Africa/Cairo) as YYYY-MM-DD.
 */
export function oneYearFromNowCairoIso() {
  const [year, month, day] = todayCairoIso().split("-").map(Number);
  const next = new Date(Date.UTC(year + 1, month - 1, day));
  return next.toISOString().slice(0, 10);
}

/**
 * Parses a timestamp (number or ISO string) into epoch milliseconds.
 */
export function toMillis(value) {
  if (!value) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Formats a timestamp as YYYY-MM-DD in Africa/Cairo timezone.
 */
export function formatDateShort(value) {
  const ms = toMillis(value);
  if (!ms) return "—";
  return cairoDateFormatter.format(new Date(ms));
}

/**
 * Formats an audit timestamp as HH:mm (if today in Cairo) or YYYY-MM-DD.
 */
export function formatAuditTime(value) {
  const ms = toMillis(value);
  if (!ms) return "—";
  const d = new Date(ms);
  const dateStr = cairoDateFormatter.format(d);
  if (dateStr === todayCairoIso()) {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: CAIRO_TZ,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
  }
  return dateStr;
}
