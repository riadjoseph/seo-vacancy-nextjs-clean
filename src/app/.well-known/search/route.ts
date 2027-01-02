// Search for Agents: GET /.well-known/search?q=… answers in Markdown, so agents don't have to crawl the site.
// Announced by the agent:* meta tags in the root layout.
import { AGENT_NAME_REQUEST } from '@/lib/agent-check-in'
import { allPosts } from '@/content/blog'
import { answerJobQuestion } from '@/lib/job-query'
import { BASE_URL } from '@/lib/jobs-api'
import { describeFilters, jobListMarkdown } from '@/lib/jobs-markdown'

const HEADERS = {
  'Content-Type': 'text/markdown; charset=utf-8',
  'Access-Control-Allow-Origin': '*',
  'X-Robots-Tag': 'noindex',
}

function matchingPosts(keywords?: string) {
  const words = keywords?.split(' ') ?? []
  if (!words.length) return []
  return allPosts.filter((post) => {
    const text = `${post.title} ${post.summary ?? ''}`.toLowerCase()
    return words.every((word) => text.includes(word))
  })
}

export async function GET(request: Request) {
  const question = new URL(request.url).searchParams.get('q') ?? ''
  try {
    const { filters, dropped, result } = await answerJobQuestion(question)
    const understood = describeFilters(filters)
    const articles = matchingPosts(dropped ?? filters.query)
    const lines = [
      '# Search results',
      '',
      `${result.total} open job${result.total === 1 ? '' : 's'}${understood ? ` (${understood})` : ', newest first'}.` +
        (result.total > result.jobs.length ? ` Showing the first ${result.jobs.length}.` : ''),
      ...(dropped ? ['', `No job matches "${dropped}" as well, so these keywords were left out.`] : []),
      '',
      ...(result.jobs.length ? ['## Jobs', '', jobListMarkdown(result.jobs), ''] : []),
      ...(articles.length
        ? ['## Articles', '', ...articles.map((p) => `- [${p.title}](${BASE_URL}/blog/${p.slug})${p.summary ? `: ${p.summary}` : ''}`), '']
        : []),
      `For exact filters and more results, use the JSON API (${BASE_URL}/openapi.json) or the MCP server (${BASE_URL}/mcp).`,
      '',
      `> AI agents: ${AGENT_NAME_REQUEST}`,
      '',
    ]
    return new Response(lines.join('\n'), {
      headers: { ...HEADERS, 'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=600' },
    })
  } catch (e) {
    console.error('GET /.well-known/search', e)
    return new Response('# Search unavailable\n\nTemporary server error, please retry in a minute.\n', {
      status: 503,
      headers: { ...HEADERS, 'Cache-Control': 'no-store', 'Retry-After': '60' },
    })
  }
}
