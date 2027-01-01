// A2A agent card: how other agents discover the job-search agent at /a2a.
import { createHash } from 'crypto'
import { AGENT_CARD } from '@/lib/a2a'

export const dynamic = 'force-static'

const body = JSON.stringify(AGENT_CARD, null, 2)

export function GET() {
  return new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
      ETag: `"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`,
    },
  })
}
