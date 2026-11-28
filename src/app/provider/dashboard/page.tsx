import type { Metadata } from "next";
import { CalendarCheck, CheckCircle2, Clock, Star } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Checklist } from "@/features/provider/components/verification";
import { completionPercent, providerChecklist } from "@/lib/domain/provider-completion";
import { getProviderWorkspace } from "@/server/data/provider-workspace";
import { StatCard } from "@/components/shared/stat-card";
import { StatusBadge } from "@/components/shared/status-badge";
import { verificationTone } from "@/lib/domain/status-tone";
import { requireRole } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const metadata: Metadata = { title: "Dashboard" };

const PROVIDER_STATUS_COPY: Record<string, { title: string; body: string }> = {
  ONBOARDING: {
    title: "Complete your profile and verification",
    body: "Your profile is not visible to customers yet. Complete onboarding and submit your documents for manual review.",
  },
  PENDING_VERIFICATION: {
    title: "Your application is being reviewed",
    body: "Our team is reviewing your documents. We'll notify you when there's an update. You can't receive bookings until you're approved.",
  },
  ACTIVE: {
    title: "Your profile is live",
    body: "Customers can find you and send booking requests.",
  },
  SUSPENDED: {
    title: "Your profile is suspended",
    body: "You can't receive new bookings. Contact support for details.",
  },
  DEACTIVATED: { title: "Your profile is deactivated", body: "Customers can't see your profile." },
};

export default async function ProviderDashboardPage() {
  const user = await requireRole("PROVIDER");
  const supabase = await createSupabaseServerClient();
  const t = await getTranslations("status.verification");

  const count = (statuses: ("PENDING" | "ACCEPTED" | "IN_PROGRESS" | "COMPLETED" | "REJECTED")[]) =>
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("provider_id", user.id)
      .in("status", statuses);

  const [profile, application, pending, accepted, completed] = await Promise.all([
    supabase
      .from("provider_profiles")
      .select("status, rating_avg, rating_count, public_name")
      .eq("id", user.id)
      .single(),
    supabase
      .from("verification_applications")
      .select("status, info_request_message")
      .eq("provider_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    count(["PENDING"]),
    count(["ACCEPTED", "IN_PROGRESS"]),
    count(["COMPLETED"]),
  ]);

  const workspace = await getProviderWorkspace(user.id);
  const percent = completionPercent(workspace.facts);
  const checklist = providerChecklist(workspace.facts);
  const status = profile.data?.status ?? "ONBOARDING";
  const copy = PROVIDER_STATUS_COPY[status] ?? PROVIDER_STATUS_COPY.ONBOARDING!;
  const verification = application.data?.status;

  return (
    <div className="space-y-8">
      <PageHeader
        title={profile.data?.public_name ?? user.fullName}
        description="Your provider workspace."
      />

      <section className="rounded-xl border bg-card p-5" aria-labelledby="status-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="status-title" className="text-base font-semibold">
            {copy.title}
          </h2>
          {verification && (
            <StatusBadge label={t(verification)} tone={verificationTone[verification]} />
          )}
        </div>
        <p className="mt-2 text-sm text-muted-foreground">{copy.body}</p>
        {verification === "ADDITIONAL_INFORMATION_REQUIRED" &&
          application.data?.info_request_message && (
            <p className="mt-3 rounded-lg bg-warning-subtle p-3 text-sm text-warning-foreground">
              {application.data.info_request_message}
            </p>
          )}
      </section>

      {percent < 100 && (
        <section className="space-y-4 rounded-xl border bg-card p-5" aria-labelledby="setup-title">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="setup-title" className="text-base font-semibold">
              Profile setup
            </h2>
            <span className="text-sm text-muted-foreground">{percent}% complete</span>
          </div>
          <Progress value={percent} aria-label={`Profile ${percent}% complete`} />
          <Checklist items={checklist} />
          {status !== "ACTIVE" && status !== "SUSPENDED" && (
            <Button asChild>
              <Link href="/provider/onboarding">Continue setup</Link>
            </Button>
          )}
        </section>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Pending requests" value={pending.count ?? 0} icon={Clock} />
        <StatCard label="Accepted bookings" value={accepted.count ?? 0} icon={CalendarCheck} />
        <StatCard label="Completed jobs" value={completed.count ?? 0} icon={CheckCircle2} />
        <StatCard
          label="Average rating"
          value={profile.data?.rating_avg ? Number(profile.data.rating_avg).toFixed(1) : "—"}
          hint={`${profile.data?.rating_count ?? 0} reviews`}
          icon={Star}
        />
      </div>
    </div>
  );
}
