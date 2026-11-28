import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BadgeCheck, Briefcase, CalendarClock, Info, Languages, MapPin } from "lucide-react";
import { ProviderAvatar } from "@/components/discovery/provider-avatar";
import { RatingSummary, StarRow } from "@/components/discovery/rating";
import { JsonLd } from "@/components/shared/json-ld";
import { EmptyState } from "@/components/shared/empty-state";
import { VerificationBadges } from "@/components/shared/verification-badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { publicEnv } from "@/config/env";
import { siteConfig } from "@/config/site";
import { DAY_NAMES, formatPrice, formatTime } from "@/lib/format";
import { publicMediaUrl } from "@/lib/storage";
import {
  getProviderReviews,
  getPublicProvider,
  getPublicProviderSlugs,
  type PublicProviderProfile,
} from "@/server/data/providers";

export async function generateStaticParams() {
  const slugs = await getPublicProviderSlugs();
  // At least one param is required for build-time validation; unknown slugs 404 at request time.
  return slugs.length ? slugs.map((s) => ({ slug: s.slug })) : [{ slug: "__none" }];
}

export async function generateMetadata({
  params,
}: PageProps<"/providers/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const p = await getPublicProvider(slug);
  if (!p) return { title: "Professional not found", robots: { index: false } };
  const where = p.serviceAreas[0]?.district ?? p.baseLocation;
  const title = [p.publicName, p.primaryCategory?.name, where].filter(Boolean).join(" · ");
  const description = (p.headline ?? p.bio ?? `${p.publicName} on ${siteConfig.name}.`).slice(
    0,
    160,
  );
  return {
    title,
    description,
    alternates: { canonical: `/providers/${p.slug}` },
    openGraph: { title, description, url: `/providers/${p.slug}`, type: "profile" },
    // Demonstration profiles must never be indexed.
    robots: p.isDemo ? { index: false, follow: false } : undefined,
  };
}

