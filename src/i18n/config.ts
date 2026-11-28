/**
 * Locale configuration.
 * English ships for the pilot; Nepali ("ne") is added by creating
 * src/messages/ne.json and appending it to `locales` (decision D-9).
 */
export const locales = ["en"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";
