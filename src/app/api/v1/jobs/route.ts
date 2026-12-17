import { searchJobs } from '@/lib/jobs-api'
import { apiError, apiJson } from '../_shared'

export { OPTIONS } from '../_shared'

function intParam(value: string | null): number | undefined {
  if (value === null || value === '') return undefined
  const n = Number(value)
  return Number.isInteger(n) ? n : NaN
}

export async function GET(request: Request) {
  const sp = new URL(request.url).searchParams
  const limit = intParam(sp.get('limit'))
  const offset = intParam(sp.get('offset'))
  const days = intParam(sp.get('posted_within_days'))
  if ([limit, offset, days].some((n) => Number.isNaN(n))) {
    return apiError('limit, offset and posted_within_days must be integers', 400)
  }

  try {
    const result = await searchJobs({
      q: sp.get('q') ?? undefined,
      city: sp.get('city') ?? undefined,
      tag: sp.get('tag') ?? undefined,
      posted_within_days: days,
      include_expired: sp.get('include_expired') === 'true',
      limit,
      offset,
    })
    return apiJson(result)
  } catch (e) {
    const message = (e as Error).message
    return apiError(message, message.startsWith('Unknown tag') ? 400 : 500)
  }
}
