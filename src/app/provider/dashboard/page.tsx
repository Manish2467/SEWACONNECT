import type { Metadata } from "next";
import { ClipboardList } from "lucide-react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";

export const metadata: Metadata = { title: "Dashboard" };

export default function ProviderDashboardPage() {
  const t = useTranslations();
  return (
    <div className="space-y-6">
      <PageHeader title={t("dashboard.providerWelcome")} />
      <EmptyState
        icon={ClipboardList}
        title={t("dashboard.providerWelcome")}
        description={t("common.previewBanner")}
      />
    </div>
  );
}
