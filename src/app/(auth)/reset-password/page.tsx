import type { Metadata } from "next";
import { AuthCard } from "@/components/shared/auth-card";
import { ResetPasswordForm } from "@/features/auth/components/password-forms";

export const metadata: Metadata = { title: "Choose a new password" };

export default function ResetPasswordPage() {
  return (
    <AuthCard
      title="Choose a new password"
      description="You'll be signed out of your other devices afterwards."
    >
      <ResetPasswordForm />
    </AuthCard>
  );
}
