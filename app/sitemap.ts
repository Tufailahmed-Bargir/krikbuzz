import type { MetadataRoute } from "next";
import { site, indexable } from "@/lib/site";
export default function sitemap(): MetadataRoute.Sitemap {
  return indexable ? [{ url: site.href }] : [];
}
