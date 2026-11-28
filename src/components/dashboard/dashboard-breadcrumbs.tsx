"use client";

import Link from "next/link";
import { Fragment } from "react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { adminNav } from "@/config/navigation";
import { navGroupsFor, type DashboardArea } from "./areas";

/**
 * Breadcrumbs derived from the URL: area → module → (detail).
 * Detail pages can override the last crumb later via a page-level header.
 */
export function DashboardBreadcrumbs({ area }: { area: DashboardArea }) {
  const pathname = usePathname();
  const t = useTranslations();
  // Labels only: admin crumbs use the full module list regardless of permissions.
  const allItems =
    area === "admin"
      ? adminNav.flatMap((g) => g.items)
      : navGroupsFor(area).flatMap((g) => g.items);
  const moduleItem = allItems.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`));
  const isDetail = moduleItem && pathname !== moduleItem.href;

  const crumbs: { label: string; href?: string }[] = [
    { label: t(`areas.${area}`), href: `/${area}/dashboard` },
  ];
  if (moduleItem && moduleItem.href !== `/${area}/dashboard`) {
    crumbs.push({
      label: t(`nav.${moduleItem.key}`),
      href: isDetail ? moduleItem.href : undefined,
    });
  }
  if (isDetail) crumbs.push({ label: decodeURIComponent(pathname.split("/").at(-1) ?? "") });

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          return (
            <Fragment key={`${crumb.label}-${index}`}>
              <BreadcrumbItem
                className={index === 0 && crumbs.length > 1 ? "hidden sm:inline-flex" : undefined}
              >
                {last || !crumb.href ? (
                  <BreadcrumbPage className="max-w-48 truncate">{crumb.label}</BreadcrumbPage>
                ) : (
                  <BreadcrumbLink asChild>
                    <Link href={crumb.href}>{crumb.label}</Link>
                  </BreadcrumbLink>
                )}
              </BreadcrumbItem>
              {!last && (
                <BreadcrumbSeparator className={index === 0 ? "hidden sm:block" : undefined} />
              )}
            </Fragment>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
