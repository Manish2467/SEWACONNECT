import "server-only";
import { createSupabaseAdminClient } from "@/server/supabase/admin";

/**
 * Stores a validated, rate-limited contact message. Uses the service role
 * because anonymous visitors have no insert privilege on contact_messages;
 * callers MUST validate and rate-limit first (features/contact/actions.ts).
 */
export async function storeContactMessage(input: {
  name: string;
  email: string;
  subject: string;
  body: string;
  ipHash: string;
}): Promise<void> {
  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("contact_messages").insert({
    name: input.name,
    email: input.email,
    subject: input.subject,
    body: input.body,
    ip_hash: input.ipHash,
  });
  if (error) throw new Error(`Failed to store contact message: ${error.code}`);
}
