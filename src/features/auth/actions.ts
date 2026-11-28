"use server";

import { redirect } from "next/navigation";
import { publicEnv } from "@/config/env";
import { APP_ROLES, isStaffRole, type AppRole } from "@/lib/auth/permissions";
import { homePathForRoles, safeNextPath } from "@/lib/auth/redirects";
import {
  customerSignUpSchema,
  forgotPasswordSchema,
  providerSignUpSchema,
  resetPasswordSchema,
  signInSchema,
  totpCodeSchema,
  type CustomerSignUpInput,
  type ForgotPasswordInput,
  type ProviderSignUpInput,
  type ResetPasswordInput,
  type SignInInput,
} from "@/lib/validation/auth";
import { getSessionUser } from "@/server/auth/session";
import { logger } from "@/server/logger";
import { checkRateLimit, clientIp } from "@/server/ratelimit";
import { createSupabaseServerClient } from "@/server/supabase/server";
import { fieldErrors, type ActionResult } from "./action-result";

/*
 * AUTH_CHANGE: actions that change who is signed in (sign-in, sign-out,
 * password change, MFA step-up) return a destination instead of calling
 * redirect(). The client then does a full page load, which discards the
 * client router cache so no page rendered for the previous session (signed
 * out, or a different user) can be replayed.
 */

const TERMS_VERSION = "2026-11-draft";
const GENERIC_ERROR = "Something went wrong. Please try again.";
const RATE_LIMITED = "Too many attempts. Please wait a few minutes and try again.";

function callbackUrl(): string {
  return `${publicEnv.NEXT_PUBLIC_SITE_URL}/auth/callback`;
}

/**
 * Re-checks referenced reference data at submit time (uncached), so a stale
 * form or a deactivated category/municipality yields a clear field error
 * instead of an account created without that information.
 */
async function checkReferences(refs: {
  localLevelId: number;
  categorySlug?: string;
}): Promise<Record<string, string[]> | null> {
  const supabase = await createSupabaseServerClient();
  const [local, category] = await Promise.all([
    supabase
      .from("local_levels")
      .select("id")
      .eq("id", refs.localLevelId)
      .eq("is_active", true)
      .maybeSingle(),
    refs.categorySlug
      ? supabase
          .from("service_categories")
          .select("id")
          .eq("slug", refs.categorySlug)
          .eq("is_active", true)
          .is("deleted_at", null)
          .maybeSingle()
      : null,
  ]);
  const fields: Record<string, string[]> = {};
  if (!local.data) fields.localLevelId = ["Select your municipality again."];
  if (category && !category.data) fields.primaryCategorySlug = ["Select a service from the list."];
  return Object.keys(fields).length ? fields : null;
}

async function currentRoles(): Promise<AppRole[]> {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("my_roles");
  return ((data ?? []) as string[]).filter((r): r is AppRole =>
    (APP_ROLES as readonly string[]).includes(r),
  );
}

export async function signInAction(
  input: SignInInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = signInSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fields: fieldErrors(parsed.error.issues),
    };
  const { email, password, next } = parsed.data;

  const ip = await clientIp();
  if (!(await checkRateLimit("signIn", `${ip}:${email}`)))
    return { ok: false, message: RATE_LIMITED };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    if (error.code === "email_not_confirmed") {
      return {
        ok: false,
        message: "Please confirm your email address first. Check your inbox for the link.",
      };
    }
    // Same message for unknown email and wrong password (no account enumeration).
    return { ok: false, message: "Incorrect email or password." };
  }

  const roles = await currentRoles();
  const requested = safeNextPath(next);
  // Staff are always routed through MFA first; non-staff may not be sent into /admin.
  const target =
    requested && !(requested.startsWith("/admin") && !roles.some(isStaffRole))
      ? requested
      : homePathForRoles(roles);
  // The client performs a full page load to this path (see AUTH_CHANGE note below).
  return { ok: true, data: { redirectTo: target } };
}

export async function signUpCustomerAction(input: CustomerSignUpInput): Promise<ActionResult> {
  const parsed = customerSignUpSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fields: fieldErrors(parsed.error.issues),
    };
  const v = parsed.data;

  if (!(await checkRateLimit("signUp", await clientIp())))
    return { ok: false, message: RATE_LIMITED };
  const refErrors = await checkReferences({ localLevelId: v.localLevelId });
  if (refErrors) return { ok: false, message: "Check the highlighted fields.", fields: refErrors };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: v.email,
    password: v.password,
    options: {
      emailRedirectTo: callbackUrl(),
      data: {
        signup_role: "CUSTOMER",
        full_name: v.fullName,
        phone: v.phone,
        local_level_id: v.localLevelId,
        terms_version: TERMS_VERSION,
      },
    },
  });
  if (error) {
    if (error.code === "weak_password")
      return { ok: false, message: error.message, fields: { password: [error.message] } };
    logger.warn({ event: "auth.signup_failed", code: error.code }, "Customer sign-up failed");
    return { ok: false, message: GENERIC_ERROR };
  }
  // Same outcome whether or not the email already exists (no account enumeration).
  redirect(`/verify-email?email=${encodeURIComponent(v.email)}`);
}

