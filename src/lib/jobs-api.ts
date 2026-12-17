// Shared, read-only job data layer for agents: used by the MCP server (/mcp)
// and the public JSON API (/api/v1/*).
import { createPublicClient } from '@/lib/supabase/public'
import type { Database, Tables } from '@/lib/supabase/types'
import { createTagSlug } from '@/utils/tagUtils'

type Job = Tables<'jobs'>
export type Tag = Database['public']['Enums']['seo_specialization']

export const BASE_URL = process.env.NEXTAUTH_URL || 'https://seo-vacancy.eu'

export const TAGS: Tag[] = [
  'Technical SEO',
  'Content SEO',
  'Local SEO',
  'E-commerce SEO',
  'International SEO',
  'Enterprise SEO',
  'Link Building',
  'SEO Strategy & Management',
  'Analytics & Data SEO',
]

export const MAX_LIMIT = 50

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

export interface JobSummary {
  slug: string
  title: string
  company: string
  city: string | null
  employment_type: string
  tags: string[]
  posted_at: string | null
  expires_at: string | null
  status: 'active' | 'expired'
  featured: boolean
  salary: { min: number | null; max: number | null; currency: string | null } | null
  summary: string | null
  url: string
  markdown_url: string
  apply_url: string
}

export interface JobDetail extends JobSummary {
  description: string | null
  company_info: string | null
  faq: string | null
}

export interface SearchParams {
  q?: string
  city?: string
  tag?: string
  posted_within_days?: number
  include_expired?: boolean
  limit?: number
  offset?: number
}

/** Accepts a tag name ("Technical SEO") or slug ("technical-seo"). */
export function resolveTag(input: string): Tag | null {
  const needle = createTagSlug(input.trim())
  return TAGS.find((t) => createTagSlug(t) === needle) ?? null
}

/** Strip characters that have meaning in PostgREST filter syntax. */
function sanitize(input: string): string {
  return input.replace(/[,()%*\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100)
}

function isExpired(expiresAt: string | null): boolean {
  return !!expiresAt && new Date(expiresAt) < new Date()
}

function toSummary(row: ListRow): JobSummary {
  const slug = row.slug ?? ''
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
    status: isExpired(row.expires_at) ? 'expired' : 'active',
    featured: row.featured === true,
    salary: showSalary
      ? { min: row.salary_min, max: row.salary_max, currency: row.salary_currency }
      : null,
    summary: row.teaser?.trim() || null,
    url: `${BASE_URL}/job/${slug}`,
    markdown_url: `${BASE_URL}/job/${slug}/job.md`,
    apply_url: row.job_url,
  }
}

export async function searchJobs(params: SearchParams) {
  const limit = Math.min(Math.max(params.limit ?? 20, 1), MAX_LIMIT)
  const offset = Math.max(params.offset ?? 0, 0)
  const supabase = createPublicClient()

  let query = supabase
    .from('jobs')
    .select(LIST_COLUMNS, { count: 'exact' })
    .not('slug', 'is', null)

  if (!params.include_expired) {
    query = query.or(`expires_at.is.null,expires_at.gte.${new Date().toISOString()}`)
  }

  const q = params.q ? sanitize(params.q) : ''
  if (q) {
    query = query.or(
      `title.ilike.%${q}%,company_name.ilike.%${q}%,description.ilike.%${q}%,city.ilike.%${q}%`
    )
  }

  const city = params.city ? sanitize(params.city) : ''
  if (city) query = query.ilike('city', city)

  if (params.tag) {
    const tag = resolveTag(params.tag)
    if (!tag) {
      throw new Error(`Unknown tag "${params.tag}". Valid tags: ${TAGS.join(', ')}`)
    }
    query = query.contains('tags', [tag])
  }

  if (params.posted_within_days && params.posted_within_days > 0) {
    const since = new Date(Date.now() - params.posted_within_days * 86_400_000)
    query = query.gte('created_at', since.toISOString())
  }

  const { data, count, error } = await query
    .order('featured', { ascending: false })
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1)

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

export async function getJob(slug: string): Promise<JobDetail | null> {
  const supabase = createPublicClient()
  const { data, error } = await supabase.from('jobs').select('*').eq('slug', slug).maybeSingle()
  if (error || !data) return null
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
    .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString()}`)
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
  return Array.from(counts.entries())
    .map(([key, v]) => ({ ...v, url: `${BASE_URL}/jobs/city/${encodeURIComponent(key)}` }))
    .sort((a, b) => b.active_jobs - a.active_jobs)
}

/** All specialisation tags with their active job counts. */
export async function listTags() {
  const supabase = createPublicClient()
  const { data, error } = await supabase
    .from('jobs')
    .select('tags')
    .or(`expires_at.is.null,expires_at.gte.${new Date().toISOString()}`)
  if (error) throw new Error(`Tag list failed: ${error.message}`)

  const counts = new Map<string, number>(TAGS.map((t) => [t, 0]))
  for (const row of data ?? []) {
    for (const t of row.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1)
  }
  return TAGS.map((tag) => ({
    tag,
    slug: createTagSlug(tag),
    active_jobs: counts.get(tag) ?? 0,
    url: `${BASE_URL}/jobs/tag/${createTagSlug(tag)}`,
  }))
}
