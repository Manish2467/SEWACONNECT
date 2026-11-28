import type { Metadata } from "next";
import { MarkdownPage } from "@/components/content/markdown-page";

export const metadata: Metadata = {
  title: "Customer guidelines",
  description: "What we expect from customers using SewaConnect.",
  alternates: { canonical: "/customer-guidelines" },
};

export default function Page() {
  return <MarkdownPage name="customer-guidelines" title="Customer guidelines" />;
}
