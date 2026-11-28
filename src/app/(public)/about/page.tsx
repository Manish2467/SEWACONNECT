import type { Metadata } from "next";
import { MarkdownPage } from "@/components/content/markdown-page";

export const metadata: Metadata = {
  title: "About SewaConnect",
  description: "How SewaConnect connects people in Nepal with verified local professionals.",
  alternates: { canonical: "/about" },
};

export default function Page() {
  return <MarkdownPage name="about" title="About SewaConnect" />;
}
