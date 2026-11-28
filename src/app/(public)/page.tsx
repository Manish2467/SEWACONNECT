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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CredentialType } from "@/lib/domain/status";

/*
 * Phase 1 homepage: static, truthful content only.
 * Database-driven sections (categories, featured and recent providers,
 * popular locations, FAQ) are added in Phase 3.
 */
export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <WhySewaConnect />
      <ProviderCta />
    </>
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

          <form
            action="/search"
            method="get"
            role="search"
            className="mt-8 grid gap-2 rounded-2xl bg-background p-2 shadow-md ring-1 ring-border sm:grid-cols-[1.3fr_1fr_auto]"
          >
            <div className="relative">
              <Label htmlFor="hero-q" className="sr-only">
                {t("searchServiceLabel")}
              </Label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="hero-q"
                name="q"
                placeholder={t("searchServicePlaceholder")}
                className="h-12 border-0 pl-9 shadow-none focus-visible:ring-0 md:text-base"
                autoComplete="off"
                maxLength={100}
              />
            </div>
            <div className="relative sm:border-l">
              <Label htmlFor="hero-location" className="sr-only">
                {t("searchLocationLabel")}
              </Label>
              <MapPin
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="hero-location"
                name="location"
                placeholder={t("searchLocationPlaceholder")}
                className="h-12 border-0 pl-9 shadow-none focus-visible:ring-0 md:text-base"
                autoComplete="off"
                maxLength={100}
              />
            </div>
            <Button type="submit" size="lg" className="h-12 px-6">
              {t("searchButton")}
            </Button>
          </form>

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
