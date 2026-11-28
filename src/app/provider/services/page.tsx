import type { Metadata } from "next";
import { PageHeader } from "@/components/shared/page-header";
import { PortfolioManager, ServiceManager } from "@/features/provider/components/services";
import { requireRole } from "@/server/auth/session";
import { getActiveCategories } from "@/server/data/categories";
import { getProviderWorkspace } from "@/server/data/provider-workspace";

export const metadata: Metadata = { title: "My services" };

export default async function ProviderServicesPage() {
  const user = await requireRole("PROVIDER");
  const [w, categories] = await Promise.all([getProviderWorkspace(user.id), getActiveCategories()]);
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <PageHeader
        title="My services"
        description="What you offer and how you price it. Inactive services are hidden from customers."
      />
      <ServiceManager services={w.services} categories={categories} />
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Portfolio</h2>
          <p className="text-sm text-muted-foreground">
            Photos of your work, shown on your public profile.
          </p>
        </div>
        <PortfolioManager items={w.portfolio} />
      </section>
    </div>
  );
}
