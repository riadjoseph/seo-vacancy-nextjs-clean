import { getJob } from '@/lib/jobs-api'
import { apiError, apiJson } from '../../_shared'

export { OPTIONS } from '../../_shared'

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  try {
    const job = await getJob(slug)
    return job ? apiJson(request, job) : apiError(`No job found with slug "${slug}"`, 404)
  } catch (e) {
    console.error('GET /api/v1/jobs/[slug]', e)
    return apiError('Temporary server error, please retry.', 500)
  }
}
