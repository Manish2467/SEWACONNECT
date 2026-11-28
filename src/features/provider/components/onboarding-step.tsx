"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { ArrowLeft, ArrowRight, Info, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  canSubmitVerification,
  isApplicationEditable,
  providerChecklist,
} from "@/lib/domain/provider-completion";
import type { CategoryOption } from "@/server/data/categories";
import type { DistrictOption, ProvinceOption } from "@/server/data/locations";
import type { ProviderWorkspace } from "@/server/data/provider-workspace";
import { setOnboardingStepAction } from "../actions";
import { ExperienceManager, QualificationsForm, ServiceAreasForm } from "./locations-experience";
import { PersonalInfoForm, PhotoUploader, ProfessionalInfoForm } from "./profile-forms";
import { ServiceManager } from "./services";
import {
  Checklist,
  DocumentManager,
  PrivacyNote,
  SubmitVerificationPanel,
  VerificationDetailsForm,
} from "./verification";

type Props = {
  step: number;
  workspace: ProviderWorkspace;
  categories: CategoryOption[];
  provinces: ProvinceOption[];
  districts: DistrictOption[];
  addressContext: { provinceId: number; districtId: number } | null;
};

export function OnboardingStep({
  step,
  workspace: w,
  categories,
  provinces,
  districts,
  addressContext,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const editable = isApplicationEditable(w.application?.status ?? null);

  const goTo = (target: number) =>
    startTransition(async () => {
      // Remember progress so the provider can resume later.
      if (target > w.onboardingStep) await setOnboardingStepAction(target);
      router.push(`/provider/onboarding/${target}`);
    });
  const goNext = () => goTo(Math.min(step + 1, 7));

  const continueButton = (enabled: boolean, hint?: string) => (
    <div className="space-y-2">
      <Button
        type="button"
        size="lg"
        className="w-full"
        disabled={!enabled || pending}
        onClick={goNext}
      >
        {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
        Continue
        <ArrowRight aria-hidden="true" />
      </Button>
      {!enabled && hint && <p className="text-center text-sm text-muted-foreground">{hint}</p>}
    </div>
  );

  const locked = !editable && (
    <p className="flex gap-2 rounded-lg bg-info-subtle p-3 text-sm">
      <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true" />
      <span>
        Your verification application is{" "}
        {w.application?.status === "APPROVED" ? "approved" : "with our reviewers"}, so these details
        can&apos;t be changed right now.{" "}
        <Link href="/provider/verification" className="font-medium text-primary hover:underline">
          View status
        </Link>
      </span>
    </p>
  );

  let body: React.ReactNode;
  switch (step) {
    case 1:
      body = (
        <PersonalInfoForm
          defaults={{ fullName: w.fullName, phone: w.phone?.replace(/^\+977/, "") ?? "" }}
          identityVerified={w.credentials.some((c) => c.type === "IDENTITY")}
          onSaved={goNext}
          submitLabel="Save and continue"
        />
      );
      break;
    case 2:
      body = (
        <div className="space-y-8">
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
            onSaved={goNext}
            submitLabel="Save and continue"
          />
        </div>
      );
      break;
    case 3:
      body = (
        <div className="space-y-6">
          <ServiceManager services={w.services} categories={categories} />
          {continueButton(
            w.facts.activeServiceCount > 0,
            "Add at least one active service to continue.",
          )}
        </div>
      );
      break;
    case 4:
      body = (
        <ServiceAreasForm
          provinces={provinces}
          districts={districts}
          initialAreas={w.serviceAreas}
          initialBaseId={w.baseLocalLevelId}
          onSaved={goNext}
          submitLabel="Save and continue"
        />
      );
      break;
    case 5:
      body = (
        <div className="space-y-8">
          <section className="space-y-3">
            <h2 className="font-semibold">Work experience</h2>
            <ExperienceManager items={w.experience} />
          </section>
          <section className="space-y-3">
            <h2 className="font-semibold">Qualifications and references</h2>
            {locked}
            {editable ? (
              <QualificationsForm
                defaults={{
                  qualificationsSummary: w.application?.qualificationsSummary ?? "",
                  referencesSummary: w.application?.referencesSummary ?? "",
                }}
                disabled={false}
                onSaved={goNext}
                submitLabel="Save and continue"
              />
            ) : (
              continueButton(true)
            )}
          </section>
        </div>
      );
      break;
    case 6:
      body = (
        <div className="space-y-8">
          {locked}
          <PrivacyNote />
          <section className="space-y-3">
            <h2 className="font-semibold">Identity and address</h2>
            <VerificationDetailsForm
              defaults={{
                idDocumentType: (w.application?.idDocumentType ?? undefined) as never,
                idNumberLast4: w.application?.idNumberLast4 ?? "",
                addressLocalLevelId: w.application?.addressLocalLevelId ?? undefined,
                addressWard: w.application?.addressWard ?? undefined,
                addressTole: w.application?.addressTole ?? "",
                qualificationsSummary: w.application?.qualificationsSummary ?? "",
                referencesSummary: w.application?.referencesSummary ?? "",
              }}
              locationContext={addressContext}
              provinces={provinces}
              districts={districts}
              disabled={!editable}
            />
          </section>
          <section className="space-y-3">
            <h2 className="font-semibold">Upload documents</h2>
            <DocumentManager
              documents={w.application?.documents ?? []}
              editable={editable && Boolean(w.application)}
            />
            {editable && !w.application && (
              <p className="text-sm text-muted-foreground">
                Save your identity and address details first, then upload documents.
              </p>
            )}
          </section>
          {continueButton(
            !editable || (w.facts.hasVerificationDetails && w.facts.identityDocumentCount > 0),
            "Save your details and upload your identity document to continue.",
          )}
        </div>
      );
      break;
    default: {
      const checklist = providerChecklist(w.facts);
      body = (
        <div className="space-y-8">
          {locked}
          <Checklist items={checklist} />
          {editable && (
            <SubmitVerificationPanel
              canSubmit={canSubmitVerification(w.facts)}
              infoRequest={
                w.application?.status === "ADDITIONAL_INFORMATION_REQUIRED"
                  ? w.application.infoRequestMessage
                  : null
              }
            />
          )}
        </div>
      );
    }
  }

  return (
    <div className="space-y-6">
      {body}
      {step > 1 && (
        <Button type="button" variant="ghost" disabled={pending} onClick={() => goTo(step - 1)}>
          <ArrowLeft aria-hidden="true" />
          Back
        </Button>
      )}
    </div>
  );
}
