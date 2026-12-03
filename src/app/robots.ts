import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

/**
 * Everything except the auth pages needs a login, so crawlers are pointed at those only.
 * Private areas are disallowed explicitly so they never show up in search results.
 */
export default function robots(): MetadataRoute.Robots {
  const production = process.env.VERCEL_ENV ? process.env.VERCEL_ENV === "production" : process.env.NODE_ENV === "production";
  return {
    rules: production
      ? [{ userAgent: "*", allow: ["/login", "/register", "/privacy", "/terms", "/opengraph-image", "/icon.svg"], disallow: ["/api/", "/admin", "/messages", "/onboarding", "/reset-password", "/settings", "/saved", "/memories"] }]
      : [{ userAgent: "*", disallow: "/" }], // preview deployments stay out of search engines
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
