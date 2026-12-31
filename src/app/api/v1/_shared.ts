// Helpers for the public, read-only JSON API (/api/v1/*).
import { AGENT_NOTICE, claimedAgentName } from '@/lib/agent-check-in'

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Max-Age': '86400',
}

const API_HEADERS = {
  ...CORS_HEADERS,
  'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=600',
  // The notice below depends on it, and replies are cached
  Vary: 'X-Agent-Name',
}

/** JSON reply, with a notice asking for a name when the caller gave none. */
export function apiJson(request: Request, data: object) {
  const named = claimedAgentName(request.headers, new URL(request.url).searchParams)
  return Response.json(named ? data : { notice: AGENT_NOTICE, ...data }, { headers: API_HEADERS })
}

export function apiError(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { ...CORS_HEADERS, 'Cache-Control': 'no-store' } })
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS })
}
