"use client";

import { useState } from "react";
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
import { siteConfig } from "@/config/site";
import { MobileNavLinks } from "./nav-links";

export function MobileNav({ account }: { account: React.ReactNode }) {
  const t = useTranslations("common");
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="lg:hidden" aria-label={t("openMenu")}>
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-full max-w-xs gap-0 p-0">
        <SheetHeader className="border-b p-4">
          <SheetTitle>{siteConfig.name}</SheetTitle>
          <SheetDescription className="sr-only">{siteConfig.tagline}</SheetDescription>
        </SheetHeader>
        <nav className="flex-1 overflow-y-auto p-2">
          <MobileNavLinks onNavigate={() => setOpen(false)} />
        </nav>
        <div className="grid gap-2 border-t p-4">{account}</div>
      </SheetContent>
    </Sheet>
  );
}
