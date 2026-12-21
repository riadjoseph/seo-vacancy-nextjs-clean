// Server-side job posting: one place that validates and writes jobs,
// shared by the website (/post-job, /edit-job) and the MCP tools.
//
// Every function takes a Supabase client authenticated AS THE USER (never the
// service role), so Row Level Security and the protect_job_columns trigger
// still apply: users can only touch their own rows, cannot set featured,
// status or counters, and expiry is capped at 120 days.
import 'server-only'
import { z } from 'zod'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, TablesInsert, TablesUpdate } from '@/lib/supabase/types'
import { TAGS, type Tag } from '@/lib/jobs-schema'
import { categories } from '@/data/categories'
import { createJobSlug } from '@/utils/jobUtils'
import { createTagSlug } from '@/utils/tagUtils'
import { buildJobUrl } from '@/lib/indexing/urls'

// ---------- Constants ----------

export const CATEGORY_NAMES = categories.map((c) => c.name) as [string, ...string[]]
export const DURATIONS = [14, 30, 45, 60, 90] as const
export const CURRENCIES = ['€', '$', '£'] as const
const MIN_DESCRIPTION_WORDS = 50
const MAX_START_DAYS_AHEAD = 30

const TAG_BY_SLUG = new Map<string, Tag>(TAGS.map((t) => [createTagSlug(t), t]))

// ---------- Errors ----------

export type JobPostingErrorCode = 'invalid_input' | 'not_found' | 'duplicate' | 'db_error'

export class JobPostingError extends Error {
  constructor(
    public code: JobPostingErrorCode,
    message: string,
    public fields?: Record<string, string>
  ) {
    super(message)
    this.name = 'JobPostingError'
  }
}

// ---------- Input schema ----------

const httpUrl = z
  .url({ protocol: /^https?$/, hostname: z.regexes.domain })
  .max(2000)

// Accept a tag by its name ("Technical SEO") or slug ("technical-seo").
const tagSchema = z
  .string()
  .transform((v, ctx) => {
    const tag = (TAGS as string[]).includes(v) ? (v as Tag) : TAG_BY_SLUG.get(v.toLowerCase())
    if (!tag) {
      ctx.addIssue({ code: 'custom', message: `Unknown tag "${v}". Use one of: ${TAGS.join(', ')}` })
      return z.NEVER
    }
    return tag
  })

function isRepetitive(text: string): boolean {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return false
  const counts = new Map<string, number>()
  for (const w of words) counts.set(w, (counts.get(w) ?? 0) + 1)
  return Math.max(...counts.values()) > words.length * 0.3
}

const baseFields = {
  title: z.string().trim().min(3).max(120).describe('Job title, e.g. "Senior Technical SEO Manager".'),
  company_name: z.string().trim().min(1).max(100).describe('Hiring company name.'),
  company_logo: httpUrl.optional().describe('Public https URL of the company logo (optional).'),
  city: z.string().trim().min(1).max(100).describe('City where the job is based, or "Remote".'),
  description: z
    .string()
    .trim()
    .max(20000)
    .refine((d) => d.split(/\s+/).filter(Boolean).length >= MIN_DESCRIPTION_WORDS, {
      message: `Description must be at least ${MIN_DESCRIPTION_WORDS} words`,
    })
    .refine((d) => !isRepetitive(d), { message: 'Description looks repetitive' })
    .describe(`Job description in Markdown, at least ${MIN_DESCRIPTION_WORDS} words. Raw HTML is shown as text.`),
  faq: z.string().trim().max(5000).optional().describe('Optional FAQ in Markdown.'),
  company_info: z.string().trim().max(3000).optional().describe('Optional "about the company" text in Markdown.'),
  category: z.enum(CATEGORY_NAMES).describe(`Contract type. One of: ${CATEGORY_NAMES.join(', ')}.`),
  tags: z
    .array(tagSchema)
    .min(1)
    .max(5)
    .transform((t) => Array.from(new Set(t)))
    .describe(`1–5 specialisations, by name or slug: ${TAGS.join(', ')}.`),
  job_url: httpUrl.describe('Where candidates apply: the employer’s job page or ATS link (http/https).'),
  hide_salary: z.boolean().default(false).describe('true to post without a salary range.'),
  salary_min: z.number().positive().max(10_000_000).optional().describe('Yearly minimum salary (required unless hide_salary).'),
  salary_max: z.number().positive().max(10_000_000).optional().describe('Yearly maximum salary (required unless hide_salary).'),
  salary_currency: z.enum(CURRENCIES).default('€').describe('€, $ or £. Default €.'),
  start_date: z
    .iso.date()
    .optional()
    .describe(`When the listing goes up, YYYY-MM-DD, today to ${MAX_START_DAYS_AHEAD} days ahead. Default today.`),
  duration_days: z
    .union(DURATIONS.map((d) => z.literal(d)) as [z.ZodLiteral<14>, ...z.ZodLiteral<number>[]])
    .default(30)
    .describe(`How long the listing stays up: ${DURATIONS.join(', ')} days. Default 30.`),
}

