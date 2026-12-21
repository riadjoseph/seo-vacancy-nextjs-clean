// Fallback for MCP clients that look up metadata at the root instead of the path-specific URL.
import { employerResourceMetadata, metadataOptions } from '@/lib/mcp-oauth-metadata'

export const dynamic = 'force-dynamic'

export { employerResourceMetadata as GET, metadataOptions as OPTIONS }
