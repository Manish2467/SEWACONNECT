import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountMenu } from "@/components/dashboard/account-menu";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function CustomerLayout({ children }: LayoutProps<"/customer">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <CustomerShell>{children}</CustomerShell>
    </Suspense>
  );
}

async function CustomerShell({ children }: { children: React.ReactNode }) {
  // Authoritative check (proxy.ts is only a first pass).
  const user = await requireRole("CUSTOMER", "/customer/dashboard");
  return (
    <DashboardShell
      area="customer"
      topbarEnd={<AccountMenu name={user.fullName} email={user.email} />}
    >
      {children}
    </DashboardShell>
  );
}