function checkSalary(
  v: { hide_salary?: boolean; salary_min?: number; salary_max?: number },
  ctx: z.RefinementCtx,
  required: boolean
) {
  if (v.hide_salary) return
  if (required && v.salary_min === undefined)
    ctx.addIssue({ code: 'custom', path: ['salary_min'], message: 'Required unless hide_salary is true' })
  if (required && v.salary_max === undefined)
    ctx.addIssue({ code: 'custom', path: ['salary_max'], message: 'Required unless hide_salary is true' })
  if (v.salary_min !== undefined && v.salary_max !== undefined && v.salary_min >= v.salary_max)
    ctx.addIssue({ code: 'custom', path: ['salary_max'], message: 'Must be greater than salary_min' })
}

function checkStartDate(v: { start_date?: string }, ctx: z.RefinementCtx) {
  if (!v.start_date) return
  const start = new Date(`${v.start_date}T00:00:00Z`).getTime()
  const today = new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00Z').getTime()
  const day = 86_400_000
  if (start < today - day || start > today + MAX_START_DAYS_AHEAD * day)
    ctx.addIssue({
      code: 'custom',
      path: ['start_date'],
      message: `Must be between today and ${MAX_START_DAYS_AHEAD} days ahead`,
    })
}

export const jobPostingInputSchema = z
  .object(baseFields)
  .superRefine((v, ctx) => {
    checkSalary(v, ctx, true)
    checkStartDate(v, ctx)
  })
export type JobPostingInput = z.input<typeof jobPostingInputSchema>
type ParsedPosting = z.output<typeof jobPostingInputSchema>

export const jobPostingUpdateSchema = z
  .object(baseFields)
  .partial()
  .superRefine((v, ctx) => {
    checkSalary(v, ctx, false)
    checkStartDate(v, ctx)
  })
export type JobPostingUpdate = z.input<typeof jobPostingUpdateSchema>

// Plain JSON-friendly shape for MCP tools (no transforms, so it converts to JSON Schema).
// The full rules above still run on the server when the job is saved.
export const jobPostingToolShape = {
  title: z.string().describe('Job title, 3–120 characters, e.g. "Senior Technical SEO Manager".'),
  company_name: z.string().describe('Hiring company name.'),
  company_logo: z.string().optional().describe('Optional public https URL of the company logo image.'),
  city: z.string().describe('City where the job is based (e.g. "Berlin"), or "Remote".'),
  description: z
    .string()
    .describe(
      `Full job description in Markdown, at least ${MIN_DESCRIPTION_WORDS} words: role, responsibilities, requirements, benefits. Raw HTML is shown as text.`
    ),
  faq: z.string().optional().describe('Optional FAQ in Markdown (e.g. "**Is it remote?** Hybrid, 2 days in office").'),
  company_info: z.string().optional().describe('Optional "about the company" text in Markdown.'),
  category: z.enum(CATEGORY_NAMES).describe('Contract type.'),
  tags: z
    .array(z.enum(TAGS as [Tag, ...Tag[]]))
    .min(1)
    .max(5)
    .describe('1–5 SEO specialisations that best match the role.'),
  job_url: z.string().describe('Where candidates apply: the employer’s job page or ATS link (http/https).'),
  hide_salary: z.boolean().optional().describe('true to post without a salary range. Default false.'),
  salary_min: z.number().optional().describe('Yearly minimum salary, required unless hide_salary is true.'),
  salary_max: z.number().optional().describe('Yearly maximum salary, required unless hide_salary is true.'),
  salary_currency: z.enum(CURRENCIES).optional().describe('€, $ or £. Default €.'),
  start_date: z
    .string()
    .optional()
    .describe(`When the listing goes up, YYYY-MM-DD, today to ${MAX_START_DAYS_AHEAD} days ahead. Default today.`),
  duration_days: z
    .union([z.literal(14), z.literal(30), z.literal(45), z.literal(60), z.literal(90)])
    .optional()
    .describe('How many days the listing stays up. Default 30.'),
}

