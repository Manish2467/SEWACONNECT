import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { FaqList, type FaqItem } from "@/components/content/faq-list";
import { JsonLd } from "@/components/shared/json-ld";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description:
    "Answers about verification, booking requests, pricing, reviews and privacy on SewaConnect.",
  alternates: { canonical: "/faq" },
};

export default async function FaqPage() {
  const t = await getTranslations("faq");
  const items = t.raw("items") as FaqItem[];
  return (
    <div className="container-page max-w-3xl py-10 sm:py-16">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: items.map((i) => ({
            "@type": "Question",
            name: i.q,
            acceptedAnswer: { "@type": "Answer", text: i.a },
          })),
        }}
      />
      <h1 className="text-3xl font-semibold sm:text-4xl">{t("title")}</h1>
      <div className="mt-8">
        <FaqList items={items} />
      </div>
      <p className="mt-8 text-sm text-muted-foreground">
        Still have a question?{" "}
        <Link href="/contact" className="font-medium text-primary hover:underline">
          Contact us
        </Link>
        .
      </p>
    </div>
  );
}
