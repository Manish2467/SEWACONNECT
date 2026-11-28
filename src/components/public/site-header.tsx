import { Suspense } from "react";
import { Logo } from "@/components/shared/logo";
import { DesktopAccount, DesktopSignedOut, MobileAccount, MobileSignedOut } from "./header-actions";
import { MobileNav } from "./mobile-nav";
import { DesktopNavLinks } from "./nav-links";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <nav
        className="container-page flex h-16 items-center justify-between gap-4"
        aria-label="Main"
      >
        <Logo />
        <DesktopNavLinks />
        <div className="flex items-center gap-2">
          <Suspense fallback={<DesktopSignedOut />}>
            <DesktopAccount />
          </Suspense>
          <MobileNav
            account={
              <Suspense fallback={<MobileSignedOut />}>
                <MobileAccount />
              </Suspense>
            }
          />
        </div>
      </nav>
    </header>
  );
}