function parse<T extends z.ZodType>(schema: T, input: unknown): z.output<T> {
  const result = schema.safeParse(input)
  if (result.success) return result.data
  const fields: Record<string, string> = {}
  for (const issue of result.error.issues) {
    const key = issue.path.join('.') || '_'
    fields[key] ??= issue.message
  }
  throw new JobPostingError('invalid_input', 'Some fields are invalid', fields)
}

/** Validate without writing anything (used by the MCP preview_job tool and the form). */
export function validateJobPosting(input: unknown): ParsedPosting {
  return parse(jobPostingInputSchema, input)
}

// ---------- Helpers ----------

export type JobPostingContext = {
  /** Supabase client authenticated as the posting user (cookie session or OAuth token). */
  supabase: SupabaseClient<Database>
  userId: string
}

export type JobPostingResult = {
  id: string
  slug: string
  url: string
  status: string
  expires_at: string
}

function datesFor(startDate: string | undefined, durationDays: number) {
  const start = startDate ? new Date(`${startDate}T00:00:00Z`) : new Date()
  const expires = new Date(start.getTime() + durationDays * 86_400_000)
  return { start_date: start.toISOString(), expires_at: expires.toISOString() }
}

function salaryFields(v: { hide_salary?: boolean; salary_min?: number; salary_max?: number }) {
  return v.hide_salary
    ? { salary_min: null, salary_max: null }
    : { salary_min: v.salary_min ?? null, salary_max: v.salary_max ?? null }
}

/**
 * Pick a free slug: title-company-city, then -2, -3… Rows hidden from this
 * user by RLS (other people's pending jobs) can still collide; the unique
 * constraint catches that and createJobPosting retries with a random suffix.
 */