export default async function ProviderProfilePage({ params }: PageProps<"/providers/[slug]">) {
  const { slug } = await params;
  const p = await getPublicProvider(slug);
  if (!p) notFound();

  return (
    <div className="container-page py-8 sm:py-12">
      <ProviderJsonLd provider={p} />
      {p.isDemo && (
        <p className="mb-6 flex items-center gap-2 rounded-lg bg-warning-subtle px-3 py-2 text-sm text-warning-foreground">
          <Info className="size-4 shrink-0" aria-hidden="true" />
          Demonstration profile for development. It does not represent a real person or business.
        </p>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-10">
          <ProfileHeader provider={p} />
          {p.bio && (
            <Section title="About">
              <p className="leading-relaxed whitespace-pre-line text-muted-foreground">{p.bio}</p>
            </Section>
          )}
          <Section title="Services and pricing">
            {p.services.length === 0 ? (
              <p className="text-sm text-muted-foreground">No services listed yet.</p>
            ) : (
              <ul className="divide-y rounded-xl border">
                {p.services.map((s) => (
                  <li
                    key={s.id}
                    className="flex flex-col gap-1 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6"
                  >
                    <div>
                      <p className="font-medium">{s.title}</p>
                      <p className="text-sm text-muted-foreground">{s.category}</p>
                      {s.description && (
                        <p className="mt-1 text-sm text-muted-foreground">{s.description}</p>
                      )}
                    </div>
                    <p className="shrink-0 text-sm font-semibold sm:text-right">
                      {formatPrice(s.pricingType, s.priceAmount, s.priceUnit)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              Prices are set by the professional. The final price is agreed with them before work
              starts.
            </p>
          </Section>
          <VerificationSection provider={p} />
          {p.experience.length > 0 && (
            <Section title="Experience">
              <ul className="space-y-3">
                {p.experience.map((e) => (
                  <li key={e.id} className="text-sm">
                    <p className="font-medium">{e.title}</p>
                    <p className="text-muted-foreground">
                      {[
                        e.organisation,
                        [e.startYear, e.endYear ?? (e.startYear ? "present" : null)]
                          .filter(Boolean)
                          .join("–"),
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {p.portfolio.length > 0 && (
            <Section title="Portfolio">
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {p.portfolio.map((m) => {
                  const url = publicMediaUrl(m.path);
                  return url ? (
                    <li
                      key={m.id}
                      className="relative aspect-square overflow-hidden rounded-xl border bg-muted"
                    >
                      <Image
                        src={url}
                        alt={m.caption ?? `Work by ${p.publicName}`}
                        fill
                        sizes="(min-width: 640px) 33vw, 50vw"
                        className="object-cover"
                      />
                    </li>
                  ) : null;
                })}
              </ul>
            </Section>
          )}
          <Suspense fallback={<Skeleton className="h-40 w-full rounded-xl" />}>
            <ReviewsSection providerId={p.id} ratingAvg={p.ratingAvg} ratingCount={p.ratingCount} />
          </Suspense>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <BookingCard provider={p} />
          <AvailabilityCard provider={p} />
          <AreasCard provider={p} />
        </aside>
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={title.replace(/\W+/g, "-").toLowerCase()}>
      <h2 id={title.replace(/\W+/g, "-").toLowerCase()} className="mb-4 text-lg font-semibold">
        {title}
      </h2>
      {children}
    </section>
  );
}

function ProfileHeader({ provider: p }: { provider: PublicProviderProfile }) {
  return (
    <header className="flex flex-col gap-5 sm:flex-row sm:items-start">
      <ProviderAvatar name={p.publicName} photoPath={p.photoPath} size={96} />
      <div className="min-w-0 space-y-2">
        <h1 className="text-2xl font-semibold sm:text-3xl">{p.publicName}</h1>
        {p.headline && <p className="text-muted-foreground">{p.headline}</p>}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
          {p.primaryCategory && (
            <Link
              href={`/services/${p.primaryCategory.slug}`}
              className="font-medium text-foreground hover:underline"
            >
              {p.primaryCategory.name}
            </Link>
          )}
          <RatingSummary avg={p.ratingAvg} count={p.ratingCount} />
          {p.baseLocation && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4" aria-hidden="true" />
              {p.baseLocation}
            </span>
          )}
          {p.yearsExperience != null && (
            <span className="inline-flex items-center gap-1">
              <Briefcase className="size-4" aria-hidden="true" />
              {p.yearsExperience} {p.yearsExperience === 1 ? "year" : "years"} experience
            </span>
          )}
          {p.languages.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <Languages className="size-4" aria-hidden="true" />
              {p.languages.join(", ")}
            </span>
          )}
        </div>
        <VerificationBadges
          credentials={p.credentials.map((c) => ({ type: c.type, verifiedAt: c.verifiedAt }))}
        />
      </div>
    </header>
  );
}

function VerificationSection({ provider: p }: { provider: PublicProviderProfile }) {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });
  return (
    <Section title="Verification">
      {p.credentials.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No checks have been completed for this profile yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {p.credentials.map((c) => (
            <li
              key={`${c.type}-${c.label}`}
              className="flex items-start gap-3 rounded-xl border p-4"
            >
              <BadgeCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-medium">{c.label}</p>
                <p className="text-sm text-muted-foreground">
                  Reviewed by SewaConnect staff on {fmt.format(new Date(c.verifiedAt))}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Each item describes a specific manual check of documents the professional submitted. Checks
        are not a guarantee of safety, licensing or quality of work. If you have a problem with a
        booking, you can raise a complaint.
      </p>
    </Section>
  );
}

function BookingCard({ provider: p }: { provider: PublicProviderProfile }) {
  const canBook = p.acceptingBookings && p.services.length > 0 && p.availability.length > 0;
  return (
    <div className="rounded-2xl border bg-card p-5">
      <h2 className="font-semibold">Request a service</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Send a request with your preferred time. It&apos;s confirmed only when {p.publicName}{" "}
        accepts it.
      </p>
      {canBook ? (
        <Button asChild size="lg" className="mt-4 w-full">
          <Link href={`/providers/${p.slug}/request`}>Request service</Link>
        </Button>
      ) : (
        <p className="mt-4 rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
          This professional isn&apos;t accepting new requests right now.
        </p>
      )}
    </div>
  );
}

function AvailabilityCard({ provider: p }: { provider: PublicProviderProfile }) {
  const byDay = DAY_NAMES.map((name, day) => ({
    name,
    windows: p.availability.filter((a) => a.dayOfWeek === day),
  }));
  return (
    <div className="rounded-2xl border bg-card p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        <CalendarClock className="size-4 text-muted-foreground" aria-hidden="true" />
        Working hours
      </h2>
      {p.availability.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">Working hours not set.</p>
      ) : (
        <dl className="mt-3 space-y-1.5 text-sm">
          {byDay.map((d) => (
            <div key={d.name} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">{d.name.slice(0, 3)}</dt>
              <dd className="text-right">
                {d.windows.length === 0 ? (
                  <span className="text-muted-foreground">Closed</span>
                ) : (
                  d.windows.map((w) => (
                    <span key={w.start} className="block whitespace-nowrap">
                      {formatTime(w.start)}–{formatTime(w.end)}
                    </span>
                  ))
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Times are in Nepal time.</p>
    </div>
  );
}

function AreasCard({ provider: p }: { provider: PublicProviderProfile }) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <h2 className="flex items-center gap-2 font-semibold">
        <MapPin className="size-4 text-muted-foreground" aria-hidden="true" />
        Service areas
      </h2>
      {p.serviceAreas.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">No service areas listed.</p>
      ) : (
        <ul className="mt-3 space-y-1 text-sm">
          {p.serviceAreas.map((a) => (
            <li key={a.id}>
              {a.name} <span className="text-muted-foreground">({a.district})</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

async function ReviewsSection({
  providerId,
  ratingAvg,
  ratingCount,
}: {
  providerId: string;
  ratingAvg: number | null;
  ratingCount: number;
}) {
  const { reviews, total } = await getProviderReviews(providerId);
  const fmt = new Intl.DateTimeFormat("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kathmandu",
  });
  return (
    <Section title="Reviews">
      <div className="mb-4">
        <RatingSummary avg={ratingAvg} count={ratingCount} />
      </div>
      {reviews.length === 0 ? (
        <EmptyState
          title="No reviews yet"
          description="Only customers with a completed booking can leave a review."
        />
      ) : (
        <ul className="space-y-4">
          {reviews.map((r) => (
            <li key={r.id} className="rounded-xl border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <StarRow rating={r.rating} />
                <span className="text-xs text-muted-foreground">
                  {fmt.format(new Date(r.createdAt))}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed">{r.body}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                {r.reviewerName}
                {r.serviceTitle ? ` · ${r.serviceTitle}` : ""} · Verified booking
              </p>
              {r.providerReply && (
                <div className="mt-3 rounded-lg bg-muted p-3 text-sm">
                  <p className="text-xs font-medium">Response from the professional</p>
                  <p className="mt-1 text-muted-foreground">{r.providerReply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {total > reviews.length && (
        <p className="mt-3 text-sm text-muted-foreground">
          Showing the {reviews.length} most recent of {total} reviews.
        </p>
      )}
    </Section>
  );
}

function ProviderJsonLd({ provider: p }: { provider: PublicProviderProfile }) {
  if (p.isDemo) return null;
  const data: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    name: p.publicName,
    url: `${publicEnv.NEXT_PUBLIC_SITE_URL}/providers/${p.slug}`,
    description: p.headline ?? undefined,
    areaServed: p.serviceAreas.map((a) => ({ "@type": "City", name: a.name })),
  };
  // Only real, moderated reviews contribute; omitted entirely when there are none.
  if (p.ratingCount > 0 && p.ratingAvg != null) {
    data.aggregateRating = {
      "@type": "AggregateRating",
      ratingValue: p.ratingAvg,
      reviewCount: p.ratingCount,
      bestRating: 5,
      worstRating: 1,
    };
  }
  return <JsonLd data={data} />;
}
