import type { Metadata } from "next";
import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = { title: "Dashboard" };

export default function CustomerDashboardPage() {
  const t = useTranslations();
  return (
    <div className="space-y-6">
      <PageHeader title={t("dashboard.customerWelcome")} />
      <EmptyState
        icon={CalendarDays}
        title={t("dashboard.customerWelcome")}
        description={t("common.previewBanner")}
      />
    </div>
  );
}
