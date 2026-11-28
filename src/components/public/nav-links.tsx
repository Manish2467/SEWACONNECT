"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { useTranslations } from "next-intl";
import { publicNav } from "@/config/navigation";
import { cn } from "@/lib/utils";

export function isActivePath(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Primary navigation. The active-link highlight depends on the URL, which is
 * request-time data; it streams in inside <Suspense> so the header itself can
 * be prerendered on every route (Cache Components).
 */
export function DesktopNavLinks() {
  return (
    <Suspense fallback={<DesktopLinks pathname={null} />}>
      <DesktopLinksWithPath />
    </Suspense>
  );
}

function DesktopLinksWithPath() {
  return <DesktopLinks pathname={usePathname()} />;
}

function DesktopLinks({ pathname }: { pathname: string | null }) {
  const t = useTranslations("nav");
  return (
    <ul className="hidden items-center gap-1 lg:flex">
      {publicNav.map((item) => {
        const active = isActivePath(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium transition-colors hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                active ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {t(item.key)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export function MobileNavLinks({ onNavigate }: { onNavigate: () => void }) {
  return (
    <Suspense fallback={<MobileLinks pathname={null} onNavigate={onNavigate} />}>
      <MobileLinksWithPath onNavigate={onNavigate} />
    </Suspense>
  );
}

function MobileLinksWithPath({ onNavigate }: { onNavigate: () => void }) {
  return <MobileLinks pathname={usePathname()} onNavigate={onNavigate} />;
}

function MobileLinks({
  pathname,
  onNavigate,
}: {
  pathname: string | null;
  onNavigate: () => void;
}) {
  const t = useTranslations("nav");
  return (
    <ul className="space-y-1">
      {publicNav.map((item) => {
        const active = isActivePath(pathname, item.href);
        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex h-11 items-center rounded-lg px-3 text-[0.95rem] font-medium",
                active ? "bg-primary-subtle text-primary" : "text-foreground hover:bg-muted",
              )}
            >
              {t(item.key)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
