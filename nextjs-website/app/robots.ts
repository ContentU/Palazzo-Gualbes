import type { MetadataRoute } from "next";
import { absoluteUrl, isPublicProduction } from "@/lib/seo";

export default async function robots(): Promise<MetadataRoute.Robots> {
  if (!(await isPublicProduction())) {
    return { rules: [{ userAgent: "*", disallow: "/" }] };
  }
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/studio/", "/api/"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: absoluteUrl("/"),
  };
}
