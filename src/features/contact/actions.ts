"use server";

import { contactSchema, type ContactInput } from "@/lib/validation/contact";
import { fieldErrors, type ActionResult } from "@/features/auth/action-result";
import { logger } from "@/server/logger";
import { checkRateLimit, clientIp, hashIdentifier } from "@/server/ratelimit";
import { storeContactMessage } from "@/server/services/contact";

export async function submitContactAction(input: ContactInput): Promise<ActionResult> {
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) {
    // A filled honeypot looks like success to the bot but stores nothing.
    if (parsed.error.issues.some((i) => i.path[0] === "website")) return { ok: true };
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fields: fieldErrors(parsed.error.issues),
    };
  }
  const ip = await clientIp();
  if (!(await checkRateLimit("contact", ip))) {
    return { ok: false, message: "You've sent several messages recently. Please try again later." };
  }
  try {
    await storeContactMessage({
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
      body: parsed.data.message,
      ipHash: hashIdentifier(ip),
    });
  } catch (error) {
    logger.error(
      { event: "contact.store_failed", err: error },
      "Contact message could not be stored",
    );
    return { ok: false, message: "We couldn't send your message. Please try again." };
  }
  return { ok: true };
}
