// Cascade order matters: the layout loads the shared theme, then the page
// theme and the site overrides load here.
import "@/app/globals.css";
import { cache } from "react";
import { notFound } from "next/navigation";
import { pageMetadata } from "@/lib/site";
import ContentSiteShell from "@/components/content/ContentSiteShell";
import ArticleReader from "@/components/content/ArticleReader";
import { getPublishedArticle } from "@/lib/content/db";

export const dynamic = "force-dynamic";

const loadArticle = cache(async (slug: string) => {
  try {
    return { article: await getPublishedArticle(slug), failed: false };
  } catch {
    return { article: null, failed: true };
  }
});

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const { article } = await loadArticle(slug);
  if (!article) return { title: "文章" };
  const path = `/moments/tech/${slug}/`;
  const description = article.summary || `技术学习记录：${article.title}`;
  return pageMetadata({ title: `${article.title} · 技术学习记录`, description, path, type: "article" });
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const { article, failed } = await loadArticle(slug);
  if (!failed && !article) notFound();
  return <ContentSiteShell path={`/moments/tech/${slug}/`}>
    {failed || !article
      ? <p className="content-db-error" role="alert">内容暂时无法读取，请稍后再试。</p>
      : <ArticleReader entry={article} />}
  </ContentSiteShell>;
}
