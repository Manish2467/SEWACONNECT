import type { Metadata } from "next";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import { AuthCard } from "@/components/shared/auth-card";

export const metadata: Metadata = { title: "Check your email" };

export default function VerifyEmailPage() {
  return (
    <AuthCard
      title="Check your email"
      footer={
        <Link href="/login" className="font-medium text-primary hover:underline">
          Back to log in
        </Link>
      }
    >
      <div className="flex gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-subtle">
          <MailCheck className="size-5 text-primary" aria-hidden="true" />
        </span>
        <div className="space-y-2 text-sm text-muted-foreground">
          <p>
            If this email can be used for a new account, we&apos;ve sent a confirmation link to it.
            Open the link to activate your account. It expires in 1 hour.
          </p>
          <p>
            Didn&apos;t get it? Check your spam folder, or try signing up again in a few minutes.
          </p>
        </div>
      </div>
    </AuthCard>
  );
}