export async function signUpProviderAction(input: ProviderSignUpInput): Promise<ActionResult> {
  const parsed = providerSignUpSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fields: fieldErrors(parsed.error.issues),
    };
  const v = parsed.data;

  if (!(await checkRateLimit("signUp", await clientIp())))
    return { ok: false, message: RATE_LIMITED };
  const refErrors = await checkReferences({
    localLevelId: v.localLevelId,
    categorySlug: v.primaryCategorySlug,
  });
  if (refErrors) return { ok: false, message: "Check the highlighted fields.", fields: refErrors };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({
    email: v.email,
    password: v.password,
    options: {
      emailRedirectTo: callbackUrl(),
      data: {
        signup_role: "PROVIDER",
        full_name: v.fullName,
        public_name: v.businessName || v.fullName,
        business_name: v.businessName || null,
        phone: v.phone,
        local_level_id: v.localLevelId,
        primary_category_slug: v.primaryCategorySlug,
        years_experience: v.yearsExperience,
        terms_version: TERMS_VERSION,
      },
    },
  });
  if (error) {
    if (error.code === "weak_password")
      return { ok: false, message: error.message, fields: { password: [error.message] } };
    logger.warn({ event: "auth.signup_failed", code: error.code }, "Provider sign-up failed");
    return { ok: false, message: GENERIC_ERROR };
  }
  redirect(`/verify-email?email=${encodeURIComponent(v.email)}`);
}

export async function requestPasswordResetAction(
  input: ForgotPasswordInput,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: "Enter a valid email address.",
      fields: fieldErrors(parsed.error.issues),
    };

  if (!(await checkRateLimit("passwordReset", `${await clientIp()}:${parsed.data.email}`))) {
    return { ok: false, message: RATE_LIMITED };
  }
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: callbackUrl(),
  });
  if (error)
    logger.warn(
      { event: "auth.reset_request_failed", code: error.code },
      "Password reset request failed",
    );
  // Always report success so the response doesn't reveal whether the account exists.
  return { ok: true };
}

export async function updatePasswordAction(
  input: ResetPasswordInput,
): Promise<ActionResult<{ redirectTo: string }>> {
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: "Check the highlighted fields.",
      fields: fieldErrors(parsed.error.issues),
    };

  const supabase = await createSupabaseServerClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, message: "Your reset link has expired. Request a new one." };

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password")
      return { ok: false, message: "Choose a password you haven't used before." };
    if (error.code === "weak_password") return { ok: false, message: error.message };
    logger.warn(
      { event: "auth.password_update_failed", code: error.code },
      "Password update failed",
    );
    return { ok: false, message: GENERIC_ERROR };
  }
  // End other sessions after a password change.
  await supabase.auth.signOut({ scope: "others" });
  return { ok: true, data: { redirectTo: homePathForRoles(await currentRoles()) } };
}

export async function signOutAction(): Promise<ActionResult<{ redirectTo: string }>> {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut({ scope: "local" });
  return { ok: true, data: { redirectTo: "/" } };
}

// ---------------------------------------------------------------------------
// Staff multi-factor authentication (decision D-2)
// ---------------------------------------------------------------------------

export type TotpEnrolment = { factorId: string; qrCode: string; secret: string };

async function requireStaffAal1() {
  const user = await getSessionUser();
  if (!user || user.status !== "ACTIVE" || !user.roles.some(isStaffRole)) return null;
  return user;
}

export async function startTotpEnrolmentAction(): Promise<ActionResult<TotpEnrolment>> {
  const user = await requireStaffAal1();
  if (!user) return { ok: false, message: "You don't have permission to do that." };
  if (user.hasMfaFactor)
    return { ok: false, message: "An authenticator is already set up for this account." };

  const supabase = await createSupabaseServerClient();
  // Remove abandoned, unverified enrolments before starting a new one.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.factor_type === "totp" && factor.status === "unverified") {
      await supabase.auth.mfa.unenroll({ factorId: factor.id });
    }
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "SewaConnect staff",
  });
  if (error || !data) {
    logger.warn({ event: "auth.mfa_enroll_failed", code: error?.code }, "MFA enrolment failed");
    return { ok: false, message: GENERIC_ERROR };
  }
  return {
    ok: true,
    data: { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret },
  };
}

export async function verifyTotpAction(input: {
  factorId: string;
  code: string;
}): Promise<ActionResult<{ redirectTo: string }>> {
  const user = await requireStaffAal1();
  if (!user) return { ok: false, message: "You don't have permission to do that." };
  const parsed = totpCodeSchema.safeParse(input);
  if (!parsed.success)
    return {
      ok: false,
      message: "Enter the 6-digit code.",
      fields: fieldErrors(parsed.error.issues),
    };
  if (!(await checkRateLimit("mfaVerify", user.id))) return { ok: false, message: RATE_LIMITED };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({
    factorId: parsed.data.factorId,
    code: parsed.data.code,
  });
  if (error)
    return {
      ok: false,
      message: "That code didn't work. Check your authenticator app and try again.",
    };
  return { ok: true, data: { redirectTo: "/admin/dashboard" } };
}
