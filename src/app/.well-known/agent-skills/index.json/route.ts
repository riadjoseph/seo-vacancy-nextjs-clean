import { SKILL_INDEX } from '@/lib/agent-skill'

export const dynamic = 'force-static'

export function GET() {
  return new Response(JSON.stringify(SKILL_INDEX, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
