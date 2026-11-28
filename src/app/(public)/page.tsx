import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  Eye,
  LifeBuoy,
  MapPin,
  MessageSquareText,
  Search,
  ShieldCheck,
  Star,
  UserRoundCheck,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { FaqList, type FaqItem } from "@/components/content/faq-list";
import { CategoryCard } from "@/components/discovery/category-card";
import { ProviderGrid } from "@/components/discovery/provider-card";
import { SearchBar } from "@/components/discovery/search-bar";
import type { CredentialType } from "@/lib/domain/status";
import {
  getFeaturedProviders,
  getPopularLocations,
  getPublicCategories,
  searchProviders,
} from "@/server/data/providers";

/*
 * Homepage. Every dynamic section is read from the database and hidden when
 * there is nothing real to show (no placeholder providers, ratings or
 * testimonials). Testimonials are intentionally absent until genuine ones exist.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <PopularCategories />
      <ProviderShowcase />
      <HowItWorks />
      <WhySewaConnect />
      <PopularLocationsSection />
      <ProviderCta />
      <HomeFaq />
    </>
  );
}

async function PopularCategories() {
  const categories = await getPublicCategories();
  if (categories.length === 0) return null;
  return (
    <section className="container-page py-16 sm:py-20" aria-labelledby="categories-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading
          id="categories-title"
          title="Popular services"
          subtitle="Browse by the kind of help you need."
        />
        <Button asChild variant="outline">
          <Link href="/services">All services</Link>
        </Button>
      </div>
      <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-4">
        {categories.slice(0, 12).map((c) => (
          <li key={c.slug}>
            <CategoryCard category={c} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Featured professionals when admins have featured any; otherwise recently approved ones. */
async function ProviderShowcase() {
  const featured = await getFeaturedProviders(6);
  const providers = featured.length
    ? featured
    : (await searchProviders({ sort: "newest", verified: false }, 6)).providers;
  if (providers.length === 0) return null;
  return (
    <section className="border-y bg-secondary" aria-labelledby="showcase-title">
      <div className="container-page py-16 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <SectionHeading
            id="showcase-title"
            title={featured.length ? "Featured professionals" : "Recently added professionals"}
            subtitle="Every professional listed here has been approved by our team."
          />
          <Button asChild variant="outline">
            <Link href="/search">Find professionals</Link>
          </Button>
        </div>
        <div className="mt-10">
          <ProviderGrid providers={providers} />
        </div>
      </div>
    </section>
  );
}

