// API catalog (RFC 9727) in Linkset format (RFC 9264): lists the site's APIs, where each is
// described for machines (service-desc) and people (service-doc), and its health check (status).
import { BASE_URL } from '@/lib/jobs-api'
import { EMPLOYER_MCP_LIVE, EMPLOYER_MCP_URL, PUBLIC_AGENT_URL, PUBLIC_MCP_URL } from '@/lib/agents-status'

export const dynamic = 'force-static'

const serviceDoc = [{ href: `${BASE_URL}/agents`, type: 'text/html' }]
const status = [{ href: `${BASE_URL}/api/v1/status`, type: 'application/json' }]

const catalog = {
  linkset: [
    {
      anchor: `${BASE_URL}/api/v1/jobs`,
      'service-desc': [{ href: `${BASE_URL}/openapi.json`, type: 'application/json' }],
      'service-doc': serviceDoc,
      status,
    },
    {
      anchor: PUBLIC_MCP_URL,
      'service-desc': [
        { href: `${PUBLIC_MCP_URL}/server-card`, type: 'application/mcp-server-card+json' },
      ],
      'service-doc': serviceDoc,
      status,
    },
    {
      anchor: PUBLIC_AGENT_URL,
      'service-desc': [{ href: `${BASE_URL}/.well-known/agent-card.json`, type: 'application/json' }],
      'service-doc': serviceDoc,
      status,
    },
    // Needs sign-in: the metadata says where to get it
    ...(EMPLOYER_MCP_LIVE
      ? [
          {
            anchor: EMPLOYER_MCP_URL,
            'service-doc': serviceDoc,
            'service-meta': [
              { href: `${BASE_URL}/.well-known/oauth-protected-resource/mcp/employer`, type: 'application/json' },
            ],
          },
        ]
      : []),
  ],
}

// Next.js answers HEAD with the same headers; RFC 9727 requires the Link header there
export function GET() {
  return new Response(JSON.stringify(catalog, null, 2), {
    headers: {
      'Content-Type': 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"',
      Link: '</.well-known/api-catalog>; rel="api-catalog"',
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
