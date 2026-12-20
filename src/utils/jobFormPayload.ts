// Turns the post/edit form state (all strings) into the input expected by
// src/lib/job-posting.ts, and maps server field errors back onto form fields.
import type { SeoSpecialization } from '@/data/types'

export interface JobFormState {
  title: string
  company_name: string
  company_logo: string
  city: string
  description: string
  faq: string
  company_info: string
  tags: SeoSpecialization[]
  category: string
  job_url: string
  salary_min: string
  salary_max: string
  salary_currency: string
  hide_salary: boolean
  start_date: string
  duration: string
}

const toNumber = (v: string) => {
  const n = Number(v.trim())
  return v.trim() && Number.isFinite(n) ? n : undefined
}

export function toPostingInput(f: JobFormState, opts: { includeDates?: boolean } = {}) {
  const includeDates = opts.includeDates ?? true
  return {
    title: f.title.trim(),
    company_name: f.company_name.trim(),
    company_logo: f.company_logo.trim() || undefined,
    city: f.city.trim(),
    description: f.description.trim(),
    faq: f.faq.trim() || undefined,
    company_info: f.company_info.trim() || undefined,
    category: f.category,
    tags: f.tags,
    job_url: f.job_url.trim(),
    hide_salary: f.hide_salary,
    salary_min: f.hide_salary ? undefined : toNumber(f.salary_min),
    salary_max: f.hide_salary ? undefined : toNumber(f.salary_max),
    salary_currency: f.salary_currency || '€',
    ...(includeDates && {
      start_date: f.start_date || undefined,
      duration_days: parseInt(f.duration, 10),
    }),
  }
}

/** Server error keys → form field names (e.g. duration_days → duration, tags.0 → tags). */
export function toFormErrors(fields: Record<string, string> = {}): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [key, message] of Object.entries(fields)) {
    const base = key.split('.')[0]
    const name = base === 'duration_days' ? 'duration' : base
    out[name] ??= message
  }
  return out
}
