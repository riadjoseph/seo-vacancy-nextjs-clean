import { searchJobs, InvalidInputError } from '@/lib/jobs-api'
import { searchInputSchema } from '@/lib/jobs-schema'
import { apiError, apiJson } from '../_shared'

export { OPTIONS } from '../_shared'

function num(value: string | null): number | undefined {
  return value === null || value === '' ? undefined : Number(value)
}

function bool(value: string | null): boolean | undefined | string {
  if (value === null || value === '') return undefined
  if (value === 'true' || value === '1') return true
  if (value === 'false' || value === '0') return false
  return value // fails validation with a clear message
}

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams
  const parsed = searchInputSchema.safeParse({
    query: sp.get('q') ?? sp.get('query') ?? undefined,
    city: sp.get('city') ?? undefined,
    tag: sp.get('tag') ?? undefined,
    posted_within_days: num(sp.get('posted_within_days')),
    include_expired: bool(sp.get('include_expired')),
    limit: num(sp.get('limit')),
    offset: num(sp.get('offset')),
  })
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${i.path.join('.') === 'query' ? 'q' : i.path.join('.')}: ${i.message}`)
      .join('; ')
    return apiError(message, 400)
  }

  try {
    return apiJson(request, await searchJobs(parsed.data))
  } catch (e) {
    if (e instanceof InvalidInputError) return apiError(e.message, 400)
    console.error('GET /api/v1/jobs', e)
    return apiError('Temporary server error, please retry.', 500)
  }
}
