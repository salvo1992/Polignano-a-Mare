import type { MetadataRoute } from "next"
import { SITE_ORIGIN } from "../lib/seo"

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/rooms$"],
      // Login pages must remain crawlable for their noindex directive to be read.
      disallow: ["/api/", "/webhooks/", "/check-availability", "/prenota?"],
    },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  }
}
