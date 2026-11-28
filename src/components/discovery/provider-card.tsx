import Link from "next/link";
import { BadgeCheck, Briefcase, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPrice } from "@/lib/format";
import type { ProviderCardData } from "@/server/data/providers";
import { ProviderAvatar } from "./provider-avatar";
import { RatingSummary } from "./rating";

/** Provider summary card. Every value shown comes from the database. */
export function ProviderCard({ provider }: { provider: ProviderCardData }) {
  const identityReviewed = provider.credentialTypes.includes("IDENTITY");
  const price = provider.startingPriceType
    ? formatPrice(provider.startingPriceType, provider.startingPrice)
    : provider.hasQuoteOnlyServices
      ? "Quote on request"
      : null;

  return (
    <article className="group relative flex h-full w-full flex-col rounded-2xl border bg-card p-5 transition-shadow hover:shadow-md">
      <div className="flex items-start gap-4">
        <ProviderAvatar name={provider.publicName} photoPath={provider.photoPath} />
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-semibold">
            <Link
              href={`/providers/${provider.slug}`}
              className="after:absolute after:inset-0 focus-visible:outline-none"
            >
              {provider.publicName}
            </Link>
          </h3>
          {provider.primaryCategory && (
            <p className="truncate text-sm text-muted-foreground">{provider.primaryCategory}</p>
          )}
          {identityReviewed && (
            <p className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-primary-subtle px-2 py-0.5 text-xs font-medium text-primary">
              <BadgeCheck className="size-3.5" aria-hidden="true" />
              Identity reviewed
            </p>
          )}
        </div>
      </div>

      {provider.headline && (
        <p className="mt-4 line-clamp-2 text-sm text-muted-foreground">{provider.headline}</p>
      )}

      <dl className="mt-4 mb-5 space-y-1.5 text-sm">
        <div className="flex items-center gap-2">
          <dt className="sr-only">Rating</dt>
          <dd>
            <RatingSummary avg={provider.ratingAvg} count={provider.ratingCount} />
          </dd>
        </div>
        {provider.locationName && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <dt>
              <MapPin className="size-4" aria-label="Location" />
            </dt>
            <dd className="truncate">
              {provider.locationName}
              {provider.districtName && !provider.locationName.includes(provider.districtName)
                ? `, ${provider.districtName}`
                : ""}
            </dd>
          </div>
        )}
        {provider.yearsExperience != null && (
          <div className="flex items-center gap-2 text-muted-foreground">
            <dt>
              <Briefcase className="size-4" aria-label="Experience" />
            </dt>
            <dd>
              {provider.yearsExperience} {provider.yearsExperience === 1 ? "year" : "years"}{" "}
              experience
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-auto flex items-center justify-between gap-3 border-t pt-4">
        <p className="text-sm font-semibold">
          {price ?? <span className="font-normal text-muted-foreground">Price on request</span>}
        </p>
        <Button asChild variant="outline" size="sm" className="relative z-10">
          <Link
            href={`/providers/${provider.slug}`}
            aria-label={`View profile of ${provider.publicName}`}
          >
            View profile
          </Link>
        </Button>
      </div>
    </article>
  );
}

export function ProviderGrid({ providers }: { providers: ProviderCardData[] }) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {providers.map((p) => (
        <li key={p.id} className="flex">
          <ProviderCard provider={p} />
        </li>
      ))}
    </ul>
  );
}
