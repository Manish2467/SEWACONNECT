import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, CheckCircle2, Clock } from "lucide-react";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { requireRole } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const metadata: Metadata = { title: "Dashboard" };

export default async function CustomerDashboardPage() {
  const user = await requireRole("CUSTOMER");
  const supabase = await createSupabaseServerClient();
  const count = (
    statuses: ("PENDING" | "ACCEPTED" | "RESCHEDULE_REQUESTED" | "IN_PROGRESS" | "COMPLETED")[],
  ) =>
    supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("customer_id", user.id)
      .in("status", statuses);
  const [pending, upcoming, completed] = await Promise.all([
    count(["PENDING"]),
    count(["ACCEPTED", "RESCHEDULE_REQUESTED", "IN_PROGRESS"]),
    count(["COMPLETED"]),
  ]);
  const total = (pending.count ?? 0) + (upcoming.count ?? 0) + (completed.count ?? 0);
  const firstName = user.fullName.split(" ")[0];

  return (
    <div className="space-y-8">
      <PageHeader
        title={`Namaste, ${firstName}`}
        description="Here's an overview of your service requests."
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Pending requests" value={pending.count ?? 0} icon={Clock} />
        <StatCard label="Upcoming" value={upcoming.count ?? 0} icon={CalendarCheck} />
        <StatCard label="Completed" value={completed.count ?? 0} icon={CheckCircle2} />
      </div>
      {total === 0 && (
        <EmptyState
          icon={CalendarCheck}
          title="No bookings yet"
          description="Find a verified professional near you and send your first booking request."
          action={
            <Button asChild>
              <Link href="/search">Find a professional</Link>
            </Button>
          }
        />
      )}
    </div>
  );
}
