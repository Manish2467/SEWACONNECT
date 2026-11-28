import { Suspense } from "react";
import { AccountMenu } from "@/components/dashboard/account-menu";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DashboardSkeleton } from "@/components/dashboard/dashboard-skeleton";
import { requireStaff } from "@/server/auth/session";

export default function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}

async function AdminShell({ children }: { children: React.ReactNode }) {
  // Staff role + MFA (AAL2) required; non-staff receive a 404.
  const staff = await requireStaff();
  return (
    <DashboardShell
      area="admin"
      permissions={staff.permissions}
      topbarEnd={<AccountMenu name={staff.fullName} email={staff.email} />}
    >
      {children}
    </DashboardShell>
  );
}
