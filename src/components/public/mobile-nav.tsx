"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { publicNav } from "@/config/navigation";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { isActivePath } from "./nav-links";

export function MobileNav() {
  const t = useTranslations();
  const tNav = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("common.openMenu")}>
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full max-w-xs gap-0 p-0">
        <SheetHeader className="border-b p-4">
          <SheetTitle>{siteConfig.name}</SheetTitle>
          <SheetDescription className="sr-only">{siteConfig.tagline}</SheetDescription>
        </SheetHeader>
        <nav className="flex-1 overflow-y-auto p-2">
          <ul className="space-y-1">
            {publicNav.map((item) => {
              const active = isActivePath(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-11 items-center rounded-lg px-3 text-[0.95rem] font-medium",
                      active ? "bg-primary-subtle text-primary" : "text-foreground hover:bg-muted",
                    )}
                  >
                    {tNav(item.key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="grid gap-2 border-t p-4">
          <Button asChild variant="outline" size="lg">
            <Link href="/login" onClick={() => setOpen(false)}>
              {t("common.login")}
            </Link>
          </Button>
          <Button asChild size="lg">
            <Link href="/register" onClick={() => setOpen(false)}>
              {t("common.register")}
            </Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
