import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProviderAvatar } from "@/components/discovery/provider-avatar";
import { PageSkeleton } from "@/components/shared/skeletons";
import { BookingRequestForm } from "@/features/bookings/components/booking-request-form";
import { requireRole } from "@/server/auth/session";
import { getPublicProvider } from "@/server/data/providers";
import { createSupabaseServerClient } from "@/server/supabase/server";

export const metadata: Metadata = {
  title: "Request a service",
  robots: { index: false, follow: false },
};

export default function RequestServicePage({ params }: PageProps<"/providers/[slug]/request">) {
  return (
    <div className="container-page max-w-3xl py-8 sm:py-12">
      <Suspense fallback={<PageSkeleton />}>
        <RequestContent params={params} />
      </Suspense>
    </div>
  );
}

async function RequestContent({
  params,
}: {
  params: PageProps<"/providers/[slug]/request">["params"];
}) {
  const { slug } = await params;
  const provider = await getPublicProvider(slug);
  if (!provider) notFound();
  // Customers must be signed in to request (business rule 4).
  const user = await requireRole("CUSTOMER", `/providers/${slug}/request`);

  const supabase = await createSupabaseServerClient();
  const { data: profile } = await supabase
    .from("profiles")
    .select("phone, local_level_id")
    .eq("id", user.id)
    .single();

  const unavailable =
    !provider.acceptingBookings ||
    provider.services.length === 0 ||
    provider.availability.length === 0;

  return (
    <>
      <Link
        href={`/providers/${provider.slug}`}
        className="text-sm text-muted-foreground hover:text-foreground"
      >
        ← Back to profile
      </Link>
      <div className="mt-4 mb-8 flex items-center gap-4">
        <ProviderAvatar name={provider.publicName} photoPath={provider.photoPath} size={48} />
        <div>
          <h1 className="text-2xl font-semibold">Request a service</h1>
          <p className="text-muted-foreground">from {provider.publicName}</p>
        </div>
      </div>
      {unavailable ? (
        <p className="rounded-lg bg-muted p-4 text-sm text-muted-foreground">
          This professional isn&apos;t accepting new requests right now.
        </p>
      ) : (
        <div className="rounded-2xl border bg-card p-5 sm:p-8">
          <BookingRequestForm
            provider={provider}
            defaults={{
              contactPhone: profile?.phone ? profile.phone.replace(/^\+977/, "") : "",
              localLevelId: profile?.local_level_id ?? undefined,
            }}
          />
        </div>
      )}
    </>
  );
}
