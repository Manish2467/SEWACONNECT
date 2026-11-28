import type { Metadata } from "next";
import { CalendarDays, ShieldCheck, Users, Wrench } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { requireStaff } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const metadata: Metadata = { title: "Admin dashboard" };

/*
 * Phase 2: core live counts. The full dashboard (13 metrics, 6 charts, recent
 * activity) is built in Phase 6. Every figure comes from a real query.
 */
export default async function AdminDashboardPage() {
  const staff = await requireStaff({ permission: "dashboard.read" });
  const supabase = await createSupabaseServerClient();
  const can = (p: (typeof staff.permissions)[number]) => staff.permissions.includes(p);

  const [customers, providers, pendingVerifications, bookings] = await Promise.all([
    can("customers.read")
      ? supabase.from("customer_profiles").select("id", { count: "exact", head: true })
      : null,
    can("providers.read")
      ? supabase.from("provider_profiles").select("id", { count: "exact", head: true })
      : null,
    can("verification.review")
      ? supabase
          .from("verification_applications")
          .select("id", { count: "exact", head: true })
          .in("status", ["SUBMITTED", "UNDER_REVIEW"])
      : null,
    can("bookings.read")
      ? supabase.from("bookings").select("id", { count: "exact", head: true })
      : null,
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Platform overview"
        description={`Signed in as ${staff.fullName} with two-step verification.`}
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {customers && (
          <StatCard label="Registered customers" value={customers.count ?? 0} icon={Users} />
        )}
        {providers && <StatCard label="Providers" value={providers.count ?? 0} icon={Wrench} />}
        {pendingVerifications && (
          <StatCard
            label="Verifications awaiting review"
            value={pendingVerifications.count ?? 0}
            icon={ShieldCheck}
          />
        )}
        {bookings && (
          <StatCard label="Total bookings" value={bookings.count ?? 0} icon={CalendarDays} />
        )}
      </div>
    </div>
  );
}
