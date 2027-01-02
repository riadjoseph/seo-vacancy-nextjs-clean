// Markdown versions of pages, for agents that send "Accept: text/markdown". The middleware rewrites the page's own
// address to this route and answers 404 when it is opened directly.
import { allPosts, findPostBySlug } from '@/content/blog'
import { AGENT_CHECK_IN_REQUEST } from '@/lib/agent-check-in'
import { BASE_URL, InvalidInputError, listCities, listTags, resolveTag, searchJobs } from '@/lib/jobs-api'
import { inline, jobListMarkdown } from '@/lib/jobs-markdown'
import type { SearchInput } from '@/lib/jobs-schema'
import { buildLlmsTxt } from '@/lib/llms'
import { DISCOVERY_LINKS } from '@/lib/markdown-pages'
import { parseTagFromSlug } from '@/utils/tagUtils'
import { GET as jobMarkdown } from '@/app/job/[slug]/job.md/route'

export const dynamic = 'force-dynamic'

const NOTE = ['', `> ${AGENT_CHECK_IN_REQUEST}`, '']
const MORE = [
  '',
  '## Search',
  '',
  `- One sentence in, Markdown out: ${BASE_URL}/.well-known/search?q=technical+seo+jobs+in+berlin`,
  `- JSON API: ${BASE_URL}/openapi.json`,
  `- MCP server: ${BASE_URL}/mcp`,
  `- How to connect an assistant: ${BASE_URL}/agents`,
  '',
]

function reply(body: string, { status = 200, canonical }: { status?: number; canonical?: string } = {}) {
  const links = [canonical && `<${BASE_URL}${canonical}>; rel="canonical"`, canonical === '/' && DISCOVERY_LINKS]
  const link = links.filter(Boolean).join(', ')
  return new Response(body, {
    status,
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      // Same address as the HTML page: caches must keep the two apart. The HTML isn't cached either
      Vary: 'Accept',
      'Cache-Control': 'private, no-store',
      ...(link && { Link: link }),
    },
  })
}

const notFound = () => reply('# Not found\n\nThis page does not exist or has been removed.\n', { status: 404 })

/** A page of jobs under its title, with a link to the next page */
async function jobList(title: string, intro: string, path: string, params: URLSearchParams, filters: SearchInput, size: number) {
  const page = Math.max(1, parseInt(params.get('page') || '1', 10) || 1)
  const result = await searchJobs({ ...filters, limit: size, offset: (page - 1) * size })
  const address = (n: number) => {
    const kept = new URLSearchParams(['q', 'city', 'tags'].flatMap((k) => (path === '/' && params.get(k) ? [[k, params.get(k)!]] : [])))
    if (n > 1) kept.set('page', String(n))
    return kept.size ? `${path}?${kept}` : path
  }
  const pages = Math.ceil(result.total / size)
  const lines = [
    `# ${title}`,
    '',
    intro,
    ...NOTE,
    `${result.total} open job${result.total === 1 ? '' : 's'}${pages > 1 || page > 1 ? `, page ${page} of ${pages}` : ''}.`,
    '',
    jobListMarkdown(result.jobs),
    ...(result.next_offset !== null ? ['', `Next page: ${BASE_URL}${address(page + 1)}`] : []),
  ]
  return { lines, canonical: address(page), page }
}

async function home(params: URLSearchParams) {
  const filters = { query: params.get('q') || undefined, city: params.get('city') || undefined, tag: params.get('tags') || undefined }
  const filtered = Object.values(filters).some(Boolean)
  const [list, cities, tags] = await Promise.all([
    jobList('SEO & GEO jobs in Europe', 'Hand-picked SEO, GEO/AEO, data and martech roles.', '/', params, filters, 24),
    filtered ? null : listCities(),
    filtered ? null : listTags(),
  ])
  const counted = (label: string, n: number, url: string) => `- [${inline(label)}](${url}): ${n}`
  if (cities && tags && list.page === 1)
    list.lines.push(
      '',
      '## Cities with the most jobs',
      '',
      ...cities.cities.slice(0, 12).map((c) => counted(c.city, c.active_jobs, c.url)),
      '',
      '## Specialisations',
      '',
      ...tags.tags.filter((t) => t.active_jobs).map((t) => counted(t.tag, t.active_jobs, t.url))
    )
  return reply([...list.lines, ...MORE].join('\n'), { canonical: list.canonical })
}

async function article(slug: string) {
  const post = findPostBySlug(slug)
  if (!post) return notFound()
  // The job lists under an article are an extra: the article is sent even if they can't be loaded
  const lists = await Promise.all(
    (post.modules ?? []).map(async ({ title, tag, city, limit }) => {
      const { jobs } = await searchJobs({ tag, city, limit }).catch(() => ({ jobs: [] }))
      return jobs.length ? ['', `## ${title ?? 'Jobs'}`, '', jobListMarkdown(jobs)] : []
    })
  )
  const lines = [`# ${post.title}`, '', `Published ${post.date.slice(0, 10)}`, '', post.content.trim(), ...lists.flat(), '']
  return reply(lines.join('\n'), { canonical: `/blog/${slug}` })
}

function decode(text: string): string | null {
  try {
    return decodeURIComponent(text)
  } catch {
    return null
  }
}

async function page(path: string[], params: URLSearchParams): Promise<Response> {
  const [section, a, b] = path
  if (!section) return home(params)
  if (section === 'agents') return reply(buildLlmsTxt(BASE_URL), { canonical: '/agents' })
  if (section === 'blog') {
    if (a) return article(a)
    const posts = allPosts.map((p) => `- [${p.title}](${BASE_URL}/blog/${p.slug})${p.summary ? `: ${p.summary}` : ''}`)
    return reply(['# Blog', '', ...posts, ''].join('\n'), { canonical: '/blog' })
  }
  if (section === 'job') {
    const res = await jobMarkdown(new Request(BASE_URL), { params: Promise.resolve({ slug: a }) })
    return reply(await res.text(), { status: res.status, canonical: res.ok ? `/job/${a}` : undefined })
  }
  const name = decode(b)
  if (!name) return notFound()
  const address = `/jobs/${a}/${encodeURIComponent(name)}`
  if (a === 'city') {
    const city = name.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase())
    const { lines, canonical } = await jobList(`SEO jobs in ${inline(city)}`, `SEO, GEO and organic-growth roles in ${inline(city)}.`, address, params, { city: name }, 25)
    return reply([...lines, ...MORE].join('\n'), { canonical })
  }
  // Like the HTML page: a word that isn't one of the specialisations is searched as a keyword
  const tag = parseTagFromSlug(name)
  const filters = resolveTag(name) ? { tag: name } : { query: tag }
  const { lines, canonical } = await jobList(`${inline(tag)} jobs`, `${inline(tag)} roles in Europe.`, address, params, filters, 25)
  return reply([...lines, ...MORE].join('\n'), { canonical })
}

export async function GET(request: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await params
  try {
    return await page(path, new URL(request.url).searchParams)
  } catch (e) {
    if (e instanceof InvalidInputError) return reply(`# Invalid request\n\n${inline(e.message)}\n`, { status: 400 })
    console.error(`GET /${path.join('/')} (Markdown)`, e)
    const res = reply('# Temporarily unavailable\n\nServer error, please retry in a minute.\n', { status: 503 })
    res.headers.set('Retry-After', '60')
    return res
  }
}
