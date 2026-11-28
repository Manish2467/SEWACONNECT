import type { Metadata } from "next";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { AuthCard } from "@/components/shared/auth-card";
import { ProviderRegisterForm } from "@/features/auth/components/provider-register-form";
import { getActiveCategories } from "@/server/data/categories";
import { getLocationTree } from "@/server/data/locations";

export const metadata: Metadata = { title: "Become a provider" };

export default async function ProviderRegisterPage() {
  const [{ provinces, districts }, categories] = await Promise.all([
    getLocationTree(),
    getActiveCategories(),
  ]);
  return (
    <AuthCard
      wide
      title="Register as a service provider"
      description={
        <div className="mt-3 flex gap-3 rounded-lg bg-primary-subtle p-3 text-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <p>
            After you sign up, you&apos;ll complete your profile and submit documents for manual
            verification. Your profile becomes visible and bookable only after our team approves it.
          </p>
        </div>
      }
      footer={
        <>
          Looking to book a service?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Create a customer account
          </Link>
        </>
      }
    >
      <ProviderRegisterForm provinces={provinces} districts={districts} categories={categories} />
    </AuthCard>
  );
}
