"use server";

import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { fieldErrors, type ActionResult } from "@/features/auth/action-result";
import { isApplicationEditable } from "@/lib/domain/provider-completion";
import type { CredentialType } from "@/lib/domain/status";
import { NEPAL_OFFSET, addDays } from "@/lib/datetime";
import {
  availabilitySchema,
  experienceSchema,
  leaveSchema,
  personalInfoSchema,
  professionalInfoSchema,
  serviceAreasSchema,
  serviceSchema,
  verificationDetailsSchema,
  type AvailabilityInput,
  type ExperienceInput,
  type LeaveInput,
  type PersonalInfoInput,
  type ProfessionalInfoInput,
  type ServiceAreasInput,
  type ServiceInput,
  type VerificationDetailsInput,
} from "@/lib/validation/provider";
import { getSessionUser } from "@/server/auth/session";
import { AppError, fromDatabaseError } from "@/server/errors";
import { logger } from "@/server/logger";
import { deleteStoredObject, finalizeUpload, prepareUpload } from "@/server/storage/pipeline";
import type { UploadKind } from "@/server/storage/kinds";
import { createSupabaseServerClient } from "@/server/supabase/server";

/*
 * Provider self-service actions. Every action:
 *  - re-checks the session: signed in, ACTIVE account, PROVIDER role;
 *  - validates input with the same Zod schema as the form;
 *  - writes with the user's own session (RLS + column grants) or a tested RPC;
 *  - refreshes public caches for the provider's pages.
 */

const INVALID = "Check the highlighted fields.";
type Provider = { id: string };

async function requireProvider(): Promise<Provider> {
  const user = await getSessionUser();
  if (!user) throw new AppError("UNAUTHENTICATED", "Please sign in to continue.");
  if (user.status !== "ACTIVE")
    throw new AppError("ACCOUNT_SUSPENDED", "Your account is not active.");
  if (!user.roles.includes("PROVIDER"))
    throw new AppError("FORBIDDEN", "You don't have permission to do that.");
  return { id: user.id };
}

/** Runs an action body, converting AppErrors and database errors to a safe ActionResult. */
type Failure = { ok: false; message: string; fields?: Record<string, string[]> };

async function run<R>(body: (p: Provider) => Promise<R>): Promise<R | Failure> {
  try {
    return await body(await requireProvider());
  } catch (error) {
    if (error instanceof AppError) return { ok: false, message: error.message };
    logger.error({ event: "provider.action_failed", err: error }, "Provider action failed");
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

function dbFail(error: { message?: string; code?: string }): Failure {
  const e = fromDatabaseError(error);
  if (e.code === "INTERNAL")
    logger.error({ event: "provider.db_error", code: error.code }, "Provider write failed");
  return { ok: false, message: e.message };
}

async function refreshPublic(providerId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("provider_profiles")
    .select("slug")
    .eq("id", providerId)
    .single();
  updateTag("providers");
  if (data?.slug) updateTag(`provider:${data.slug}`);
}

async function requestId() {
  return (await headers()).get("x-request-id") ?? undefined;
}

// ---------------------------------------------------------------------------
// Profile
// ---------------------------------------------------------------------------

export async function savePersonalInfoAction(input: PersonalInfoInput): Promise<ActionResult> {
  return run(async (p) => {
    const parsed = personalInfoSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: INVALID, fields: fieldErrors(parsed.error.issues) };
    const supabase = await createSupabaseServerClient();
    // A legal-name change on an identity-verified account triggers re-review in the database.
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: parsed.data.fullName, phone: parsed.data.phone })
      .eq("id", p.id);
    if (error) return dbFail(error);
    await refreshPublic(p.id);
    return { ok: true };
  });
}

