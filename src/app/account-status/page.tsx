import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthCard } from "@/components/shared/auth-card";
import { Logo } from "@/components/shared/logo";
import { buttonVariants } from "@/components/ui/button";
import { SignOutButton } from "@/components/dashboard/sign-out-button";
import { homePathForRoles } from "@/lib/auth/redirects";
import { getSessionUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Account status", robots: { index: false } };

export default function AccountStatusPage() {
  return (
    <div className="flex min-h-svh flex-col items-center bg-secondary px-4 pt-16">
      <Logo className="mb-8" />
      <Suspense>
        <StatusContent />
      </Suspense>
    </div>
  );
}

async function StatusContent() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.status === "ACTIVE") redirect(homePathForRoles(user.roles));
  const suspended = user.status === "SUSPENDED";
  return (
    <AuthCard
      title={suspended ? "Your account is suspended" : "Your account is not active"}
      description={
        suspended
          ? "You can't make bookings or change your profile while your account is suspended. If you think this is a mistake, contact our support team."
          : "This account is scheduled for deletion or has been closed."
      }
    >
      <SignOutButton
        className={buttonVariants({ variant: "outline", size: "lg", className: "w-full" })}
      >
        Log out
      </SignOutButton>
    </AuthCard>
  );
}
