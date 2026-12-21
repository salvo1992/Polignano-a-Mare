import type { MetadataRoute } from "next"
import { publicPages, SITE_ORIGIN } from "../lib/seo"

export default function sitemap(): MetadataRoute.Sitemap {
  return Object.entries(publicPages).map(([path, { changeFrequency, priority }]) => ({
    url: `${SITE_ORIGIN}${path}`,
    changeFrequency,
    priority,
  }))
}
