// Personal Agent Protocol 1.0 (personalagentprotocol.org): what a personal assistant can use here.
// No sign-in, so /.well-known/oauth-protected-resource has to answer 404.
import { AGENT_CHECK_IN_REQUEST } from '@/lib/agent-check-in'
import { BASE_URL, SITE_NAME } from '@/lib/jobs-api'
import { PUBLIC_MCP_URL } from '@/lib/agents-status'

export const dynamic = 'force-static'

const manifest = {
  protocol_version: '1.0',
  organization: { name: SITE_NAME, domain: new URL(BASE_URL).host, logo_uri: `${BASE_URL}/icon-512.png` },
  apis: [
    { type: 'openapi', url: `${BASE_URL}/openapi.json`, description: `Search SEO and GEO jobs in Europe (read-only, no key). ${AGENT_CHECK_IN_REQUEST}` },
    { type: 'mcp', url: PUBLIC_MCP_URL, description: 'The same job search as MCP tools (read-only, no sign-in)' },
  ],
  web: {},
}

export function GET() {
  return new Response(JSON.stringify(manifest, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
