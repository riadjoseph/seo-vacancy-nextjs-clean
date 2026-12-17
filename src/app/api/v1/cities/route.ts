import { listCities } from '@/lib/jobs-api'
import { apiError, apiJson } from '../_shared'

export { OPTIONS } from '../_shared'

export async function GET() {
  try {
    return apiJson({ cities: await listCities() })
  } catch (e) {
    return apiError((e as Error).message, 500)
  }
}
