import type { Metadata } from "next";
import { MarkdownPage } from "@/components/content/markdown-page";

export const metadata: Metadata = {
  title: "How it works",
  description:
    "How to find a professional, send a booking request and get the job done on SewaConnect.",
  alternates: { canonical: "/how-it-works" },
};

export default function Page() {
  return <MarkdownPage name="how-it-works" title="How it works" />;
}
