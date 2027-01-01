// Fallback for older MCP clients that expect authorization server metadata on the
// MCP server's own origin: mirrors Supabase Auth's metadata (the real issuer).
import { EMPLOYER_MCP_LIVE } from '@/lib/agents-status'
import { AUTH_ISSUER, metadataOptions, noSignIn } from '@/lib/mcp-oauth-metadata'

export const revalidate = 3600

export async function GET() {
  if (!EMPLOYER_MCP_LIVE) return noSignIn()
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
