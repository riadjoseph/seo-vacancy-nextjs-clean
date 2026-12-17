// Single source of truth for agent-facing data shapes and input validation.
// Used by the MCP server (input + output schemas), the JSON API (validation)
// and /openapi.json (converted with z.toJSONSchema).
import { z } from 'zod'
import { createTagSlug } from '@/utils/tagUtils'
import type { Database } from '@/lib/supabase/types'

export type Tag = Database['public']['Enums']['seo_specialization']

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
export const TAG_SLUGS = TAGS.map(createTagSlug)
export const EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME', 'CONTRACTOR', 'TEMPORARY', 'INTERN', 'VOLUNTEER']
export const MAX_LIMIT = 50
export const DEFAULT_LIMIT = 20

// ---------- Input ----------

export const searchInputSchema = z.object({
  query: z
    .string()
    .max(100)
    .optional()
    .describe(
      'Free-text keywords. Every word must appear in the title, company, description or city (any order). ' +
        'Use for job titles, companies or skills like "manager", "GEO", "Shopify". ' +
        'For specialisations prefer the tag filter, and for locations prefer the city filter.'
    ),
  city: z.string().max(100).optional().describe('City name, case-insensitive, e.g. "Berlin". See list_cities.'),
  tag: z
    .string()
    .optional()
    .describe(`Specialisation, by name or slug. One of: ${TAG_SLUGS.join(', ')}. See list_tags.`),
  posted_within_days: z.number().int().min(1).max(365).optional().describe('Only jobs posted within the last N days (1–365).'),
  include_expired: z
    .boolean()
    .optional()
    .describe('Also return expired listings, e.g. for market or salary research. Default false.'),
  limit: z.number().int().min(1).max(MAX_LIMIT).optional().describe(`Results per page, 1–${MAX_LIMIT}. Default ${DEFAULT_LIMIT}.`),
  offset: z.number().int().min(0).optional().describe('Pagination offset; pass next_offset from the previous result.'),
})
export type SearchInput = z.infer<typeof searchInputSchema>

// ---------- Output ----------

const salarySchema = z
  .object({
    min: z.number().nullable(),
    max: z.number().nullable(),
    currency: z.string().nullable(),
  })
  .nullable()
  .describe('Published salary range, or null when not disclosed.')

export const jobSummarySchema = z.object({
  slug: z.string().describe('Stable identifier; pass to get_job.'),
  title: z.string(),
  company: z.string(),
  city: z.string().nullable(),
  employment_type: z.string().describe(`Usually one of: ${EMPLOYMENT_TYPES.join(', ')}.`),
  tags: z.array(z.string()).describe('Specialisation tags.'),
  posted_at: z.string().nullable().describe('ISO 8601 timestamp.'),
  expires_at: z.string().nullable().describe('ISO 8601 timestamp.'),
  status: z.enum(['active', 'expired']),
  featured: z.boolean(),
  salary: salarySchema,
  summary: z.string().nullable().describe('Editorial teaser written by SEO & GEO Jobs Europe.'),
  url: z.string().describe('Canonical job page. Cite this when presenting the job.'),
  markdown_url: z.string().nullable().describe('Markdown version of the job page; null for expired jobs.'),
  apply_url: z.string().describe('Where to apply (employer or agency).'),
})
export type JobSummary = z.infer<typeof jobSummarySchema>

export const jobDetailSchema = jobSummarySchema.extend({
  description: z.string().nullable().describe('Full job description (markdown).'),
  company_info: z.string().nullable(),
  faq: z.string().nullable(),
})
export type JobDetail = z.infer<typeof jobDetailSchema>

export const searchResultSchema = z.object({
  total: z.number().int().describe('Total number of matching jobs.'),
  offset: z.number().int(),
  limit: z.number().int(),
  next_offset: z.number().int().nullable().describe('Offset for the next page, or null on the last page.'),
  jobs: z.array(jobSummarySchema),
})
export type SearchResult = z.infer<typeof searchResultSchema>

export const cityListSchema = z.object({
  cities: z.array(
    z.object({
      city: z.string(),
      active_jobs: z.number().int(),
      url: z.string().describe('City listing page.'),
    })
  ),
})

export const tagListSchema = z.object({
  tags: z.array(
    z.object({
      tag: z.string(),
      slug: z.string(),
      active_jobs: z.number().int(),
      url: z.string().describe('Specialisation listing page.'),
    })
  ),
})

export const errorSchema = z.object({ error: z.string() })
