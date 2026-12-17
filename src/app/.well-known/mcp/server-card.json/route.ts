// MCP server card, referenced from the ARD catalog. Same document as the
// official MCP Registry entry (server.json at the repo root).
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
