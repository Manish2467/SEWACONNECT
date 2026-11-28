import { z } from "zod";

/** Normalises Nepali mobile/landline input to E.164 (+977…). */
export function normaliseNepalPhone(input: string): string {
  const digits = input.replace(/[^\d+]/g, "");
  if (digits.startsWith("+977")) return digits;
  if (digits.startsWith("977")) return `+${digits}`;
  if (digits.startsWith("0")) return `+977${digits.slice(1)}`;
  return `+977${digits}`;
}

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email({ error: "Enter a valid email address." }));

export const passwordSchema = z
  .string()
  .min(10, { error: "Use at least 10 characters." })
  .max(72, { error: "Use at most 72 characters." })
  .refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), {
    error: "Include at least one letter and one number.",
  });

export const phoneSchema = z
  .string()
  .trim()
  .min(1, { error: "Enter your phone number." })
  .transform(normaliseNepalPhone)
  .refine((v) => /^\+977\d{9,10}$/.test(v), {
    error: "Enter a valid Nepali phone number, e.g. 98XXXXXXXX.",
  });

export const fullNameSchema = z
  .string()
  .trim()
  .min(2, { error: "Enter your full name." })
  .max(120, { error: "Name is too long." });

const termsSchema = z.literal(true, { error: "You must accept the terms to continue." });
const localLevelSchema = z.coerce
  .number({ error: "Select your municipality." })
  .int()
  .positive({ error: "Select your municipality." });

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { error: "Enter your password." }).max(72),
  next: z.string().max(512).optional(),
});
export type SignInInput = z.input<typeof signInSchema>;

const passwordPair = {
  password: passwordSchema,
  confirmPassword: z.string(),
};
const passwordsMatch = (v: { password: string; confirmPassword: string }) =>
  v.password === v.confirmPassword;
const mismatch = {
  error: "Passwords do not match.",
  path: ["confirmPassword"],
  // Report a mismatch even when other fields are invalid, so all errors show at once.
  when: (payload: { value: unknown }) => {
    const v = payload.value as { password?: unknown; confirmPassword?: unknown } | undefined;
    return typeof v?.password === "string" && typeof v?.confirmPassword === "string";
  },
};

export const customerSignUpSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    phone: phoneSchema,
    localLevelId: localLevelSchema,
    ...passwordPair,
    acceptTerms: termsSchema,
  })
  .refine(passwordsMatch, mismatch);
export type CustomerSignUpInput = z.input<typeof customerSignUpSchema>;

export const providerSignUpSchema = z
  .object({
    fullName: fullNameSchema,
    businessName: z.string().trim().max(120).optional().or(z.literal("")),
    email: emailSchema,
    phone: phoneSchema,
    primaryCategorySlug: z
      .string({ error: "Select your main service." })
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, { error: "Select your main service." })
      .max(60),
    localLevelId: localLevelSchema,
    yearsExperience: z.coerce
      .number({ error: "Enter your years of experience." })
      .int()
      .min(0)
      .max(60),
    ...passwordPair,
    acceptTerms: termsSchema,
  })
  .refine(passwordsMatch, mismatch);
export type ProviderSignUpInput = z.input<typeof providerSignUpSchema>;

export const forgotPasswordSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.input<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.object(passwordPair).refine(passwordsMatch, mismatch);
export type ResetPasswordInput = z.input<typeof resetPasswordSchema>;

export const totpCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, { error: "Enter the 6-digit code from your authenticator app." }),
  factorId: z.uuid(),
});
