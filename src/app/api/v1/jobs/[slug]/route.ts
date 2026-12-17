import { getJob } from '@/lib/jobs-api'
import { apiError, apiJson } from '../../_shared'

export { OPTIONS } from '../../_shared'

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const job = await getJob(slug)
  return job ? apiJson(job) : apiError(`No job found with slug "${slug}"`, 404)
}
