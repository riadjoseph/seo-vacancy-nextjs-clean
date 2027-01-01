// Fallback for MCP clients that look up metadata at the root instead of the path-specific URL.
import { EMPLOYER_MCP_LIVE } from '@/lib/agents-status'
import { employerResourceMetadata, metadataOptions, noSignIn } from '@/lib/mcp-oauth-metadata'

export const dynamic = 'force-dynamic'

export function GET(req: Request) {
  return EMPLOYER_MCP_LIVE ? employerResourceMetadata(req) : noSignIn()
}

export { metadataOptions as OPTIONS }
