import { SKILL_MD } from '@/lib/agent-skill'

export const dynamic = 'force-static'

export function GET() {
  return new Response(SKILL_MD, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
