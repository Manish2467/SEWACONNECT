import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";

import { assertDevPreview } from "@/lib/dev-preview";

// Private area: never indexed (docs/SECURITY.md §3.10).
export const metadata: Metadata = { robots: { index: false, follow: false } };

/*
 * Phase 1: UI shell only, reachable in development builds and 404 in
 * production. Phase 2 replaces assertDevPreview() with server-side
 * authentication and role checks.
 */
export default function CustomerLayout({ children }: LayoutProps<"/customer">) {
  assertDevPreview();
  return (
    <DashboardShell area="customer" banner={<PreviewBanner />}>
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