async function PopularLocationsSection() {
  const locations = await getPopularLocations(8);
  if (locations.length === 0) return null;
  return (
    <section className="container-page py-16 sm:py-20" aria-labelledby="locations-title">
      <SectionHeading
        id="locations-title"
        title="Popular locations"
        subtitle="Districts with the most professionals on SewaConnect."
      />
      <ul className="mt-8 flex flex-wrap gap-2">
        {locations.map((l) => (
          <li key={l.districtId}>
            <Link
              href={`/search?district=${l.districtId}`}
              className="inline-flex items-center gap-2 rounded-full border bg-card px-4 py-2 text-sm transition-colors hover:border-primary/40 hover:bg-primary-subtle/40"
            >
              <MapPin className="size-4 text-primary" aria-hidden="true" />
              <span className="font-medium">{l.name}</span>
              <span className="text-muted-foreground">{l.providerCount}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function HomeFaq() {
  const t = useTranslations("faq");
  const items = (t.raw("items") as FaqItem[]).slice(0, 5);
  return (
    <section className="container-page pb-16 sm:pb-24" aria-labelledby="faq-title">
      <div className="grid gap-8 lg:grid-cols-[1fr_2fr]">
        <div>
          <SectionHeading
            id="faq-title"
            title="Questions, answered"
            subtitle="What to expect when you use SewaConnect."
          />
          <Button asChild variant="link" className="mt-2 h-auto px-0">
            <Link href="/faq">
              All questions
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        </div>
        <FaqList items={items} />
      </div>
    </section>
  );
}

function Hero() {
  const t = useTranslations("home");
  return (
    <section className="relative overflow-hidden border-b bg-secondary">
      <div className="container-page grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full bg-background px-3 py-1 text-xs font-medium text-muted-foreground ring-1 ring-border">
            <MapPin className="size-3.5 text-primary" aria-hidden="true" />
            {t("heroEyebrow")}
          </p>
          <h1 className="mt-5 text-4xl leading-[1.08] font-semibold sm:text-5xl lg:text-[3.4rem]">
            {t("heroTitle")}
          </h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">{t("heroSubtitle")}</p>

          <SearchBar className="mt-8 shadow-md" size="lg" />

          <div className="mt-6">
            <Button asChild variant="link" className="h-auto px-0">
              <Link href="/become-a-provider">
                {t("becomeProviderCta")}
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>

        <BadgeExplainer />
      </div>
    </section>
  );
}

/** Explains what each verification badge means. Contains no provider data. */
function BadgeExplainer() {
  const t = useTranslations();
  const scopes: CredentialType[] = ["IDENTITY", "QUALIFICATION", "ADDRESS", "REFERENCE"];
  return (
    <aside className="hidden rounded-2xl bg-background p-6 shadow-sm ring-1 ring-border lg:block">
      <div className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-primary-subtle">
          <ShieldCheck className="size-5 text-primary" aria-hidden="true" />
        </span>
        <div>
          <p className="font-semibold">{t("home.why1Title")}</p>
          <p className="text-sm text-muted-foreground">{t("home.why2Title")}</p>
        </div>
      </div>
      <ul className="mt-5 space-y-2.5">
        {scopes.map((scope) => (
          <li key={scope} className="flex items-center gap-2.5 text-sm">
            <BadgeCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
            {t(`verificationBadge.${scope}`)}
          </li>
        ))}
      </ul>
      <p className="mt-5 border-t pt-4 text-xs leading-relaxed text-muted-foreground">
        {t("verificationBadge.disclaimer")}
      </p>
    </aside>
  );
}

function HowItWorks() {
  const t = useTranslations("home");
  const steps = [
    { icon: Search, title: t("step1Title"), body: t("step1Body") },
    { icon: UserRoundCheck, title: t("step2Title"), body: t("step2Body") },
    { icon: CalendarCheck, title: t("step3Title"), body: t("step3Body") },
  ];
  return (
    <section className="container-page py-16 sm:py-24" aria-labelledby="how-title">
      <SectionHeading id="how-title" title={t("howTitle")} subtitle={t("howSubtitle")} />
      <ol className="mt-10 grid gap-6 md:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="relative rounded-2xl border bg-card p-6">
            <span className="absolute top-6 right-6 font-mono text-xs text-muted-foreground">
              0{index + 1}
            </span>
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary-subtle">
              <step.icon className="size-5 text-primary" aria-hidden="true" />
            </span>
            <h3 className="mt-5 text-lg font-semibold">{step.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function WhySewaConnect() {
  const t = useTranslations("home");
  const items = [
    { icon: ShieldCheck, title: t("why1Title"), body: t("why1Body") },
    { icon: Eye, title: t("why2Title"), body: t("why2Body") },
    { icon: Star, title: t("why3Title"), body: t("why3Body") },
    { icon: MessageSquareText, title: t("why4Title"), body: t("why4Body") },
    { icon: MapPin, title: t("why5Title"), body: t("why5Body") },
    { icon: LifeBuoy, title: t("why6Title"), body: t("why6Body") },
  ];
  return (
    <section className="border-y bg-secondary" aria-labelledby="why-title">
      <div className="container-page py-16 sm:py-24">
        <SectionHeading id="why-title" title={t("whyTitle")} subtitle={t("whySubtitle")} />
        <ul className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <li key={item.title} className="flex gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-background ring-1 ring-border">
                <item.icon className="size-5 text-primary" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ProviderCta() {
  const t = useTranslations("home");
  return (
    <section className="container-page py-16 sm:py-24">
      <div className="flex flex-col items-start gap-6 rounded-3xl bg-primary px-6 py-10 text-primary-foreground sm:px-10 md:flex-row md:items-center md:justify-between">
        <div className="max-w-xl">
          <h2 className="text-2xl font-semibold sm:text-3xl">{t("providerCtaTitle")}</h2>
          <p className="mt-3 text-primary-foreground/80">{t("providerCtaBody")}</p>
        </div>
        <Button asChild size="lg" variant="secondary" className="shrink-0">
          <Link href="/become-a-provider">
            {t("providerCtaButton")}
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );
}

function SectionHeading({ id, title, subtitle }: { id: string; title: string; subtitle: string }) {
  return (
    <div className="max-w-2xl">
      <h2 id={id} className="text-3xl font-semibold sm:text-[2.1rem]">
        {title}
      </h2>
      <p className="mt-3 text-muted-foreground">{subtitle}</p>
    </div>
  );
}
