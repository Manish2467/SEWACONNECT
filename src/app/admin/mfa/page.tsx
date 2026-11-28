import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { Logo } from "@/components/shared/logo";
import { AuthCard } from "@/components/shared/auth-card";
import { Skeleton } from "@/components/ui/skeleton";
import { MfaPanel } from "@/features/auth/components/mfa-panel";
import { isStaffRole } from "@/lib/auth/permissions";
import { getSessionUser } from "@/server/auth/session";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const metadata: Metadata = { title: "Two-step verification" };

export default function AdminMfaPage() {
  return (
    <div className="flex min-h-svh flex-col items-center bg-secondary px-4 pt-16 pb-16">
      <Logo className="mb-8" />
      <Suspense fallback={<Skeleton className="h-80 w-full max-w-md rounded-2xl" />}>
        <MfaGate />
      </Suspense>
    </div>
  );
}

async function MfaGate() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin/dashboard");
  if (user.status !== "ACTIVE") redirect("/account-status");
  if (!user.roles.some(isStaffRole)) notFound();
  if (user.aal === "aal2") redirect("/admin/dashboard");

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.mfa.listFactors();
  const verified = data?.totp.find((f) => f.status === "verified") ?? null;

  return (
    <AuthCard
      title={verified ? "Enter your authentication code" : "Set up two-step verification"}
      description={
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
          Required for all staff accounts.
        </span>
      }
    >
      <MfaPanel verifiedFactorId={verified?.id ?? null} />
    </AuthCard>
  );
}
