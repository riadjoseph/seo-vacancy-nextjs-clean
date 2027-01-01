// Shared, read-only job data layer for agents: used by the MCP server (/mcp)
// and the public JSON API (/api/v1/*). Shapes live in ./jobs-schema.
import { createPublicClient } from '@/lib/supabase/public'
import type { Tables } from '@/lib/supabase/types'
import { createTagSlug } from '@/utils/tagUtils'
import {
  DEFAULT_LIMIT,
  MAX_LIMIT,
  TAGS,
  TAG_SLUGS,
  type JobDetail,
  type JobSummary,
  type SearchInput,
  type SearchResult,
  type Tag,
} from './jobs-schema'

export { MAX_LIMIT, TAGS } from './jobs-schema'

type Job = Tables<'jobs'>

export const BASE_URL = process.env.NEXTAUTH_URL || 'https://seo-vacancy.eu'
export const SITE_NAME = 'SEO & GEO Jobs Europe'

/** Bad input from the caller (maps to HTTP 400 / an MCP tool error). */
export class InvalidInputError extends Error {}

const LIST_COLUMNS =
  'slug, title, company_name, city, category, tags, created_at, expires_at, featured, teaser, job_url, salary_min, salary_max, salary_currency, hide_salary'

type ListRow = Pick<
  Job,
  | 'slug'
  | 'title'
  | 'company_name'
  | 'city'
  | 'category'
  | 'tags'
  | 'created_at'
  | 'expires_at'
  | 'featured'
  | 'teaser'
  | 'job_url'
  | 'salary_min'
  | 'salary_max'
  | 'salary_currency'
  | 'hide_salary'
>

/** Accepts a tag name ("Technical SEO") or slug ("technical-seo"). */
export function resolveTag(input: string): Tag | null {
  const needle = createTagSlug(input.trim())
  return TAGS.find((t) => createTagSlug(t) === needle) ?? null
}

/** Strip characters that have meaning in PostgREST filter syntax. */
/** Strip characters that would change a PostgREST .or() filter. */
export function sanitize(input: string): string {
  return input.replace(/[,()%*\\:"]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)
}

function activeFilter() {
  return `expires_at.is.null,expires_at.gte.${new Date().toISOString()}`
}

function isExpired(expiresAt: string | null): boolean {
  return !!expiresAt && new Date(expiresAt) < new Date()
}

function toSummary(row: ListRow): JobSummary {
  const slug = row.slug ?? ''
  const expired = isExpired(row.expires_at)
  const showSalary = row.hide_salary !== true && (row.salary_min != null || row.salary_max != null)
  return {
    slug,
    title: row.title,
    company: row.company_name,
    city: row.city,
    employment_type: row.category,
    tags: row.tags ?? [],
    posted_at: row.created_at,
    expires_at: row.expires_at,
    status: expired ? 'expired' : 'active',
    featured: row.featured === true,
    salary: showSalary
      ? { min: row.salary_min, max: row.salary_max, currency: row.salary_currency }
      : null,
    summary: row.teaser?.trim() || null,
    url: `${BASE_URL}/job/${slug}`,
    // job.md returns 404 for expired jobs, so don't hand out a dead link.
    markdown_url: expired ? null : `${BASE_URL}/job/${slug}/job.md`,
    apply_url: row.job_url,
  }
}

export async function searchJobs(params: SearchInput): Promise<SearchResult> {
  const limit = Math.min(Math.max(params.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT)
  const offset = Math.max(params.offset ?? 0, 0)

  let tag: Tag | null = null
  if (params.tag) {
    tag = resolveTag(params.tag)
    if (!tag) throw new InvalidInputError(`Unknown tag "${params.tag}". Valid tags: ${TAG_SLUGS.join(', ')}`)
  }

  const supabase = createPublicClient()
  let query = supabase.from('jobs').select(LIST_COLUMNS, { count: 'exact' }).not('slug', 'is', null)

  if (!params.include_expired) query = query.or(activeFilter())

  // Every word must match somewhere (AND across words, OR across fields).
  const words = params.query ? sanitize(params.query).split(' ').filter(Boolean).slice(0, 6) : []
  for (const w of words) {
    query = query.or(
      `title.ilike.%${w}%,company_name.ilike.%${w}%,description.ilike.%${w}%,city.ilike.%${w}%`
    )
  }

  const city = params.city ? sanitize(params.city) : ''
  if (city) query = query.ilike('city', city)
  if (tag) query = query.contains('tags', [tag])

  if (params.posted_within_days) {
    const since = new Date(Date.now() - params.posted_within_days * 86_400_000)
    query = query.gte('created_at', since.toISOString())
  }

  const { data, count, error } = await query
    .order('featured', { ascending: false })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

  // Past the last job the database answers with an error and no total: an empty page is the right answer
  if (error?.code === 'PGRST103' && offset > 0) {
    const { total } = await searchJobs({ ...params, offset: 0, limit: 1 })
    return { total, offset, limit, next_offset: null, jobs: [] }
  }
  if (error) throw new Error(`Job search failed: ${error.message}`)

  const jobs = (data as ListRow[]).map(toSummary)
  const total = count ?? jobs.length
  return {
    total,
    offset,
    limit,
    next_offset: offset + jobs.length < total ? offset + jobs.length : null,
    jobs,
  }
}

/** Returns null when no job has this slug; throws on database errors. */
export async function getJob(slug: string): Promise<JobDetail | null> {
  const supabase = createPublicClient()
  const { data, error } = await supabase.from('jobs').select('*').eq('slug', slug).maybeSingle()
  if (error) throw new Error(`Job lookup failed: ${error.message}`)
  if (!data) return null
  return {
    ...toSummary(data),
    description: data.description?.trim() || null,
    company_info: data.company_info?.trim() || null,
    faq: data.faq?.trim() || null,
  }
}

function formatCityLabel(city: string): string {
  return city
    .split(' ')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase())
    .join(' ')
}

/** Cities with active jobs, most jobs first. */
export async function listCities() {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .from('jobs')
    .select('city')
    .not('city', 'is', null)
    .not('slug', 'is', null)
    .or(activeFilter())
  if (error) throw new Error(`City list failed: ${error.message}`)

  const counts = new Map<string, { city: string; active_jobs: number }>()
  for (const row of data ?? []) {
    const raw = row.city?.trim()
    if (!raw) continue
    const key = raw.toLowerCase()
    const entry = counts.get(key) ?? { city: formatCityLabel(raw), active_jobs: 0 }
    entry.active_jobs += 1
    counts.set(key, entry)
  }
  const cities = Array.from(counts.entries())
    .map(([key, v]) => ({ ...v, url: `${BASE_URL}/jobs/city/${encodeURIComponent(key)}` }))
    .sort((a, b) => b.active_jobs - a.active_jobs)
  return { cities }
}

/** All specialisation tags with their active job counts. */
export async function listTags() {
  const supabase = createPublicClient()
  const { data, error } = await supabase.from('jobs').select('tags').not('slug', 'is', null).or(activeFilter())
  if (error) throw new Error(`Tag list failed: ${error.message}`)

  const counts = new Map<string, number>(TAGS.map((t) => [t, 0]))
  for (const row of data ?? []) {
    for (const t of row.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  const tags = TAGS.map((tag) => ({
    tag,
    slug: createTagSlug(tag),
    active_jobs: counts.get(tag) ?? 0,
    url: `${BASE_URL}/jobs/tag/${createTagSlug(tag)}`,
  }))
  return { tags }
}
