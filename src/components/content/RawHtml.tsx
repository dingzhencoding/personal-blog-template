/**
 * Server-renders a large static HTML fragment captured from the original theme.
 *
 * The site runs as a server-rendered Next.js app, so the markup is inlined into
 * the response. React does not compare innerHTML while hydrating, and the site
 * only uses full page loads (no client-side route transitions), so the inline
 * fragment stays as-is on the client.
 */
export default function RawHtml({ id, html, className, domId }: { id: string; html: string; className?: string; domId?: string }) {
  if (!/^[\w-]+$/.test(id)) throw new Error(`Invalid raw HTML id: ${id}`);
  return <div id={domId} className={className} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: html }} />;
}
