// MCP Server Card (SEP-2127), listed in /.well-known/ai-catalog.json. Same facts as server.json, which keeps
// the MCP Registry's format and is still served at /.well-known/mcp/server-card.json.
import serverJson from '../../../../server.json'

export const dynamic = 'force-static'

const card = {
  ...serverJson,
  $schema: 'https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json',
}

export function GET() {
  return new Response(JSON.stringify(card, null, 2), {
    headers: {
      'Content-Type': 'application/mcp-server-card+json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
