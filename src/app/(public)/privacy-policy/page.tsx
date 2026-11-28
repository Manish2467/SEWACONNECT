import type { Metadata } from "next";
import { MarkdownPage } from "@/components/content/markdown-page";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What personal information SewaConnect collects, why, and your choices.",
  alternates: { canonical: "/privacy-policy" },
};

export default function Page() {
  return <MarkdownPage name="privacy-policy" title="Privacy policy" draftNotice />;
}
