import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/shared/logo";

export const metadata: Metadata = { robots: { index: false, follow: true } };

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-secondary">
      <header className="container-page flex h-16 items-center">
        <Logo />
      </header>
      <main id="main" className="flex flex-1 items-start justify-center px-4 pt-6 pb-16 sm:pt-12">
        {children}
      </main>
      <footer className="container-page flex flex-wrap justify-center gap-x-6 gap-y-2 py-6 text-xs text-muted-foreground">
        <Link href="/terms-and-conditions" className="hover:text-foreground">
          Terms
        </Link>
        <Link href="/privacy-policy" className="hover:text-foreground">
          Privacy
        </Link>
        <Link href="/contact" className="hover:text-foreground">
          Help
        </Link>
      </footer>
    </div>
  );
}
