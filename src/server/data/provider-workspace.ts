import "server-only";
import type { CredentialType, PricingType, VerificationStatus } from "@/lib/domain/status";
import type { ProviderFacts } from "@/lib/domain/provider-completion";
import { createSupabaseServerClient } from "@/server/supabase/server";

/*
 * The signed-in provider's own data, read with their session (RLS restricts
 * every query to rows they own). Not cached: it is per-user and must reflect
 * edits immediately.
 */

export type WorkspaceService = {
  id: string;
  categoryId: string;
  categorySlug: string;
  categoryName: string;
  title: string;
  description: string | null;
  pricingType: PricingType;
  priceAmount: number | null;
  priceUnit: string | null;
  isActive: boolean;
  moderationStatus: string;
  moderationReason: string | null;
};

export type WorkspaceDocument = {
  id: string;
  credentialType: CredentialType;
  mimeType: string;
  sizeBytes: number;
  originalFilename: string | null;
  uploadedAt: string;
};

export type WorkspaceApplication = {
  id: string;
  status: VerificationStatus;
  idDocumentType: string | null;
  idNumberLast4: string | null;
  addressLocalLevelId: number | null;
  addressWard: number | null;
  addressTole: string | null;
  qualificationsSummary: string | null;
  referencesSummary: string | null;
  providerResponse: string | null;
  infoRequestMessage: string | null;
  decisionReason: string | null;
  submittedAt: string | null;
  decidedAt: string | null;
  documents: WorkspaceDocument[];
  history: { status: VerificationStatus; reason: string | null; at: string }[];
};

export type ProviderWorkspace = {
  id: string;
  fullName: string;
  phone: string | null;
  email: string;
  slug: string;
  status: string;
  publicName: string;
  businessName: string | null;
  headline: string | null;
  bio: string | null;
  photoPath: string | null;
  yearsExperience: number | null;
  languages: string[];
  baseLocalLevelId: number | null;
  onboardingStep: number;
  acceptingBookings: boolean;
  services: WorkspaceService[];
  serviceAreaIds: number[];
  serviceAreas: { id: number; name: string; districtId: number; district: string }[];
  availability: { day: number; start: string; end: string }[];
  leave: { id: string; start: string; end: string; reasonType: string; note: string | null }[];
  experience: {
    id: string;
    title: string;
    organisation: string | null;
    startYear: number | null;
    endYear: number | null;
    description: string | null;
  }[];
  portfolio: { id: string; path: string; caption: string | null; serviceId: string | null }[];
  credentials: { type: CredentialType; label: string; verifiedAt: string }[];
  application: WorkspaceApplication | null;
  facts: ProviderFacts;
};

const hhmm = (t: string) => t.slice(0, 5);

