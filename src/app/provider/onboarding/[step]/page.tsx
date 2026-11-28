import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/shared/page-header";
import { Stepper } from "@/components/shared/stepper";
import { OnboardingStep } from "@/features/provider/components/onboarding-step";
import { ONBOARDING_STEPS } from "@/lib/domain/provider-completion";
import { requireRole } from "@/server/auth/session";
import { getActiveCategories } from "@/server/data/categories";
import { getLocalLevelContext, getLocationTree } from "@/server/data/locations";
import { getProviderWorkspace } from "@/server/data/provider-workspace";

export const metadata: Metadata = { title: "Set up your profile" };

const COPY: Record<number, { title: string; description: string }> = {
  1: {
    title: "Personal information",
    description: "Your legal name and phone number. Neither is shown publicly.",
  },
  2: {
    title: "Professional profile",
    description: "How customers will see you: photo, name, headline and a short introduction.",
  },
  3: { title: "Your services", description: "Add each service you offer and how you price it." },
  4: {
    title: "Where you work",
    description: "Choose the municipalities you serve and your base location.",
  },
  5: {
    title: "Experience and qualifications",
    description: "Your work history, training and optional references.",
  },
  6: {
    title: "Supporting documents",
    description: "Identity and address details, plus the documents our team will review.",
  },
  7: {
    title: "Review and submit",
    description: "Check everything is complete, then submit your application for manual review.",
  },
};

export default async function OnboardingStepPage({
  params,
}: PageProps<"/provider/onboarding/[step]">) {
  const { step: raw } = await params;
  const step = Number(raw);
  if (!Number.isInteger(step) || step < 1 || step > 7) notFound();

  const user = await requireRole("PROVIDER");
  const [workspace, categories, { provinces, districts }] = await Promise.all([
    getProviderWorkspace(user.id),
    getActiveCategories(),
    getLocationTree(),
  ]);
  const addressContext = await getLocalLevelContext(workspace.application?.addressLocalLevelId);
  const copy = COPY[step]!;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <Stepper
        steps={ONBOARDING_STEPS.map((s) => ({ id: s.id, label: s.label }))}
        current={step - 1}
      />
      <PageHeader title={copy.title} description={copy.description} />
      <div className="rounded-2xl border bg-card p-5 sm:p-8">
        <OnboardingStep
          step={step}
          workspace={workspace}
          categories={categories}
          provinces={provinces}
          districts={districts}
          addressContext={addressContext}
        />
      </div>
    </div>
  );
}
