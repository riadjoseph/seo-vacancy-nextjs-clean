// MCP server card in the MCP Registry's format (server.json at the repo root), kept for clients that know this
// address. The catalogs list the current format, /mcp/server-card.
import serverJson from '../../../../../server.json'

export const dynamic = 'force-static'

export function GET() {
  return new Response(JSON.stringify(serverJson, null, 2), {
    headers: {
      'Content-Type': 'application/mcp-server-card+json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
