import type { Metadata } from "next";
import { MarkdownPage } from "@/components/content/markdown-page";

export const metadata: Metadata = {
  title: "Terms and conditions",
  description: "The terms that govern use of SewaConnect.",
  alternates: { canonical: "/terms-and-conditions" },
};

export default function Page() {
  return <MarkdownPage name="terms-and-conditions" title="Terms and conditions" draftNotice />;
}
