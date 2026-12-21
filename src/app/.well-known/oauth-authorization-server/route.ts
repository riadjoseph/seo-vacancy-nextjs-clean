// Fallback for older MCP clients that expect authorization server metadata on the
// MCP server's own origin: mirrors Supabase Auth's metadata (the real issuer).
import { AUTH_ISSUER, metadataOptions } from '@/lib/mcp-oauth-metadata'

export const revalidate = 3600

export async function GET() {
  const supabase = new URL(AUTH_ISSUER)
  const res = await fetch(`${supabase.origin}/.well-known/oauth-authorization-server/auth/v1`, {
    next: { revalidate: 3600 },
  })
  if (!res.ok) return Response.json({ error: 'authorization server metadata unavailable' }, { status: 502 })
  return Response.json(await res.json(), {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' },
  })
}

export { metadataOptions as OPTIONS }