export async function saveProfessionalInfoAction(
  input: ProfessionalInfoInput,
): Promise<ActionResult> {
  return run(async (p) => {
    const parsed = professionalInfoSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: INVALID, fields: fieldErrors(parsed.error.issues) };
    const v = parsed.data;
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("provider_profiles")
      .update({
        public_name: v.publicName,
        business_name: v.businessName || null,
        headline: v.headline,
        bio: v.bio,
        years_experience: v.yearsExperience,
        languages: v.languages,
      })
      .eq("id", p.id);
    if (error) return dbFail(error);
    await refreshPublic(p.id);
    return { ok: true };
  });
}

export async function setAcceptingBookingsAction(accepting: boolean): Promise<ActionResult> {
  return run(async (p) => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("provider_profiles")
      .update({ accepting_bookings: Boolean(accepting) })
      .eq("id", p.id);
    if (error) return dbFail(error);
    await refreshPublic(p.id);
    return { ok: true };
  });
}

export async function setOnboardingStepAction(step: number): Promise<ActionResult> {
  return run(async (p) => {
    if (!Number.isInteger(step) || step < 1 || step > 7)
      return { ok: false, message: "Invalid step." };
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("provider_profiles")
      .update({ onboarding_step: step })
      .eq("id", p.id);
    if (error) return dbFail(error);
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Services
// ---------------------------------------------------------------------------

export async function saveServiceAction(
  input: ServiceInput,
): Promise<ActionResult<{ id: string }>> {
  return run(async (p) => {
    const parsed = serviceSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: INVALID, fields: fieldErrors(parsed.error.issues) };
    const v = parsed.data;
    const supabase = await createSupabaseServerClient();
    const { data: category } = await supabase
      .from("service_categories")
      .select("id")
      .eq("slug", v.categorySlug)
      .eq("is_active", true)
      .is("deleted_at", null)
      .maybeSingle();
    if (!category)
      return {
        ok: false,
        message: INVALID,
        fields: { categorySlug: ["Choose a category from the list."] },
      };

    const row = {
      category_id: category.id,
      title: v.title,
      description: v.description || null,
      pricing_type: v.pricingType,
      price_amount: v.priceAmount ?? null,
      price_unit: v.pricingType === "HOURLY" ? v.priceUnit || "per hour" : null,
      is_active: v.isActive,
    };
    const result = v.id
      ? await supabase
          .from("provider_services")
          .update(row)
          .eq("id", v.id)
          .eq("provider_id", p.id)
          .is("deleted_at", null)
          .select("id")
          .maybeSingle()
      : await supabase
          .from("provider_services")
          .insert({ ...row, provider_id: p.id })
          .select("id")
          .single();
    if (result.error) return dbFail(result.error);
    if (!result.data) return { ok: false, message: "That service wasn't found." };

    // Keep the primary category in sync with the first service if none is set yet.
    await supabase
      .from("provider_profiles")
      .update({ primary_category_id: category.id })
      .eq("id", p.id)
      .is("primary_category_id", null);
    await refreshPublic(p.id);
    return { ok: true, data: { id: result.data.id } };
  });
}

/** Soft delete: historical bookings keep referencing the service. */
export async function deleteServiceAction(serviceId: string): Promise<ActionResult> {
  return run(async (p) => {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("provider_services")
      .update({ deleted_at: new Date().toISOString(), is_active: false })
      .eq("id", serviceId)
      .eq("provider_id", p.id)
      .is("deleted_at", null)
      .select("id")
      .maybeSingle();
    if (error) return dbFail(error);
    if (!data) return { ok: false, message: "That service wasn't found." };
    await refreshPublic(p.id);
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Locations, experience, availability, leave
// ---------------------------------------------------------------------------

export async function saveServiceAreasAction(input: ServiceAreasInput): Promise<ActionResult> {
  return run(async (p) => {
    const parsed = serviceAreasSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: INVALID, fields: fieldErrors(parsed.error.issues) };
    const v = parsed.data;
    const ids = Array.from(new Set([...v.localLevelIds, v.baseLocalLevelId]));
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("set_provider_service_areas", { p_local_level_ids: ids });
    if (error) return dbFail(error);
    const base = await supabase
      .from("provider_profiles")
      .update({ base_local_level_id: v.baseLocalLevelId })
      .eq("id", p.id);
    if (base.error) return dbFail(base.error);
    await refreshPublic(p.id);
    return { ok: true };
  });
}

export async function addExperienceAction(input: ExperienceInput): Promise<ActionResult> {
  return run(async (p) => {
    const parsed = experienceSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: INVALID, fields: fieldErrors(parsed.error.issues) };
    const v = parsed.data;
    const supabase = await createSupabaseServerClient();
    const { count } = await supabase
      .from("provider_experience")
      .select("id", { count: "exact", head: true })
      .eq("provider_id", p.id);
    if ((count ?? 0) >= 20)
      return { ok: false, message: "You can list up to 20 experience entries." };
    const { error } = await supabase.from("provider_experience").insert({
      provider_id: p.id,
      title: v.title,
      organisation: v.organisation || null,
      start_year: v.startYear === "" || v.startYear === undefined ? null : Number(v.startYear),
      end_year: v.endYear === "" || v.endYear === undefined ? null : Number(v.endYear),
      description: v.description || null,
    });
    if (error) return dbFail(error);
    await refreshPublic(p.id);
    return { ok: true };
  });
}

export async function removeExperienceAction(id: string): Promise<ActionResult> {
  return run(async (p) => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("provider_experience")
      .delete()
      .eq("id", id)
      .eq("provider_id", p.id);
    if (error) return dbFail(error);
    await refreshPublic(p.id);
    return { ok: true };
  });
}

export async function saveAvailabilityAction(input: AvailabilityInput): Promise<ActionResult> {
  return run(async (p) => {
    const parsed = availabilitySchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? INVALID };
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("set_provider_availability", { p_windows: parsed.data });
    if (error) {
      if (error.message.startsWith("SC:OVERLAPPING_HOURS"))
        return { ok: false, message: "Working hours on the same day can't overlap." };
      return dbFail(error);
    }
    await refreshPublic(p.id);
    return { ok: true };
  });
}

export type LeaveConflict = { reference: string; start: string };

/** Adds leave (whole Nepal days). Returns accepted bookings that overlap so the provider can act on them. */
export async function addLeaveAction(
  input: LeaveInput,
): Promise<ActionResult<{ conflicts: LeaveConflict[] }>> {
  return run(async (p) => {
    const parsed = leaveSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: INVALID, fields: fieldErrors(parsed.error.issues) };
    const v = parsed.data;
    const start = `${v.startDate}T00:00:00${NEPAL_OFFSET}`;
    const end = `${addDays(v.endDate, 1)}T00:00:00${NEPAL_OFFSET}`;
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.from("provider_unavailable_periods").insert({
      provider_id: p.id,
      period: `[${new Date(start).toISOString()},${new Date(end).toISOString()})`,
      reason_type: v.reasonType,
      note: v.note || null,
    });
    if (error) return dbFail(error);
    const { data: overlaps } = await supabase.rpc("my_bookings_overlapping", {
      p_start: start,
      p_end: end,
    });
    return {
      ok: true,
      data: {
        conflicts: (overlaps ?? []).map((b) => ({
          reference: b.reference,
          start:
            String(b.requested_slot)
              .replace(/[[\]()"]/g, "")
              .split(",")[0] ?? "",
        })),
      },
    };
  });
}

export async function removeLeaveAction(id: string): Promise<ActionResult> {
  return run(async (p) => {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("provider_unavailable_periods")
      .delete()
      .eq("id", id)
      .eq("provider_id", p.id);
    if (error) return dbFail(error);
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Verification application
// ---------------------------------------------------------------------------

async function currentApplication(providerId: string) {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("verification_applications")
    .select("id, status")
    .eq("provider_id", providerId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data;
}

/** Returns the open application id, creating a DRAFT if the last one is closed. */
async function ensureEditableApplication(providerId: string): Promise<string> {
  const latest = await currentApplication(providerId);
  if (latest && isApplicationEditable(latest.status)) return latest.id;
  if (latest && (latest.status === "SUBMITTED" || latest.status === "UNDER_REVIEW")) {
    throw new AppError(
      "INVALID_TRANSITION",
      "Your application is being reviewed and can't be changed right now.",
    );
  }
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc("start_verification_application");
  if (error || !data) throw fromDatabaseError(error ?? { message: "" });
  return data;
}

export async function saveVerificationDetailsAction(
  input: VerificationDetailsInput,
): Promise<ActionResult> {
  return run(async (p) => {
    const parsed = verificationDetailsSchema.safeParse(input);
    if (!parsed.success)
      return { ok: false, message: INVALID, fields: fieldErrors(parsed.error.issues) };
    const v = parsed.data;
    const appId = await ensureEditableApplication(p.id);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("verification_applications")
      .update({
        id_document_type: v.idDocumentType,
        id_number_last4: v.idNumberLast4.toUpperCase(),
        address_local_level_id: v.addressLocalLevelId,
        address_ward: v.addressWard,
        address_tole: v.addressTole || null,
        qualifications_summary: v.qualificationsSummary || null,
        references_summary: v.referencesSummary || null,
      })
      .eq("id", appId);
    if (error) return dbFail(error);
    return { ok: true };
  });
}

export async function saveQualificationsAction(input: {
  qualificationsSummary?: string;
  referencesSummary?: string;
}): Promise<ActionResult> {
  return run(async (p) => {
    const q = (input.qualificationsSummary ?? "").trim();
    const r = (input.referencesSummary ?? "").trim();
    if (q.length > 2000 || r.length > 2000)
      return { ok: false, message: "Keep each section under 2,000 characters." };
    const appId = await ensureEditableApplication(p.id);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("verification_applications")
      .update({ qualifications_summary: q || null, references_summary: r || null })
      .eq("id", appId);
    if (error) return dbFail(error);
    return { ok: true };
  });
}

export async function submitVerificationAction(response?: string): Promise<ActionResult> {
  return run(async (p) => {
    const latest = await currentApplication(p.id);
    if (!latest || !isApplicationEditable(latest.status)) {
      return { ok: false, message: "There is no application ready to submit." };
    }
    const supabase = await createSupabaseServerClient();
    if (latest.status === "ADDITIONAL_INFORMATION_REQUIRED") {
      const text = (response ?? "").trim();
      if (text.length < 5)
        return {
          ok: false,
          message: "Reply to the reviewer's request before resubmitting.",
          fields: { response: ["Write a short reply."] },
        };
      const { error } = await supabase
        .from("verification_applications")
        .update({ provider_response: text.slice(0, 2000) })
        .eq("id", latest.id);
      if (error) return dbFail(error);
    }
    const { error } = await supabase.rpc("submit_verification_application", {
      p_application_id: latest.id,
      p_request_id: await requestId(),
    });
    if (error) return dbFail(error);
    await refreshPublic(p.id);
    return { ok: true };
  });
}

// ---------------------------------------------------------------------------
// Uploads (two-step: prepare → direct upload to quarantine → finalize)
// ---------------------------------------------------------------------------

export type UploadTarget = "providerPhoto" | "portfolio" | "verificationDocument";

export async function prepareUploadAction(input: {
  target: UploadTarget;
  mimeType: string;
  sizeBytes: number;
}): Promise<ActionResult<{ path: string; token: string }>> {
  return run(async (p) => {
    const kinds: Record<UploadTarget, UploadKind> = {
      providerPhoto: "providerPhoto",
      portfolio: "portfolio",
      verificationDocument: "verificationDocument",
    };
    const kind = kinds[input.target];
    if (!kind) return { ok: false, message: "Unsupported upload." };
    if (input.target === "verificationDocument") await ensureEditableApplication(p.id);
    if (input.target === "portfolio") {
      const supabase = await createSupabaseServerClient();
      const { count } = await supabase
        .from("service_media")
        .select("id", { count: "exact", head: true })
        .eq("provider_id", p.id);
      if ((count ?? 0) >= 12)
        return { ok: false, message: "You can add up to 12 portfolio photos." };
    }
    const prepared = await prepareUpload(p.id, kind, {
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
    });
    return { ok: true, data: prepared };
  });
}

export async function finalizeProviderPhotoAction(
  incomingPath: string,
): Promise<ActionResult<{ path: string }>> {
  return run(async (p) => {
    const supabase = await createSupabaseServerClient();
    const { data: before } = await supabase
      .from("provider_profiles")
      .select("photo_path")
      .eq("id", p.id)
      .single();
    const file = await finalizeUpload(p.id, "providerPhoto", incomingPath, `providers/${p.id}`);
    const { error } = await supabase
      .from("provider_profiles")
      .update({ photo_path: file.path })
      .eq("id", p.id);
    if (error) {
      await deleteStoredObject("public-media", file.path);
      return dbFail(error);
    }
    if (before?.photo_path) await deleteStoredObject("public-media", before.photo_path);
    await refreshPublic(p.id);
    return { ok: true, data: { path: file.path } };
  });
}

export async function finalizePortfolioAction(input: {
  incomingPath: string;
  caption?: string;
}): Promise<ActionResult> {
  return run(async (p) => {
    const caption = (input.caption ?? "").trim().slice(0, 200);
    const file = await finalizeUpload(p.id, "portfolio", input.incomingPath, `portfolio/${p.id}`);
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase
      .from("service_media")
      .insert({ provider_id: p.id, storage_path: file.path, caption: caption || null });
    if (error) {
      await deleteStoredObject("public-media", file.path);
      return dbFail(error);
    }
    await refreshPublic(p.id);
    return { ok: true };
  });
}

export async function removePortfolioAction(mediaId: string): Promise<ActionResult> {
  return run(async (p) => {
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase
      .from("service_media")
      .delete()
      .eq("id", mediaId)
      .eq("provider_id", p.id)
      .select("storage_path")
      .maybeSingle();
    if (error) return dbFail(error);
    if (data) await deleteStoredObject("public-media", data.storage_path);
    await refreshPublic(p.id);
    return { ok: true };
  });
}

const CREDENTIAL_TYPES: CredentialType[] = [
  "IDENTITY",
  "QUALIFICATION",
  "ADDRESS",
  "REFERENCE",
  "OTHER",
];

export async function finalizeVerificationDocumentAction(input: {
  incomingPath: string;
  credentialType: CredentialType;
  originalFilename: string;
}): Promise<ActionResult> {
  return run(async (p) => {
    if (!CREDENTIAL_TYPES.includes(input.credentialType))
      return { ok: false, message: "Choose a document type." };
    const appId = await ensureEditableApplication(p.id);
    const file = await finalizeUpload(
      p.id,
      "verificationDocument",
      input.incomingPath,
      `${p.id}/${appId}`,
    );
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.rpc("register_verification_document", {
      p_application_id: appId,
      p_credential_type: input.credentialType,
      p_storage_path: file.path,
      p_mime_type: file.mimeType,
      p_size_bytes: file.sizeBytes,
      p_sha256: file.sha256,
      p_original_filename: input.originalFilename.slice(0, 200),
    });
    if (error) {
      await deleteStoredObject("verification-documents", file.path);
      return dbFail(error);
    }
    return { ok: true };
  });
}

export async function removeVerificationDocumentAction(documentId: string): Promise<ActionResult> {
  return run(async () => {
    const supabase = await createSupabaseServerClient();
    const { data: path, error } = await supabase.rpc("remove_verification_document", {
      p_document_id: documentId,
    });
    if (error) return dbFail(error);
    if (path) await deleteStoredObject("verification-documents", path);
    return { ok: true };
  });
}
