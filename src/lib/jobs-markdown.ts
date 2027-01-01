// Job lists as Markdown, for agents.
import type { JobFilters } from '@/lib/job-query'
import type { JobSummary } from '@/lib/jobs-schema'

/** Keeps text from a job ad from being read as Markdown or breaking out of its line */
export function inline(text: string): string {
  return text.replace(/\s+/g, ' ').trim().replace(/[\\`*_[\]<>|#]/g, '\\$&')
}

function salary({ salary }: JobSummary): string {
  if (!salary) return ''
  const amount = (n: number) => `${salary.currency ?? ''} ${new Intl.NumberFormat('en-US').format(n)}`.trim()
  if (salary.min != null && salary.max != null) return `${amount(salary.min)} to ${amount(salary.max)}`
  if (salary.min != null) return `from ${amount(salary.min)}`
  return salary.max != null ? `up to ${amount(salary.max)}` : ''
}

export function jobListMarkdown(jobs: JobSummary[]): string {
  return jobs
    .map((job) => {
      const facts = [
        job.city && inline(job.city),
        job.posted_at && `posted ${job.posted_at.slice(0, 10)}`,
        salary(job),
        job.tags.join(', '),
      ].filter(Boolean)
      const lines = [`- [${inline(job.title)}](${job.url}) at ${inline(job.company)}`, `  ${facts.join(' · ')}`]
      if (job.summary) lines.push(`  ${inline(job.summary)}`)
      return lines.join('\n')
    })
    .join('\n')
}

/** "city: Berlin, specialisation: Technical SEO, posted in the last 14 days" */
export function describeFilters({ query, city, tag, posted_within_days: days }: JobFilters): string {
  return [
    city && `city: ${city}`,
    tag && `specialisation: ${tag}`,
    query && `keywords: ${query}`,
    days && `posted in the last ${days} day${days === 1 ? '' : 's'}`,
  ]
    .filter(Boolean)
    .join(', ')
}
