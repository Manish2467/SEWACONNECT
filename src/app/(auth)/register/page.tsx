import type { Metadata } from "next";
import Link from "next/link";
import { AuthCard } from "@/components/shared/auth-card";
import { CustomerRegisterForm } from "@/features/auth/components/customer-register-form";
import { getLocationTree } from "@/server/data/locations";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage() {
  const { provinces, districts } = await getLocationTree();
  return (
    <AuthCard
      wide
      title="Create your account"
      description={
        <>
          Book trusted local professionals across Nepal. Offering a service instead?{" "}
          <Link href="/register/provider" className="font-medium text-primary hover:underline">
            Register as a provider
          </Link>
          .
        </>
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <CustomerRegisterForm provinces={provinces} districts={districts} />
    </AuthCard>
  );
}
