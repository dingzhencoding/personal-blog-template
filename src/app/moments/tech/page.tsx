// Cascade order matters: the layout loads the shared theme, then the page
// theme and the site overrides load here.
import "@/app/globals.css";
import { pageMetadata } from "@/lib/site";
import ContentSiteShell from "@/components/content/ContentSiteShell";
import TechArchive from "@/components/content/TechArchive";
import { listEntries } from "@/lib/content/db";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "技术学习记录",
  description: "技术学习记录 · 后端、Agent 与工程实践的学习笔记归档。",
  path: "/moments/tech/",
});

export default async function TechPage() {
  let entries: Awaited<ReturnType<typeof listEntries>> = [];
  let failed = false;
  try { entries = await listEntries("article"); } catch { failed = true; }
  return <ContentSiteShell path="/moments/tech/">
    {failed
      ? <p className="content-db-error" role="alert">内容暂时无法读取，请稍后再试。</p>
      : <TechArchive entries={entries} />}
  </ContentSiteShell>;
}
