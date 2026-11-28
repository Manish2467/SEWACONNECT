import Link from "next/link";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarRail,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/shared/logo";
import type { Permission } from "@/lib/auth/permissions";
import { notificationsHref, type DashboardArea } from "./areas";
import { DashboardBreadcrumbs } from "./dashboard-breadcrumbs";
import { SidebarNav } from "./sidebar-nav";

type DashboardShellProps = {
  area: DashboardArea;
  /** Admin only: the signed-in staff member's resolved permissions. */
  permissions?: Permission[];
  /** Optional content for the right side of the top bar (e.g. account menu). */
  topbarEnd?: React.ReactNode;
  /** Optional banner above page content (e.g. verification status, preview notice). */
  banner?: React.ReactNode;
  children: React.ReactNode;
};

/** Shared chrome for the customer, provider and admin dashboards. */
export function DashboardShell({
  area,
  permissions,
  topbarEnd,
  banner,
  children,
}: DashboardShellProps) {
  const t = useTranslations();
  return (
    <SidebarProvider>
      <Sidebar collapsible="icon">
        <SidebarHeader className="h-16 justify-center border-b px-3">
          <div className="flex items-center gap-2 overflow-hidden">
            <Logo href={`/${area}/dashboard`} className="group-data-[collapsible=icon]:hidden" />
            <Logo
              href={`/${area}/dashboard`}
              showWordmark={false}
              className="hidden group-data-[collapsible=icon]:inline-flex"
            />
            <span className="ml-auto rounded-md bg-primary-subtle px-1.5 py-0.5 text-[0.7rem] font-semibold tracking-wide text-primary uppercase group-data-[collapsible=icon]:hidden">
              {t(`areas.${area}`)}
            </span>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <SidebarNav area={area} permissions={permissions} />
        </SidebarContent>
        <SidebarRail />
      </Sidebar>
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-2 border-b bg-background/90 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" aria-label={t("common.toggleSidebar")} />
          <span className="mr-1 h-5 w-px shrink-0 bg-border" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <DashboardBreadcrumbs area={area} />
          </div>
          <Button asChild variant="ghost" size="icon" aria-label={t("nav.notifications")}>
            <Link href={notificationsHref[area]}>
              <Bell />
            </Link>
          </Button>
          {topbarEnd}
        </header>
        {banner}
        <main id="main" className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
