import { describe, expect, it } from "vitest";
import { homePathForRoles, safeNextPath } from "@/lib/auth/redirects";
import {
  customerSignUpSchema,
  normaliseNepalPhone,
  passwordSchema,
  phoneSchema,
  providerSignUpSchema,
} from "@/lib/validation/auth";
import { availableActions, BOOKING_TRANSITIONS } from "@/lib/domain/booking-transitions";
import { AppError, fromDatabaseError } from "@/server/errors";

describe("safeNextPath (open-redirect protection)", () => {
  it.each(["/customer/bookings", "/search?q=plumber&district=kaski", "/admin/dashboard"])(
    "accepts %s",
    (p) => {
      expect(safeNextPath(p)).toBe(p);
    },
  );
  it.each([
    "//evil.example/x",
    "https://evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "evil.example",
    "/ok\u0000bad",
    "",
    null,
    undefined,
  ])("rejects %s", (p) => {
    expect(safeNextPath(p as string | null | undefined)).toBeNull();
  });
});

describe("homePathForRoles", () => {
  it("prioritises staff, then provider, then customer", () => {
    expect(homePathForRoles(["CUSTOMER", "ADMIN"])).toBe("/admin/dashboard");
    expect(homePathForRoles(["PROVIDER"])).toBe("/provider/dashboard");
    expect(homePathForRoles(["CUSTOMER"])).toBe("/customer/dashboard");
    expect(homePathForRoles([])).toBe("/customer/dashboard");
  });
});

describe("auth validation", () => {
  it("normalises Nepali phone numbers to E.164", () => {
    expect(normaliseNepalPhone("9841234567")).toBe("+9779841234567");
    expect(normaliseNepalPhone("984-123 4567")).toBe("+9779841234567");
    expect(normaliseNepalPhone("+977 9841234567")).toBe("+9779841234567");
    expect(normaliseNepalPhone("009779841234567".replace(/^00/, ""))).toBe("+9779841234567");
    expect(phoneSchema.safeParse("12345").success).toBe(false);
  });

  it("enforces password strength (≥10 chars, letter and digit, ≤72)", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletterslong").success).toBe(false);
    expect(passwordSchema.safeParse("1234567890123").success).toBe(false);
    expect(passwordSchema.safeParse("goodpassword1").success).toBe(true);
    expect(passwordSchema.safeParse(`a1${"x".repeat(71)}`).success).toBe(false);
  });

  const base = {
    fullName: "Sita Sharma",
    email: "SITA@Example.com ",
    phone: "9841234567",
    localLevelId: "12",
    password: "goodpassword1",
    confirmPassword: "goodpassword1",
    acceptTerms: true,
  } as const;

  it("parses a valid customer sign-up and normalises email/phone", () => {
    const r = customerSignUpSchema.safeParse(base);
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({
      email: "sita@example.com",
      phone: "+9779841234567",
      localLevelId: 12,
    });
  });

  it("requires matching passwords and accepted terms", () => {
    const r = customerSignUpSchema.safeParse({
      ...base,
      confirmPassword: "different1234",
      acceptTerms: false,
    });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["acceptTerms", "confirmPassword"]));
  });

  it("validates provider-specific fields", () => {
    const r = providerSignUpSchema.safeParse({
      ...base,
      primaryCategorySlug: "Not A Slug!",
      yearsExperience: "99",
    });
    expect(r.success).toBe(false);
    const paths = r.error!.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["primaryCategorySlug", "yearsExperience"]));
  });
});

describe("fromDatabaseError", () => {
  it("maps SC: codes raised by RPCs to safe messages", () => {
    const e = fromDatabaseError({ message: "SC:SLOT_CONFLICT", code: "P0001" });
    expect(e).toBeInstanceOf(AppError);
    expect(e.code).toBe("SLOT_CONFLICT");
    expect(e.status).toBe(409);
    expect(e.message).toBe("That time is no longer available.");
  });
  it("maps privilege errors to FORBIDDEN and hides unknown errors", () => {
    expect(
      fromDatabaseError({ message: "permission denied for table x", code: "42501" }).code,
    ).toBe("FORBIDDEN");
    const internal = fromDatabaseError({
      message: 'relation "secret_table" does not exist',
      code: "42P01",
    });
    expect(internal.code).toBe("INTERNAL");
    expect(internal.message).not.toContain("secret_table");
  });
});

describe("booking transitions mirror", () => {
  it("offers only the provider's actions on a pending request", () => {
    expect(
      availableActions("PENDING", "PROVIDER")
        .map((t) => t.action)
        .sort(),
    ).toEqual(["ACCEPT", "REJECT"]);
    expect(availableActions("PENDING", "CUSTOMER").map((t) => t.action)).toEqual(["CANCEL"]);
  });
  it("never lets a booking complete without the customer or an admin (rules 8–9)", () => {
    const toCompleted = BOOKING_TRANSITIONS.filter((t) => t.to === "COMPLETED");
    expect(new Set(toCompleted.map((t) => t.actor))).toEqual(new Set(["CUSTOMER", "ADMIN"]));
    expect(toCompleted.every((t) => t.actor !== "SYSTEM")).toBe(true);
  });
});
