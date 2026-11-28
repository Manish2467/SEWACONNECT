import type { Metadata } from "next";
import { MarkdownPage } from "@/components/content/markdown-page";

export const metadata: Metadata = {
  title: "Provider guidelines",
  description: "Standards every SewaConnect service provider agrees to follow.",
  alternates: { canonical: "/provider-guidelines" },
};

export default function Page() {
  return <MarkdownPage name="provider-guidelines" title="Provider guidelines" />;
}
