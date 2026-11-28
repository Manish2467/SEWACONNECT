/**
 * Nepal Standard Time is UTC+05:45 with no daylight saving, so a fixed offset
 * is exact. All timestamps are stored in UTC; this converts local wall-clock
 * input from booking forms (ARCHITECTURE.md §7).
 */
export const NEPAL_OFFSET = "+05:45";
export const NEPAL_TZ = "Asia/Kathmandu";

/** "2026-12-03", "10:00" → ISO instant in UTC. */
export function nepalLocalToIso(date: string, time: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time))
    throw new Error("Invalid date or time");
  const d = new Date(`${date}T${time}:00${NEPAL_OFFSET}`);
  if (Number.isNaN(d.getTime())) throw new Error("Invalid date or time");
  return d.toISOString();
}

/** Today's date in Nepal as YYYY-MM-DD. */
export function nepalToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: NEPAL_TZ }).format(now);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Day of week (0 = Sunday) of a YYYY-MM-DD calendar date. */
export function dayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

export function formatNepalDateTime(iso: string, options: Intl.DateTimeFormatOptions = {}): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: NEPAL_TZ,
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    ...options,
  }).format(new Date(iso));
}
