import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/shared/page-header";
import {
  ServiceAreasForm,
  ExperienceManager,
} from "@/features/provider/components/locations-experience";
import {
  PersonalInfoForm,
  PhotoUploader,
  ProfessionalInfoForm,
} from "@/features/provider/components/profile-forms";
import { requireRole } from "@/server/auth/session";
import { getLocationTree } from "@/server/data/locations";
import { getProviderWorkspace } from "@/server/data/provider-workspace";

export const metadata: Metadata = { title: "Profile settings" };

export default async function ProviderSettingsPage() {
  const user = await requireRole("PROVIDER");
  const [w, { provinces, districts }] = await Promise.all([
    getProviderWorkspace(user.id),
    getLocationTree(),
  ]);
  return (
    <div className="mx-auto max-w-3xl space-y-10">
      <PageHeader
        title="Profile settings"
        description="Changes to your public profile appear on your page within a few minutes."
        actions={
          w.status === "ACTIVE" && (
            <Link
              href={`/providers/${w.slug}`}
              className="text-sm font-medium text-primary hover:underline"
            >
              View public profile
            </Link>
          )
        }
      />
      <Section title="Public profile">
        <PhotoUploader name={w.publicName} photoPath={w.photoPath} />
        <ProfessionalInfoForm
          defaults={{
            publicName: w.publicName,
            businessName: w.businessName ?? "",
            headline: w.headline ?? "",
            bio: w.bio ?? "",
            yearsExperience: w.yearsExperience ?? ("" as unknown as number),
            languages: w.languages as never,
          }}
        />
      </Section>
      <Section title="Service areas">
        <ServiceAreasForm
          provinces={provinces}
          districts={districts}
          initialAreas={w.serviceAreas}
          initialBaseId={w.baseLocalLevelId}
        />
      </Section>
      <Section title="Experience">
        <ExperienceManager items={w.experience} />
      </Section>
      <Section title="Personal details">
        <PersonalInfoForm
          defaults={{ fullName: w.fullName, phone: w.phone?.replace(/^\+977/, "") ?? "" }}
          identityVerified={w.credentials.some((c) => c.type === "IDENTITY")}
        />
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-5 rounded-2xl border bg-card p-5 sm:p-6">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}
