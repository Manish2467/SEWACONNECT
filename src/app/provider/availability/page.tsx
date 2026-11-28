import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { AvailabilityEditor, LeaveManager } from "@/features/provider/components/availability";
import { AcceptingBookingsToggle } from "@/features/provider/components/accepting-toggle";
import { requireRole } from "@/server/auth/session";
import { getProviderWorkspace } from "@/server/data/provider-workspace";

export const metadata: Metadata = { title: "Availability" };

export default async function ProviderAvailabilityPage() {
  const user = await requireRole("PROVIDER");
  const w = await getProviderWorkspace(user.id);
  const upcomingLeave = w.leave.filter((l) => new Date(l.end) > new Date());
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <PageHeader
        title="Availability"
        description="Customers can only request times inside your working hours."
      />
      <section className="rounded-2xl border bg-card p-5">
        <AcceptingBookingsToggle initial={w.acceptingBookings} />
      </section>
      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Weekly working hours</h2>
        <AvailabilityEditor initial={w.availability} />
      </section>
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Time off</h2>
          <p className="text-sm text-muted-foreground">
            Holidays and leave. Customers can&apos;t request these days.
          </p>
        </div>
        <LeaveManager items={upcomingLeave} />
      </section>
    </div>
  );
}
