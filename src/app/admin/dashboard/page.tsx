import type { Metadata } from "next";
import { LayoutDashboard } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminDashboardPage() {
  const t = useTranslations();
  return (
    <div className="space-y-6">
      <PageHeader title={t("dashboard.adminWelcome")} />
      <EmptyState
        icon={LayoutDashboard}
        title={t("dashboard.adminWelcome")}
        description={t("common.previewBanner")}
      />
    </div>
  );
}
