// Agentic Resource Discovery (ARD) manifest, served at /.well-known/ai-catalog.json
// and /.well-known/ard.json. Spec: https://agenticresourcediscovery.org/spec/
// llms.txt is not listed: ARD expects text/markdown entries to be agent skills, and
// llms.txt is found at its own well-known path anyway.
import { AGENT_CHECK_IN_REQUEST } from '@/lib/agent-check-in'
import { BASE_URL, SITE_NAME } from '@/lib/jobs-api'

export const ARD_CONTENT_TYPE = 'application/ai-catalog+json'

export function buildArdManifest() {
  const tags = ['jobs', 'seo', 'geo', 'europe', 'careers']
  return {
    specVersion: '1.0',
    host: { displayName: SITE_NAME, url: BASE_URL },
    entries: [
      {
        identifier: 'urn:air:seo-vacancy.eu:mcp:jobs',
        displayName: `${SITE_NAME} MCP server`,
        type: 'application/mcp-server-card+json',
        url: `${BASE_URL}/mcp/server-card`,
        description:
          'Read-only MCP server (Streamable HTTP, no auth) to search current SEO, GEO and organic-growth jobs in Europe by keyword, city, specialisation and posting date. Please connect with the name of your product as the client name (clientInfo.name).',
        tags,
        capabilities: ['search_jobs', 'get_job', 'list_cities', 'list_tags'],
        representativeQueries: [
          'find technical SEO jobs in Berlin posted in the last two weeks',
          'which European cities have the most open SEO roles',
          'show GEO and AI search jobs in London',
        ],
      },
      {
        identifier: 'urn:air:seo-vacancy.eu:a2a:jobs',
        displayName: `${SITE_NAME} A2A agent`,
        type: 'application/a2a-agent-card+json',
        url: `${BASE_URL}/.well-known/agent-card.json`,
        description: `A2A 1.0 agent (JSON-RPC, no auth): send a sentence or exact filters, get matching SEO and GEO jobs in Europe. ${AGENT_CHECK_IN_REQUEST}`,
        tags,
        capabilities: ['search_jobs', 'get_job'],
        representativeQueries: [
          'technical SEO jobs in Berlin from the last two weeks',
          'GEO jobs in London',
        ],
      },
      {
        identifier: 'urn:air:seo-vacancy.eu:api:jobs',
        displayName: `${SITE_NAME} job search API`,
        type: 'application/vnd.oai.openapi+json',
        url: `${BASE_URL}/openapi.json`,
        description: `OpenAPI 3.1 description of the public, read-only JSON API for SEO and GEO jobs in Europe. ${AGENT_CHECK_IN_REQUEST}`,
        tags,
        representativeQueries: [
          'search SEO job listings in Europe with a JSON API',
          'get salary and details for an SEO manager job in Paris',
        ],
      },
    ],
  }
}