export async function getProviderWorkspace(userId: string): Promise<ProviderWorkspace> {
  const supabase = await createSupabaseServerClient();
  const [
    profile,
    provider,
    services,
    areas,
    availability,
    leave,
    experience,
    media,
    credentials,
    application,
  ] = await Promise.all([
    supabase.from("profiles").select("full_name, phone, email").eq("id", userId).single(),
    supabase
      .from("provider_profiles")
      .select(
        "slug, status, public_name, business_name, headline, bio, photo_path, years_experience, languages, base_local_level_id, onboarding_step, accepting_bookings",
      )
      .eq("id", userId)
      .single(),
    supabase
      .from("provider_services")
      .select(
        "id, category_id, title, description, pricing_type, price_amount, price_unit, is_active, moderation_status, moderation_reason, category:service_categories(slug, name_en)",
      )
      .eq("provider_id", userId)
      .is("deleted_at", null)
      .order("created_at"),
    supabase
      .from("provider_service_areas")
      .select("local_level:local_levels(id, name_en, district:districts(id, name_en))")
      .eq("provider_id", userId),
    supabase
      .from("provider_availability")
      .select("day_of_week, start_time, end_time")
      .eq("provider_id", userId)
      .order("day_of_week")
      .order("start_time"),
    supabase
      .from("provider_unavailable_periods")
      .select("id, period, reason_type, note")
      .eq("provider_id", userId)
      .order("created_at", { ascending: false }),
    supabase
      .from("provider_experience")
      .select("id, title, organisation, start_year, end_year, description")
      .eq("provider_id", userId)
      .order("start_year", { ascending: false, nullsFirst: false }),
    supabase
      .from("service_media")
      .select("id, storage_path, caption, provider_service_id")
      .eq("provider_id", userId)
      .order("sort_order")
      .order("created_at"),
    supabase
      .from("provider_credentials")
      .select("credential_type, label, verified_at")
      .eq("provider_id", userId)
      .is("revoked_at", null),
    supabase
      .from("verification_applications")
      .select(
        "id, status, id_document_type, id_number_last4, address_local_level_id, address_ward, address_tole, qualifications_summary, references_summary, provider_response, info_request_message, decision_reason, submitted_at, decided_at",
      )
      .eq("provider_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (profile.error || provider.error) throw new Error("Provider workspace could not be loaded");

  let app: WorkspaceApplication | null = null;
  if (application.data) {
    const a = application.data;
    const [docs, history] = await Promise.all([
      supabase
        .from("verification_documents")
        .select("id, credential_type, mime_type, size_bytes, original_filename, uploaded_at")
        .eq("application_id", a.id)
        .is("purged_at", null)
        .order("uploaded_at"),
      supabase
        .from("verification_status_history")
        .select("new_status, reason, created_at")
        .eq("application_id", a.id)
        .order("id"),
    ]);
    app = {
      id: a.id,
      status: a.status,
      idDocumentType: a.id_document_type,
      idNumberLast4: a.id_number_last4,
      addressLocalLevelId: a.address_local_level_id,
      addressWard: a.address_ward,
      addressTole: a.address_tole,
      qualificationsSummary: a.qualifications_summary,
      referencesSummary: a.references_summary,
      providerResponse: a.provider_response,
      infoRequestMessage: a.info_request_message,
      decisionReason: a.decision_reason,
      submittedAt: a.submitted_at,
      decidedAt: a.decided_at,
      documents: (docs.data ?? []).map((d) => ({
        id: d.id,
        credentialType: d.credential_type,
        mimeType: d.mime_type,
        sizeBytes: d.size_bytes,
        originalFilename: d.original_filename,
        uploadedAt: d.uploaded_at,
      })),
      history: (history.data ?? []).map((h) => ({
        status: h.new_status,
        reason: h.reason,
        at: h.created_at,
      })),
    };
  }

  const p = provider.data;
  const svc: WorkspaceService[] = (services.data ?? []).map((s) => {
    const c = s.category as unknown as { slug: string; name_en: string };
    return {
      id: s.id,
      categoryId: s.category_id,
      categorySlug: c.slug,
      categoryName: c.name_en,
      title: s.title,
      description: s.description,
      pricingType: s.pricing_type,
      priceAmount: s.price_amount == null ? null : Number(s.price_amount),
      priceUnit: s.price_unit,
      isActive: s.is_active,
      moderationStatus: s.moderation_status,
      moderationReason: s.moderation_reason,
    };
  });
  const serviceAreas = (areas.data ?? [])
    .map(
      (a) =>
        a.local_level as unknown as {
          id: number;
          name_en: string;
          district: { id: number; name_en: string };
        },
    )
    .map((l) => ({
      id: l.id,
      name: l.name_en,
      districtId: l.district.id,
      district: l.district.name_en,
    }))
    .sort((a, b) => a.district.localeCompare(b.district) || a.name.localeCompare(b.name));
  const avail = (availability.data ?? []).map((w) => ({
    day: w.day_of_week,
    start: hhmm(w.start_time),
    end: hhmm(w.end_time),
  }));

  const facts: ProviderFacts = {
    hasPhone: Boolean(profile.data.phone),
    hasPhoto: Boolean(p.photo_path),
    hasProfessionalInfo: Boolean(
      p.headline && p.bio && p.languages.length > 0 && p.years_experience != null,
    ),
    activeServiceCount: svc.filter((s) => s.isActive).length,
    serviceAreaCount: serviceAreas.length,
    availabilityWindowCount: avail.length,
    hasVerificationDetails: Boolean(
      app?.idDocumentType && app.idNumberLast4 && app.addressLocalLevelId && app.addressWard,
    ),
    identityDocumentCount:
      app?.documents.filter((d) => d.credentialType === "IDENTITY").length ?? 0,
    verificationStatus: app?.status ?? null,
  };

  return {
    id: userId,
    fullName: profile.data.full_name,
    phone: profile.data.phone,
    email: profile.data.email,
    slug: String(p.slug),
    status: p.status,
    publicName: p.public_name,
    businessName: p.business_name,
    headline: p.headline,
    bio: p.bio,
    photoPath: p.photo_path,
    yearsExperience: p.years_experience,
    languages: p.languages,
    baseLocalLevelId: p.base_local_level_id,
    onboardingStep: p.onboarding_step,
    acceptingBookings: p.accepting_bookings,
    services: svc,
    serviceAreaIds: serviceAreas.map((a) => a.id),
    serviceAreas,
    availability: avail,
    leave: (leave.data ?? []).map((l) => {
      const [start = "", end = ""] = String(l.period)
        .replace(/[[\]()"]/g, "")
        .split(",");
      return { id: l.id, start, end, reasonType: l.reason_type, note: l.note };
    }),
    experience: (experience.data ?? []).map((e) => ({
      id: e.id,
      title: e.title,
      organisation: e.organisation,
      startYear: e.start_year,
      endYear: e.end_year,
      description: e.description,
    })),
    portfolio: (media.data ?? []).map((m) => ({
      id: m.id,
      path: m.storage_path,
      caption: m.caption,
      serviceId: m.provider_service_id,
    })),
    credentials: (credentials.data ?? []).map((c) => ({
      type: c.credential_type,
      label: c.label,
      verifiedAt: c.verified_at,
    })),
    application: app,
    facts,
  };
}
