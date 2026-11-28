import type { VerificationStatus } from "./status";

/** Facts used to compute onboarding progress (no I/O; unit tested). */
export type ProviderFacts = {
  hasPhone: boolean;
  hasPhoto: boolean;
  hasProfessionalInfo: boolean; // headline, bio, languages, experience years
  activeServiceCount: number;
  serviceAreaCount: number;
  availabilityWindowCount: number;
  hasVerificationDetails: boolean; // id type, last4, address
  identityDocumentCount: number;
  verificationStatus: VerificationStatus | null;
};

export const ONBOARDING_STEPS = [
  { step: 1, id: "personal", label: "Personal" },
  { step: 2, id: "professional", label: "Professional" },
  { step: 3, id: "services", label: "Services" },
  { step: 4, id: "locations", label: "Locations" },
  { step: 5, id: "experience", label: "Experience" },
  { step: 6, id: "documents", label: "Documents" },
  { step: 7, id: "review", label: "Review" },
] as const;

export type ChecklistItem = {
  id: string;
  label: string;
  done: boolean;
  href: string;
  requiredForSubmit: boolean;
};

export function providerChecklist(f: ProviderFacts): ChecklistItem[] {
  return [
    {
      id: "phone",
      label: "Add your phone number",
      done: f.hasPhone,
      href: "/provider/onboarding/1",
      requiredForSubmit: true,
    },
    {
      id: "profile",
      label: "Describe your work",
      done: f.hasProfessionalInfo,
      href: "/provider/onboarding/2",
      requiredForSubmit: true,
    },
    {
      id: "photo",
      label: "Add a profile photo",
      done: f.hasPhoto,
      href: "/provider/onboarding/2",
      requiredForSubmit: true,
    },
    {
      id: "services",
      label: "Add at least one service",
      done: f.activeServiceCount > 0,
      href: "/provider/onboarding/3",
      requiredForSubmit: true,
    },
    {
      id: "areas",
      label: "Choose where you work",
      done: f.serviceAreaCount > 0,
      href: "/provider/onboarding/4",
      requiredForSubmit: true,
    },
    {
      id: "details",
      label: "Enter identity and address details",
      done: f.hasVerificationDetails,
      href: "/provider/onboarding/6",
      requiredForSubmit: true,
    },
    {
      id: "idDoc",
      label: "Upload your identity document",
      done: f.identityDocumentCount > 0,
      href: "/provider/onboarding/6",
      requiredForSubmit: true,
    },
    // Not needed for verification, but needed before customers can book.
    {
      id: "hours",
      label: "Set your working hours",
      done: f.availabilityWindowCount > 0,
      href: "/provider/availability",
      requiredForSubmit: false,
    },
  ];
}

/** Percentage of checklist items complete (0–100). */
export function completionPercent(f: ProviderFacts): number {
  const items = providerChecklist(f);
  return Math.round((items.filter((i) => i.done).length / items.length) * 100);
}

export function canSubmitVerification(f: ProviderFacts): boolean {
  const editable =
    f.verificationStatus === null ||
    f.verificationStatus === "DRAFT" ||
    f.verificationStatus === "ADDITIONAL_INFORMATION_REQUIRED";
  return editable && providerChecklist(f).every((i) => !i.requiredForSubmit || i.done);
}

export function isApplicationEditable(status: VerificationStatus | null): boolean {
  return status === null || status === "DRAFT" || status === "ADDITIONAL_INFORMATION_REQUIRED";
}
