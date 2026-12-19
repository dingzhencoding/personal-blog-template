import type { MetadataRoute } from "next";
import { listEntries } from "@/lib/content/db";
import { site } from "@/lib/site";

export const dynamic = "force-dynamic";

const staticPages = ["", "about/", "friends/", "tools/", "resume/", "moments/tech/", "moments/life/"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  let articles: Awaited<ReturnType<typeof listEntries>> = [];
  try { articles = await listEntries("article"); } catch { /* database unavailable: publish the static routes */ }
  return [
    ...staticPages.map((path) => ({ url: `${site.url}/${path}`, lastModified: now })),
    ...articles.map((entry) => ({
      url: `${site.url}/moments/tech/${entry.slug}/`,
      lastModified: new Date(entry.updatedAt),
    })),
  ];
}
