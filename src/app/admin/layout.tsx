import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { assertDevPreview } from "@/lib/dev-preview";

// Private area: never indexed (docs/SECURITY.md §3.10).
export const metadata: Metadata = { robots: { index: false, follow: false } };

/*
 * Phase 1: UI shell only, reachable in development builds and 404 in
 * production. Phase 2 replaces assertDevPreview() with server-side
 * authentication and role checks (requireStaff + AAL2), and passes the
 * signed-in staff member's real permissions instead of the full catalogue.
 */
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  assertDevPreview();
  return (
    <DashboardShell area="admin" permissions={[...PERMISSIONS]} banner={<PreviewBanner />}>
      {children}
    </DashboardShell>
  );
}

function PreviewBanner() {
  const t = useTranslations("common");
  return (
    <div className="border-b bg-warning-subtle px-4 py-2 text-center text-xs font-medium text-warning-foreground">
      {t("previewBanner")}
    </div>
  );
}
