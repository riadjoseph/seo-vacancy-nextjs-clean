import { listTags } from '@/lib/jobs-api'
import { apiError, apiJson } from '../_shared'

export { OPTIONS } from '../_shared'

export async function GET(request: Request) {
  try {
    return apiJson(request, await listTags())
  } catch (e) {
    console.error('GET /api/v1/tags', e)
    return apiError('Temporary server error, please retry.', 500)
  }
}
