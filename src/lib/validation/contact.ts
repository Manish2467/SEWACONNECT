import { z } from "zod";
import { emailSchema } from "./auth";

export const contactSchema = z.object({
  name: z.string().trim().min(2, { error: "Enter your name." }).max(120),
  email: emailSchema,
  subject: z.string().trim().min(2, { error: "Enter a subject." }).max(160),
  message: z.string().trim().min(10, { error: "Write at least 10 characters." }).max(4000),
  /** Honeypot: hidden from people, often filled in by bots. Must stay empty. */
  website: z.string().max(0).optional().or(z.literal("")),
});
export type ContactInput = z.input<typeof contactSchema>;

/**
 * Client-side schema: identical except the honeypot is not validated, so bot
 * submissions reach the server, which silently discards them.
 */
export const contactFormSchema = contactSchema.extend({ website: z.string().optional() });
