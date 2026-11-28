import type { PricingType } from "@/lib/domain/status";

const npr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });

export function formatNpr(amount: number): string {
  return `NPR ${npr.format(amount)}`;
}

/** Human-readable price for a service or a provider card. Never invents a price. */
export function formatPrice(
  type: PricingType | null,
  amount: number | null,
  unit?: string | null,
): string {
  switch (type) {
    case "FIXED":
      return amount != null ? formatNpr(amount) : "Price on request";
    case "STARTING_FROM":
      return amount != null ? `From ${formatNpr(amount)}` : "Price on request";
    case "HOURLY":
      return amount != null ? `${formatNpr(amount)} ${unit ?? "per hour"}` : "Price on request";
    case "REQUIRES_INSPECTION":
      return "Price after inspection";
    case "CUSTOM_QUOTE":
      return "Custom quotation";
    default:
      return "Price on request";
  }
}

export function formatRating(avg: number | null | undefined): string {
  return avg == null ? "—" : Number(avg).toFixed(1);
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`;
}

export const DAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/** "09:00:00" → "9 AM", "13:30:00" → "1:30 PM" */
export function formatTime(time: string): string {
  const [h = "0", m = "00"] = time.split(":");
  const hour = Number(h);
  const suffix = hour >= 12 ? "PM" : "AM";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return m === "00" ? `${h12} ${suffix}` : `${h12}:${m} ${suffix}`;
}

/** "Sita Kumari Sharma" → "SS"; used for avatar fallbacks. */
export function initials(name: string): string {
  // Only words that start with a letter (any script), so "Ram (Kathmandu)" → "R", not "R(".
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((w) => /^\p{L}/u.test(w));
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}
