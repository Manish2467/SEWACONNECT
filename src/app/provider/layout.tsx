import type { Metadata } from "next";
import { Suspense } from "react";
import { AccountMenu } from "@/components/dashboard/account-menu";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { requireRole } from "@/server/auth/session";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function ProviderLayout({ children }: LayoutProps<"/provider">) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <ProviderShell>{children}</ProviderShell>
    </Suspense>
  );
}

async function ProviderShell({ children }: { children: React.ReactNode }) {
  const user = await requireRole("PROVIDER", "/provider/dashboard");
  return (
    <DashboardShell
      area="provider"
      topbarEnd={<AccountMenu name={user.fullName} email={user.email} />}
    >
      {children}
    </DashboardShell>
  );
}
