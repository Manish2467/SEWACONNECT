import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/shared/logo";
import { DesktopNavLinks } from "./nav-links";
import { MobileNav } from "./mobile-nav";

export function SiteHeader() {
  const t = useTranslations("common");
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <nav
        className="container-page flex h-16 items-center justify-between gap-4"
        aria-label="Main"
      >
        <Logo />
        <DesktopNavLinks />
        <div className="flex items-center gap-2">
          <Button asChild variant="ghost" className="hidden sm:inline-flex">
            <Link href="/login">{t("login")}</Link>
          </Button>
          <Button asChild className="hidden sm:inline-flex">
            <Link href="/register">{t("register")}</Link>
          </Button>
          <MobileNav />
        </div>
      </nav>
    </header>
  );
}