async function freeSlug(supabase: SupabaseClient<Database>, base: string): Promise<string> {
  const { data, error } = await supabase
    .from('jobs')
    .select('slug')
    .or(`slug.eq.${base},slug.like.${base}-%`)
    .limit(1000)
  if (error) throw new JobPostingError('db_error', error.message)
  const taken = new Set((data ?? []).map((r) => r.slug))
  if (!taken.has(base)) return base
  for (let n = 2; n < 1000; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`
  return `${base}-${crypto.randomUUID().slice(0, 6)}`
}

const RETURNING = 'id, slug, status, expires_at'

function toResult(row: { id: string; slug: string | null; status: string; expires_at: string }): JobPostingResult {
  const slug = row.slug ?? ''
  return { id: row.id, slug, url: buildJobUrl(slug), status: row.status, expires_at: row.expires_at }
}

// ---------- Operations ----------

/** Validate and insert a job. A user's first job is saved as pending_review (set by the database). */
export async function createJobPosting(ctx: JobPostingContext, input: unknown): Promise<JobPostingResult> {
  const v = parse(jobPostingInputSchema, input)
  const base = createJobSlug(v.title, v.company_name, v.city) || 'job'

  const row: TablesInsert<'jobs'> = {
    user_id: ctx.userId,
    title: v.title,
    company_name: v.company_name,
    company_logo: v.company_logo ?? null,
    city: v.city,
    description: v.description,
    faq: v.faq || null,
    company_info: v.company_info || null,
    category: v.category,
    tags: v.tags,
    job_url: v.job_url,
    hide_salary: v.hide_salary,
    salary_currency: v.salary_currency,
    ...salaryFields(v),
    ...datesFor(v.start_date, v.duration_days),
    featured: false,
  }

  let slug = await freeSlug(ctx.supabase, base)
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data, error } = await ctx.supabase.from('jobs').insert({ ...row, slug }).select(RETURNING).single()
    if (!error) return toResult(data)
    if (error.code !== '23505') throw new JobPostingError('db_error', error.message)
    slug = `${base}-${crypto.randomUUID().slice(0, 6)}`
  }
  throw new JobPostingError('duplicate', 'Could not find a free URL for this job, please change the title')
}

/** Update fields of one of the user's own jobs. Slug, status and featured never change here. */
export async function updateJobPosting(
  ctx: JobPostingContext,
  id: string,
  input: unknown
): Promise<JobPostingResult> {
  const v = parse(jobPostingUpdateSchema, input)
  const patch: TablesUpdate<'jobs'> = {}
  if (v.title !== undefined) patch.title = v.title
  if (v.company_name !== undefined) patch.company_name = v.company_name
  if (v.company_logo !== undefined) patch.company_logo = v.company_logo
  if (v.city !== undefined) patch.city = v.city
  if (v.description !== undefined) patch.description = v.description
  if (v.faq !== undefined) patch.faq = v.faq || null
  if (v.company_info !== undefined) patch.company_info = v.company_info || null
  if (v.category !== undefined) patch.category = v.category
  if (v.tags !== undefined) patch.tags = v.tags
  if (v.job_url !== undefined) patch.job_url = v.job_url
  if (v.salary_currency !== undefined) patch.salary_currency = v.salary_currency
  if (v.hide_salary !== undefined || v.salary_min !== undefined || v.salary_max !== undefined) {
    if (v.hide_salary !== undefined) patch.hide_salary = v.hide_salary
    Object.assign(patch, v.hide_salary ? salaryFields({ hide_salary: true }) : {
      ...(v.salary_min !== undefined && { salary_min: v.salary_min }),
      ...(v.salary_max !== undefined && { salary_max: v.salary_max }),
    })
  }
  if (v.duration_days !== undefined || v.start_date !== undefined) {
    Object.assign(patch, datesFor(v.start_date, v.duration_days ?? 30))
  }
  if (Object.keys(patch).length === 0) throw new JobPostingError('invalid_input', 'Nothing to update')

  const { data, error } = await ctx.supabase
    .from('jobs')
    .update(patch)
    .eq('id', id)
    .eq('user_id', ctx.userId)
    .select(RETURNING)
    .maybeSingle()
  if (error) throw new JobPostingError('db_error', error.message)
  if (!data) throw new JobPostingError('not_found', 'No job with this id belongs to you')
  return toResult(data)
}

/** Take a job down now by expiring it (kept for the owner's history). */
export async function closeJobPosting(ctx: JobPostingContext, id: string): Promise<JobPostingResult> {
  const { data, error } = await ctx.supabase
    .from('jobs')
    .update({ expires_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', ctx.userId)
    .select(RETURNING)
    .maybeSingle()
  if (error) throw new JobPostingError('db_error', error.message)
  if (!data) throw new JobPostingError('not_found', 'No job with this id belongs to you')
  return toResult(data)
}

export type MyJobPosting = JobPostingResult & {
  title: string
  company_name: string
  city: string | null
  created_at: string | null
  expired: boolean
}

/** The user's own jobs, newest first, including pending and expired ones. */
export async function listMyJobPostings(ctx: JobPostingContext, limit = 50): Promise<MyJobPosting[]> {
  const { data, error } = await ctx.supabase
    .from('jobs')
    .select(`${RETURNING}, title, company_name, city, created_at`)
    .eq('user_id', ctx.userId)
    .order('created_at', { ascending: false })
    .limit(Math.min(Math.max(limit, 1), 200))
  if (error) throw new JobPostingError('db_error', error.message)
  const now = Date.now()
  return (data ?? []).map((r) => ({
    ...toResult(r),
    title: r.title,
    company_name: r.company_name,
    city: r.city,
    created_at: r.created_at,
    expired: new Date(r.expires_at).getTime() <= now,
  }))
}
