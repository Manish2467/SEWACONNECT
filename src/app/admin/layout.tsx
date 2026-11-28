import type { Metadata } from "next";

// Private area: never indexed (docs/SECURITY.md §3.10).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return children;
}
