import {
  BadgeCheck,
  BarChart3,
  Bell,
  CalendarClock,
  CalendarDays,
  ClipboardList,
  CreditCard,
  FileClock,
  FolderTree,
  LayoutDashboard,
  type LucideIcon,
  MapPin,
  Megaphone,
  MessageSquareWarning,
  Settings,
  ShieldCheck,
  Star,
  User,
  UserCog,
  Users,
  Wrench,
} from "lucide-react";
import type { Permission } from "@/lib/auth/permissions";
import type messages from "@/messages/en.json";

type NavMessages = (typeof messages)["nav"];
/** Leaf (string) keys of the "nav" namespace; typos fail type-checking. */
export type NavKey = {
  [K in keyof NavMessages]: NavMessages[K] extends string ? K : never;
}[keyof NavMessages];
export type FooterGroupKey = keyof NavMessages["footer"];
export type AdminGroupKey = keyof NavMessages["admin"]["groups"];

export type NavItem = {
  /** Translation key under the "nav" namespace in src/messages/<locale>.json */
  key: NavKey;
  href: string;
  icon?: LucideIcon;
};

export type AdminNavItem = NavItem & {
  icon: LucideIcon;
  /** Permission required to see (and use) this module. Enforced again on the server. */
  permission: Permission;
};

export const publicNav: NavItem[] = [
  { key: "home", href: "/" },
  { key: "services", href: "/services" },
  { key: "findProfessionals", href: "/search" },
  { key: "howItWorks", href: "/how-it-works" },
  { key: "becomeProvider", href: "/become-a-provider" },
];

export const footerNav: { titleKey: FooterGroupKey; items: NavItem[] }[] = [
  {
    titleKey: "discover",
    items: [
      { key: "services", href: "/services" },
      { key: "findProfessionals", href: "/search" },
      { key: "howItWorks", href: "/how-it-works" },
    ],
  },
  {
    titleKey: "providers",
    items: [
      { key: "becomeProvider", href: "/become-a-provider" },
      { key: "providerGuidelines", href: "/provider-guidelines" },
    ],
  },
  {
    titleKey: "company",
    items: [
      { key: "about", href: "/about" },
      { key: "contact", href: "/contact" },
      { key: "faq", href: "/faq" },
    ],
  },
  {
    titleKey: "legal",
    items: [
      { key: "terms", href: "/terms-and-conditions" },
      { key: "privacy", href: "/privacy-policy" },
      { key: "customerGuidelines", href: "/customer-guidelines" },
    ],
  },
];

export const customerNav: NavItem[] = [
  { key: "dashboard", href: "/customer/dashboard", icon: LayoutDashboard },
  { key: "myBookings", href: "/customer/bookings", icon: CalendarDays },
  { key: "complaints", href: "/customer/complaints", icon: MessageSquareWarning },
  { key: "notifications", href: "/customer/notifications", icon: Bell },
  { key: "profile", href: "/customer/profile", icon: User },
];

export const providerNav: NavItem[] = [
  { key: "dashboard", href: "/provider/dashboard", icon: LayoutDashboard },
  { key: "bookingRequests", href: "/provider/bookings", icon: CalendarDays },
  { key: "myServices", href: "/provider/services", icon: Wrench },
  { key: "availability", href: "/provider/availability", icon: CalendarClock },
  { key: "verification", href: "/provider/verification", icon: BadgeCheck },
  { key: "reviews", href: "/provider/reviews", icon: Star },
  { key: "notifications", href: "/provider/notifications", icon: Bell },
  { key: "settings", href: "/provider/settings", icon: Settings },
];

/** The 17 admin modules, in sidebar order (master prompt §10.1). */
export const adminNav: { groupKey: AdminGroupKey; items: AdminNavItem[] }[] = [
  {
    groupKey: "overview",
    items: [
      {
        key: "dashboard",
        href: "/admin/dashboard",
        icon: LayoutDashboard,
        permission: "dashboard.read",
      },
    ],
  },
  {
    groupKey: "people",
    items: [
      { key: "customers", href: "/admin/customers", icon: Users, permission: "customers.read" },
      { key: "providers", href: "/admin/providers", icon: Wrench, permission: "providers.read" },
      {
        key: "verifications",
        href: "/admin/verifications",
        icon: ShieldCheck,
        permission: "verification.review",
      },
    ],
  },
  {
    groupKey: "catalogue",
    items: [
      {
        key: "categories",
        href: "/admin/categories",
        icon: FolderTree,
        permission: "categories.manage",
      },
      {
        key: "services",
        href: "/admin/services",
        icon: ClipboardList,
        permission: "services.manage",
      },
      { key: "locations", href: "/admin/locations", icon: MapPin, permission: "locations.manage" },
    ],
  },
  {
    groupKey: "operations",
    items: [
      { key: "bookings", href: "/admin/bookings", icon: CalendarDays, permission: "bookings.read" },
      { key: "reviews", href: "/admin/reviews", icon: Star, permission: "reviews.manage" },
      {
        key: "complaints",
        href: "/admin/complaints",
        icon: MessageSquareWarning,
        permission: "complaints.manage",
      },
      { key: "payments", href: "/admin/payments", icon: CreditCard, permission: "payments.read" },
    ],
  },
  {
    groupKey: "growth",
    items: [
      {
        key: "promotions",
        href: "/admin/promotions",
        icon: Megaphone,
        permission: "promotions.manage",
      },
      {
        key: "notifications",
        href: "/admin/notifications",
        icon: Bell,
        permission: "notifications.manage",
      },
      { key: "reports", href: "/admin/reports", icon: BarChart3, permission: "reports.read" },
    ],
  },
  {
    groupKey: "system",
    items: [
      { key: "adminUsers", href: "/admin/admin-users", icon: UserCog, permission: "admins.manage" },
      {
        key: "auditLogs",
        href: "/admin/audit-logs",
        icon: FileClock,
        permission: "audit_logs.read",
      },
      { key: "settings", href: "/admin/settings", icon: Settings, permission: "settings.manage" },
    ],
  },
];
