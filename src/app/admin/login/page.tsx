import type { Metadata } from "next";
import { Suspense } from "react";
import { Logo } from "@/components/shared/logo";
import { AuthCard } from "@/components/shared/auth-card";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = { title: "Staff sign in" };

export default function AdminLoginPage() {
  return (
    <div className="flex min-h-svh flex-col items-center bg-secondary px-4 pt-16">
      <Logo className="mb-8" />
      <AuthCard
        title="Staff sign in"
        description="You'll be asked for your authenticator code next."
      >
        <Suspense>
          <LoginForm defaultNext="/admin/dashboard" />
        </Suspense>
      </AuthCard>
    </div>
  );
}
