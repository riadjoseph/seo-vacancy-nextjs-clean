// Health check for the JSON API and the MCP server: both read the jobs table.
import { createPublicClient } from '@/lib/supabase/public'
import { CORS_HEADERS, apiError } from '../_shared'

export { OPTIONS } from '../_shared'

// Without this, Next.js would run it once at build time and keep that answer
export const dynamic = 'force-dynamic'

export async function GET() {
  try {
    const { error } = await createPublicClient()
      .from('jobs')
      .select('slug')
      .limit(1)
      .abortSignal(AbortSignal.timeout(5000))
    if (error) throw new Error(error.message)
    return Response.json(
      { status: 'ok' },
      { headers: { ...CORS_HEADERS, 'Cache-Control': 'public, max-age=60, s-maxage=60' } }
    )
  } catch (e) {
    console.error('GET /api/v1/status', e)
    return apiError('The job database is not answering, please retry.', 503)
  }
}
