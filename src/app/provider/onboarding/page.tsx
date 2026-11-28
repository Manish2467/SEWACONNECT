import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/supabase/server";

/** Resumes onboarding at the step the provider reached. */
export default async function OnboardingIndex() {
  const user = await requireRole("PROVIDER");
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase
    .from("provider_profiles")
    .select("onboarding_step")
    .eq("id", user.id)
    .single();
  redirect(`/provider/onboarding/${data?.onboarding_step ?? 1}`);
}
