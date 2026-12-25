import type { MetadataRoute } from "next";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://127.0.0.1:4400";

export default function sitemap(): MetadataRoute.Sitemap {
  return ["/", "/portfoy", "/butce", "/kumbara", "/analiz", "/islemler"].map((path) => ({
    url: `${SITE_URL}${path}`,
    lastModified: new Date(),
  }));
}
