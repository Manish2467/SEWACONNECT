import Link from "next/link";
import { useTranslations } from "next-intl";
import { Logo } from "@/components/shared/logo";
import { footerNav } from "@/config/navigation";

export function SiteFooter({ year }: { year: number }) {
  const t = useTranslations();
  const tNav = useTranslations("nav");
  const tGroup = useTranslations("nav.footer");
  return (
    <footer className="border-t bg-secondary">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="max-w-xs">
          <Logo />
          <p className="mt-4 text-sm text-muted-foreground">{t("footer.blurb")}</p>
        </div>
        {footerNav.map((group) => (
          <div key={group.titleKey}>
            <h2 className="text-sm font-semibold">{tGroup(group.titleKey)}</h2>
            <ul className="mt-3 space-y-2">
              {group.items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                  >
                    {tNav(item.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t">
        <div className="container-page flex flex-col gap-2 py-6 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <p>{t("footer.rights", { year })}</p>
          <p className="max-w-xl sm:text-right">{t("footer.verificationNote")}</p>
        </div>
      </div>
    </footer>
  );
}
