import { z } from "zod";
import { PRICING_TYPES } from "@/lib/domain/status";
import { fullNameSchema, phoneSchema } from "./auth";

export const LANGUAGE_OPTIONS = [
  "Nepali",
  "English",
  "Hindi",
  "Maithili",
  "Bhojpuri",
  "Tharu",
  "Tamang",
  "Newar (Nepal Bhasa)",
  "Magar",
  "Bajjika",
  "Urdu",
  "Doteli",
  "Gurung",
  "Rai",
  "Limbu",
  "Sherpa",
] as const;

const optionalText = (max: number) => z.string().trim().max(max).optional().or(z.literal(""));

export const personalInfoSchema = z.object({ fullName: fullNameSchema, phone: phoneSchema });
export type PersonalInfoInput = z.input<typeof personalInfoSchema>;

export const professionalInfoSchema = z.object({
  publicName: z.string().trim().min(2, { error: "Enter the name customers will see." }).max(80),
  businessName: optionalText(120),
  headline: z
    .string()
    .trim()
    .min(10, { error: "Write a short headline (at least 10 characters)." })
    .max(120),
  bio: z
    .string()
    .trim()
    .min(40, { error: "Tell customers a little more (at least 40 characters)." })
    .max(2000),
  yearsExperience: z.coerce
    .number({ error: "Enter your years of experience." })
    .int()
    .min(0)
    .max(60),
  languages: z
    .array(z.enum(LANGUAGE_OPTIONS))
    .min(1, { error: "Choose at least one language." })
    .max(10),
});
export type ProfessionalInfoInput = z.input<typeof professionalInfoSchema>;

const PRICED = ["FIXED", "STARTING_FROM", "HOURLY"] as const;

export const serviceSchema = z
  .object({
    id: z.uuid().optional(),
    categorySlug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: "Choose a category." }),
    title: z.string().trim().min(3, { error: "Enter a service title." }).max(120),
    description: optionalText(2000),
    pricingType: z.enum(PRICING_TYPES, { error: "Choose how you price this service." }),
    priceAmount: z
      .union([
        z.literal(""),
        z.coerce.number().positive({ error: "Enter a price above zero." }).max(10_000_000),
      ])
      .optional()
      .transform((v) => (v === "" || v === undefined ? undefined : v)),
    priceUnit: optionalText(40),
    isActive: z.boolean(),
  })
  .superRefine((v, ctx) => {
    const priced = (PRICED as readonly string[]).includes(v.pricingType);
    if (priced && v.priceAmount === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["priceAmount"],
        message: "Enter a price for this pricing type.",
      });
    }
  })
  // Inspection / custom-quote services must not carry a price (DB constraint mirrors this).
  .transform((v) =>
    (PRICED as readonly string[]).includes(v.pricingType)
      ? v
      : { ...v, priceAmount: undefined, priceUnit: "" },
  );
export type ServiceInput = z.input<typeof serviceSchema>;

export const serviceAreasSchema = z.object({
  baseLocalLevelId: z.coerce.number({ error: "Choose your base municipality." }).int().positive(),
  localLevelIds: z
    .array(z.coerce.number().int().positive())
    .min(1, { error: "Choose at least one area you serve." })
    .max(60),
});
export type ServiceAreasInput = z.input<typeof serviceAreasSchema>;

export const experienceSchema = z
  .object({
    title: z.string().trim().min(2, { error: "Enter a role or job title." }).max(120),
    organisation: optionalText(120),
    startYear: z.union([z.literal(""), z.coerce.number().int().min(1950).max(2100)]).optional(),
    endYear: z.union([z.literal(""), z.coerce.number().int().min(1950).max(2100)]).optional(),
    description: optionalText(1000),
  })
  .refine((v) => !v.startYear || !v.endYear || Number(v.endYear) >= Number(v.startYear), {
    error: "End year must be after the start year.",
    path: ["endYear"],
  });
export type ExperienceInput = z.input<typeof experienceSchema>;

export const ID_DOCUMENT_TYPES = [
  "CITIZENSHIP",
  "PASSPORT",
  "DRIVING_LICENCE",
  "NATIONAL_ID",
] as const;
export const ID_DOCUMENT_LABELS: Record<(typeof ID_DOCUMENT_TYPES)[number], string> = {
  CITIZENSHIP: "Citizenship certificate",
  PASSPORT: "Passport",
  DRIVING_LICENCE: "Driving licence",
  NATIONAL_ID: "National identity card",
};

export const verificationDetailsSchema = z.object({
  idDocumentType: z.enum(ID_DOCUMENT_TYPES, { error: "Choose your identity document type." }),
  // Data minimisation (decision D-5): only the last four characters are stored.
  idNumberLast4: z
    .string()
    .trim()
    .regex(/^[0-9A-Za-z]{4}$/, { error: "Enter the last 4 characters of the document number." }),
  addressLocalLevelId: z.coerce.number({ error: "Choose your municipality." }).int().positive(),
  addressWard: z.coerce.number({ error: "Enter your ward number." }).int().min(1).max(40),
  addressTole: optionalText(120),
  qualificationsSummary: optionalText(2000),
  referencesSummary: optionalText(2000),
});
export type VerificationDetailsInput = z.input<typeof verificationDetailsSchema>;

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const availabilitySchema = z
  .array(
    z
      .object({
        day: z.number().int().min(0).max(6),
        start: z.string().regex(TIME, { error: "Use HH:MM." }),
        end: z.string().regex(TIME, { error: "Use HH:MM." }),
      })
      .refine((w) => w.start < w.end, {
        error: "End time must be after start time.",
        path: ["end"],
      }),
  )
  .max(42)
  .superRefine((windows, ctx) => {
    for (let day = 0; day <= 6; day++) {
      const sorted = windows
        .filter((w) => w.day === day)
        .sort((a, b) => a.start.localeCompare(b.start));
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i]!.start < sorted[i - 1]!.end) {
          ctx.addIssue({
            code: "custom",
            message: "Working hours on the same day can't overlap.",
            path: [day],
          });
        }
      }
    }
  });
export type AvailabilityInput = z.input<typeof availabilitySchema>;

export const leaveSchema = z
  .object({
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Choose a start date." }),
    endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "Choose an end date." }),
    reasonType: z.enum(["HOLIDAY", "LEAVE", "OTHER"]),
    note: optionalText(300),
  })
  .refine((v) => v.endDate >= v.startDate, {
    error: "End date must be on or after the start date.",
    path: ["endDate"],
  });
export type LeaveInput = z.input<typeof leaveSchema>;
