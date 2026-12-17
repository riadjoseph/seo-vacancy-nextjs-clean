// Helpers for the public, read-only JSON API (/api/v1/*).
export const API_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Cache-Control': 'public, max-age=300, s-maxage=900, stale-while-revalidate=600',
}

export function apiJson(data: unknown, status = 200) {
  return Response.json(data, { status, headers: API_HEADERS })
}

export function apiError(message: string, status: number) {
  return Response.json({ error: message }, { status, headers: { ...API_HEADERS, 'Cache-Control': 'no-store' } })
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: API_HEADERS })
}
