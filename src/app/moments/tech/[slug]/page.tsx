// Cascade order matters: the layout loads the shared theme, then the page
// theme and the site overrides load here.
import "@/app/globals.css";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/site";
import ContentSiteShell from "@/components/content/ContentSiteShell";
import ArticleReader from "@/components/content/ArticleReader";
import { getPublishedArticle } from "@/lib/content/db";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const article = await getPublishedArticle(slug);
  if (!article) return { title: "文章" };
  const path = `/moments/tech/${slug}/`;
  const description = article.summary || `技术学习记录：${article.title}`;
  return pageMetadata({ title: `${article.title} · 技术学习记录`, description, path, type: "article" });
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const article = await getPublishedArticle(slug);
  if (!article) notFound();
  return <ContentSiteShell path={`/moments/tech/${slug}/`}><ArticleReader entry={article} /></ContentSiteShell>;
}
