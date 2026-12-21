// Cascade order matters: the layout loads the shared theme, then globals and
// the dedicated About stylesheet.
import "@/app/globals.css";
import "@/styles/about-page.css";
import AboutPage from "@/components/about/AboutPage";
import ContentSiteShell from "@/components/content/ContentSiteShell";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata({
  title: "关于",
  description: "代码修身论（健身、注意力、表达）——做一个身强体健、既懂业务又懂技术的 AI Agent 个人开发者。",
  path: "/about/",
  type: "profile",
});

export default function About() {
  return (
    <ContentSiteShell path="/about/">
      <AboutPage />
    </ContentSiteShell>
  );
}
