// Which pages also exist as Markdown, and when to send it. Used by the middleware, so no heavy imports here.
// The Markdown itself is built by src/app/markdown/[[...path]]/route.ts.

const PAGES = /^\/(?:|agents|blog(?:\/[^/]+)?|job\/[^/]+|jobs\/(?:city|tag)\/[^/]+)$/

/** Where the agent-facing files are, for the Link header of the homepage (RFC 8288) */
export const DISCOVERY_LINKS = [
  '</.well-known/api-catalog>; rel="api-catalog"',
  '</.well-known/ai-catalog.json>; rel="ai-catalog"; type="application/ai-catalog+json"',
  '</openapi.json>; rel="service-desc"; type="application/json"',
  '</agents>; rel="service-doc"; type="text/html"',
].join(', ')

export function hasMarkdown(pathname: string): boolean {
  return PAGES.test(pathname)
}

/** The Markdown version can't show these, so they always get HTML */
export function needsHtml(pathname: string, params: URLSearchParams): boolean {
  return params.has('cache') || (pathname === '/' && (params.has('category') || params.getAll('tags').length > 1))
}

/**
 * True when the Accept header names text/markdown and doesn't prefer HTML. Browsers and search engines never name it.
 * A tie goes to Markdown: agents send "text/markdown, text/html, *\/*".
 */
export function prefersMarkdown(accept: string | null): boolean {
  if (!accept || !/text\/markdown/i.test(accept)) return false
  const q = new Map<string, number>()
  for (const part of accept.toLowerCase().split(',')) {
    const [type, ...params] = part.split(';').map((s) => s.trim())
    const weight = params.find((p) => p.startsWith('q='))
    const value = weight ? Number(weight.slice(2)) : 1
    q.set(type, Number.isFinite(value) ? value : 0)
  }
  const markdown = q.get('text/markdown') ?? 0
  const html = q.get('text/html') ?? q.get('text/*') ?? q.get('*/*') ?? 0
  return markdown > 0 && markdown >= html
}
