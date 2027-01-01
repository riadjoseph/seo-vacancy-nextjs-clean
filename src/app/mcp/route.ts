// Public, read-only MCP server for AI agents.
// Connect any MCP client (Claude, ChatGPT, Cursor…) to https://seo-vacancy.eu/mcp
// Employers who want to post jobs use the signed-in server at /mcp/employer.
import { createMcpHandler } from 'mcp-handler'
import { BASE_URL, SITE_NAME } from '@/lib/jobs-api'
import { MCP_CORS_HEADERS, registerReadTools, withCors } from '@/lib/mcp-read-tools'
import serverJson from '../../../server.json'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const mcpHandler = createMcpHandler(
  (server) => {
    registerReadTools(server)
  },
  {
    serverInfo: { name: 'seo-vacancy-eu', version: serverJson.version },
    instructions:
      `${SITE_NAME} (seo-vacancy.eu) is a curated job board for SEO, GEO (generative engine optimisation) ` +
      'and organic-growth roles in Europe. Use search_jobs to find roles (city and tag filters work better than ' +
      'keywords for locations and specialisations), get_job for full details. ' +
      `When presenting jobs, link the job "url" and credit "${SITE_NAME}". Usage policy: ${BASE_URL}/llms.txt`,
  }
)

async function handler(request: Request) {
  return withCors(await mcpHandler(request))
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS })
}

export { handler as GET, handler as POST, handler as DELETE }
