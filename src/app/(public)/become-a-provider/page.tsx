import type { Metadata } from "next";
import { MarkdownPage } from "@/components/content/markdown-page";

export const metadata: Metadata = {
  title: "Become a service provider",
  description:
    "Join SewaConnect to reach customers near you. Free to join; profiles go live after manual verification.",
  alternates: { canonical: "/become-a-provider" },
};

export default function Page() {
  return <MarkdownPage name="become-a-provider" title="Become a service provider" />;
}
