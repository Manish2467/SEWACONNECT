import type { MetadataRoute } from "next";
import { publicEnv } from "@/config/env";

/** Private areas are never crawled (SECURITY.md §3.10). Note "/provider/" ≠ "/providers/". */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/customer",
        "/provider/",
        "/api/",
        "/auth/",
        "/dev/",
        "/account-status",
        "/search",
        "/login",
        "/register",
        "/forgot-password",
        "/reset-password",
        "/verify-email",
        "/*/request",
      ],
    },
    sitemap: `${publicEnv.NEXT_PUBLIC_SITE_URL}/sitemap.xml`,
  };
}
