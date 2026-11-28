import { z } from "zod";
import { addDays, nepalToday } from "@/lib/datetime";
import { phoneSchema } from "./auth";

export const START_TIMES = Array.from(
  { length: 13 },
  (_, i) => `${String(i + 7).padStart(2, "0")}:00`,
); // 07:00–19:00
export const DURATIONS = [1, 2, 3, 4, 6, 8] as const;
export const MAX_ADVANCE_DAYS = 90;

/**
 * Booking request form. The database re-validates everything (lead time,
 * availability, service area, provider status); this gives early feedback.
 */
export const bookingRequestSchema = z.object({
  providerServiceId: z.uuid({ error: "Choose a service." }),
  description: z
    .string()
    .trim()
    .min(10, { error: "Describe what you need in at least 10 characters." })
    .max(2000),
  problemDetails: z.string().trim().max(2000).optional().or(z.literal("")),
  localLevelId: z.coerce
    .number({ error: "Choose the service location." })
    .int()
    .positive({ error: "Choose the service location." }),
  ward: z
    .union([z.literal(""), z.coerce.number().int().min(1).max(40)])
    .optional()
    .transform((v) => (v === "" || v === undefined ? undefined : v)),
  addressLine: z.string().trim().min(3, { error: "Enter the street or tole." }).max(200),
  landmark: z.string().trim().max(160).optional().or(z.literal("")),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Choose a date." })
    .refine((d) => d >= nepalToday(), { error: "Choose today or a future date." })
    .refine((d) => d <= addDays(nepalToday(), MAX_ADVANCE_DAYS), {
      error: `Choose a date within ${MAX_ADVANCE_DAYS} days.`,
    }),
  startTime: z.enum(START_TIMES as [string, ...string[]], { error: "Choose a start time." }),
  durationHours: z.coerce
    .number()
    .refine((n) => (DURATIONS as readonly number[]).includes(n), { error: "Choose a duration." }),
  contactPhone: phoneSchema,
  specialInstructions: z.string().trim().max(1000).optional().or(z.literal("")),
});

export type BookingRequestInput = z.input<typeof bookingRequestSchema>;
