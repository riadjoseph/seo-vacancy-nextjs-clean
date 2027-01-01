// Turns a plain sentence ("technical SEO jobs in Berlin from the last two weeks") into the filters of
// searchJobs(). Simple rules, no AI model: what it understood is returned, so callers can show it.
import { listCities, searchJobs } from '@/lib/jobs-api'
import { TAGS, type SearchInput, type SearchResult } from '@/lib/jobs-schema'

/** Longest text read; the rest is ignored */
export const MAX_QUESTION_LENGTH = 300

export type JobFilters = Pick<SearchInput, 'query' | 'city' | 'tag' | 'posted_within_days'>

const NUMBERS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, couple: 2, three: 3, few: 3, four: 4, five: 5, six: 6, seven: 7, ten: 10, twelve: 12,
}
const UNIT_DAYS: Record<string, number> = { day: 1, week: 7, month: 30, year: 365 }

// Words that say "this is a job search" and nothing about which jobs
const NOISE = new Set(
  (
    'a about active all an and any are as at available be been by can could current currently do does europe european ' +
    'find for from get give has have help hi hello hiring i in into is job jobs latest list listed listing listings ' +
    'live look looking me my need new newest no of offer offers on open opening openings or please position positions ' +
    'posted posting postings published recent recently right role roles search searching see seo show since some than ' +
    'thanks that the their there these this to up vacancies vacancy want was we were what when where which who with ' +
    'within work would you your now europes'
  ).split(' ')
)

/** Lower case, no accents, no punctuation, single spaces, with a space at both ends to match whole words */
function normalize(text: string): string {
  const plain = text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
  return ` ${plain} `
}

/** The longest candidate whose words appear in the text, so "New York" wins over "York" */
function longestMatch<T>(text: string, candidates: { words: string; value: T }[]) {
  return candidates
    .filter((c) => c.words.trim() && text.includes(c.words))
    .sort((a, b) => b.words.length - a.words.length)[0]
}

const TAG_WORDS = [
  ...TAGS.map((tag) => ({ words: normalize(tag), value: tag })),
  { words: ' ecommerce seo ', value: 'E-commerce SEO' as const },
  { words: ' seo strategy ', value: 'SEO Strategy & Management' as const },
  { words: ' seo analytics ', value: 'Analytics & Data SEO' as const },
]

export function parseJobQuestion(question: string, cities: string[]): JobFilters {
  const filters: JobFilters = {}
  let text = normalize(question.slice(0, MAX_QUESTION_LENGTH))

  const period = text.match(
    / (?:in |from |within |over |during )?(?:the )?(?:last|past) (?:(\d{1,3}|[a-z]+) (?:of )?)?(day|week|month|year)s? /
  )
  const count = period?.[1] ? (NUMBERS[period[1]] ?? Number(period[1])) : 1
  if (period && count > 0) {
    filters.posted_within_days = Math.min(Math.round(count * UNIT_DAYS[period[2]]), 365)
    text = text.replace(period[0], ' ')
  } else {
    const fixed = [
      { words: ' today ', value: 1 },
      { words: ' yesterday ', value: 2 },
      { words: ' this week ', value: 7 },
      { words: ' this month ', value: 30 },
    ].find((f) => text.includes(f.words))
    if (fixed) {
      filters.posted_within_days = fixed.value
      text = text.replace(fixed.words, ' ')
    }
  }

  const tag = longestMatch(text, TAG_WORDS)
  if (tag) {
    filters.tag = tag.value
    text = text.replace(tag.words, ' ')
  }

  const city = longestMatch(
    text,
    cities.map((name) => ({ words: normalize(name), value: name }))
  )
  if (city) {
    filters.city = city.value
    text = text.replace(city.words, ' ')
  }

  // The database does care about accents: keywords go back to how they were written
  const written = new Map(question.match(/[\p{L}\p{M}\p{N}]+/gu)?.map((w) => [normalize(w).trim(), w.toLowerCase()]))
  const words = text.split(' ').filter((w) => w.length > 1 && !NOISE.has(w))
  // searchJobs() reads at most 6 words
  if (words.length) filters.query = [...new Set(words)].slice(0, 6).map((w) => written.get(w) ?? w).join(' ')
  return filters
}

export interface JobAnswer {
  /** The filters behind the results */
  filters: JobFilters
  /** Keywords left out because nothing matched with them */
  dropped?: string
  result: SearchResult
}

/** Searches with the filters found in the question. Throws on database errors, like searchJobs(). */
export async function answerJobQuestion(question: string, limit?: number): Promise<JobAnswer> {
  const { cities } = question.trim() ? await listCities() : { cities: [] }
  const filters = parseJobQuestion(question, cities.map((c) => c.city))
  let result = await searchJobs({ ...filters, limit })

  // Some ads write "Zurich" for "Zürich"
  const plain = filters.query && normalize(filters.query).trim()
  if (result.total === 0 && plain && plain !== filters.query) {
    const retry = await searchJobs({ ...filters, query: plain, limit })
    if (retry.total) {
      filters.query = plain
      result = retry
    }
  }

  // "friendly technical SEO jobs in Berlin": better the jobs in Berlin than nothing, as long as we say so
  const { query, ...others } = filters
  if (result.total === 0 && query && Object.keys(others).length) {
    const wider = await searchJobs({ ...others, limit })
    if (wider.total) return { filters: others, dropped: query, result: wider }
  }
  return { filters, result }
}
