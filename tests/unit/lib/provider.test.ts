import { describe, expect, it } from "vitest";
import {
  canSubmitVerification,
  completionPercent,
  isApplicationEditable,
  providerChecklist,
  type ProviderFacts,
} from "@/lib/domain/provider-completion";
import {
  availabilitySchema,
  professionalInfoSchema,
  serviceSchema,
  verificationDetailsSchema,
} from "@/lib/validation/provider";
import { looksLikeCompletePdf, sniffFileType } from "@/server/storage/sniff";

const bytes = (...b: number[]) => new Uint8Array(b);

describe("sniffFileType (real type from content)", () => {
  it("recognises supported formats by magic bytes", () => {
    expect(sniffFileType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe("image/jpeg");
    expect(sniffFileType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("image/png");
    expect(sniffFileType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(sniffFileType(new TextEncoder().encode("%PDF-1.7"))).toBe("application/pdf");
  });
  it("rejects anything else regardless of its name or declared type", () => {
    expect(sniffFileType(new TextEncoder().encode("<html><script>"))).toBeNull();
    expect(sniffFileType(new TextEncoder().encode("<svg xmlns="))).toBeNull();
    expect(sniffFileType(bytes(0x4d, 0x5a))).toBeNull(); // Windows executable
    expect(sniffFileType(bytes())).toBeNull();
  });
  it("requires a PDF end marker", () => {
    expect(looksLikeCompletePdf(new TextEncoder().encode("%PDF-1.4 ... %%EOF\n"))).toBe(true);
    expect(looksLikeCompletePdf(new TextEncoder().encode("%PDF-1.4 truncated"))).toBe(false);
  });
});

const empty: ProviderFacts = {
  hasPhone: false,
  hasPhoto: false,
  hasProfessionalInfo: false,
  activeServiceCount: 0,
  serviceAreaCount: 0,
  availabilityWindowCount: 0,
  hasVerificationDetails: false,
  identityDocumentCount: 0,
  verificationStatus: null,
};
const ready: ProviderFacts = {
  ...empty,
  hasPhone: true,
  hasPhoto: true,
  hasProfessionalInfo: true,
  activeServiceCount: 1,
  serviceAreaCount: 2,
  hasVerificationDetails: true,
  identityDocumentCount: 1,
  verificationStatus: "DRAFT",
};

describe("provider completion", () => {
  it("computes progress from real facts", () => {
    expect(completionPercent(empty)).toBe(0);
    expect(completionPercent({ ...ready, availabilityWindowCount: 3 })).toBe(100);
  });
  it("allows submission only when every required item is done", () => {
    expect(canSubmitVerification(ready)).toBe(true); // working hours are not required to submit
    expect(canSubmitVerification({ ...ready, identityDocumentCount: 0 })).toBe(false);
    expect(canSubmitVerification({ ...ready, verificationStatus: "SUBMITTED" })).toBe(false);
    expect(
      canSubmitVerification({ ...ready, verificationStatus: "ADDITIONAL_INFORMATION_REQUIRED" }),
    ).toBe(true);
    expect(
      providerChecklist(empty)
        .filter((i) => !i.requiredForSubmit)
        .map((i) => i.id),
    ).toEqual(["hours"]);
  });
  it("knows which application states are editable", () => {
    expect(isApplicationEditable(null)).toBe(true);
    expect(isApplicationEditable("DRAFT")).toBe(true);
    expect(isApplicationEditable("UNDER_REVIEW")).toBe(false);
    expect(isApplicationEditable("APPROVED")).toBe(false);
  });
});

describe("provider schemas", () => {
  it("requires a price only for priced services, and drops it otherwise", () => {
    const base = { categorySlug: "plumber", title: "Leak repair", isActive: true };
    expect(
      serviceSchema.safeParse({ ...base, pricingType: "FIXED", priceAmount: "" }).success,
    ).toBe(false);
    const inspection = serviceSchema.safeParse({
      ...base,
      pricingType: "REQUIRES_INSPECTION",
      priceAmount: "500",
    });
    expect(inspection.success).toBe(true);
    expect(inspection.data?.priceAmount).toBeUndefined();
    expect(
      serviceSchema.safeParse({ ...base, pricingType: "HOURLY", priceAmount: "600" }).data
        ?.priceAmount,
    ).toBe(600);
  });

  it("stores only the last four characters of an ID number (D-5)", () => {
    const base = { idDocumentType: "CITIZENSHIP", addressLocalLevelId: "1", addressWard: "3" };
    expect(
      verificationDetailsSchema.safeParse({ ...base, idNumberLast4: "12345678" }).success,
    ).toBe(false);
    expect(verificationDetailsSchema.safeParse({ ...base, idNumberLast4: "5678" }).success).toBe(
      true,
    );
  });

  it("rejects overlapping or inverted working hours", () => {
    expect(
      availabilitySchema.safeParse([
        { day: 0, start: "09:00", end: "13:00" },
        { day: 0, start: "14:00", end: "18:00" },
      ]).success,
    ).toBe(true);
    expect(
      availabilitySchema.safeParse([
        { day: 0, start: "09:00", end: "13:00" },
        { day: 0, start: "12:00", end: "14:00" },
      ]).success,
    ).toBe(false);
    expect(availabilitySchema.safeParse([{ day: 0, start: "13:00", end: "09:00" }]).success).toBe(
      false,
    );
    expect(availabilitySchema.safeParse([{ day: 7, start: "09:00", end: "10:00" }]).success).toBe(
      false,
    );
  });

  it("only accepts listed languages", () => {
    const base = {
      publicName: "Asha",
      headline: "Reliable home cleaning",
      bio: "x".repeat(50),
      yearsExperience: "3",
    };
    expect(professionalInfoSchema.safeParse({ ...base, languages: ["Nepali"] }).success).toBe(true);
    expect(professionalInfoSchema.safeParse({ ...base, languages: ["<script>"] }).success).toBe(
      false,
    );
    expect(professionalInfoSchema.safeParse({ ...base, languages: [] }).success).toBe(false);
  });
});
