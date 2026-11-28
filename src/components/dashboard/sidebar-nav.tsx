"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import type { AdminGroupKey } from "@/config/navigation";
import type { Permission } from "@/lib/auth/permissions";
import { navGroupsFor, type DashboardArea } from "./areas";

export function SidebarNav({
  area,
  permissions,
}: {
  area: DashboardArea;
  permissions?: Permission[];
}) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const tGroup = useTranslations("nav.admin.groups");
  const { setOpenMobile } = useSidebar();
  const groups = navGroupsFor(area, permissions);

  return (
    <>
      {groups.map((group, index) => (
        <SidebarGroup key={group.groupKey ?? index}>
          {group.groupKey && (
            <SidebarGroupLabel>{tGroup(group.groupKey as AdminGroupKey)}</SidebarGroupLabel>
          )}
          <SidebarGroupContent>
            <SidebarMenu>
              {group.items.map((item) => {
                const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={active} tooltip={t(item.key)}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        onClick={() => setOpenMobile(false)}
                      >
                        {Icon && <Icon aria-hidden="true" />}
                        <span>{t(item.key)}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}
