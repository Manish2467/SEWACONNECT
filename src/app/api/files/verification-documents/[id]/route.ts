import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/server/auth/session";
import { signedUrlFor } from "@/server/storage/pipeline";
import { createSupabaseServerClient } from "@/server/supabase/server";

const notFound = () =>
  NextResponse.json({ error: { code: "NOT_FOUND", message: "Not found." } }, { status: 404 });

/**
 * Opens a private verification document via a 60-second signed URL.
 * - The owning provider may open their own documents.
 * - Staff go through record_document_access(), which checks verification.review
 *   + documents.view (with MFA) and writes an audit entry.
 * Everyone else gets 404, so document ids reveal nothing (S14).
 */
export async function GET(
  request: NextRequest,
  { params }: RouteContext<"/api/files/verification-documents/[id]">,
) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return notFound();
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE") return notFound();

  const supabase = await createSupabaseServerClient();
  let path: string | null = null;

  const { data: own } = await supabase
    .from("verification_documents")
    .select("storage_path, provider_id, purged_at")
    .eq("id", id)
    .maybeSingle();
  if (own && own.provider_id === user.id && !own.purged_at) {
    path = own.storage_path;
  } else {
    const requestId = request.headers.get("x-request-id") ?? undefined;
    const { data, error } = await supabase.rpc("record_document_access", {
      p_document_id: id,
      p_request_id: requestId,
    });
    if (!error && data) path = data;
  }
  if (!path) return notFound();

  const url = await signedUrlFor("verification-documents", path, 60);
  const response = NextResponse.redirect(url, 302);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
