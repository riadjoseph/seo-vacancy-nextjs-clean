// OAuth discovery for the signed-in MCP server (/mcp/employer).
// RFC 9728 protected resource metadata pointing MCP clients to Supabase Auth,
// which acts as the OAuth 2.1 authorization server (dynamic client registration on).
import { getPublicOrigin, metadataCorsOptionsRequestHandler, protectedResourceHandler } from 'mcp-handler'

export const AUTH_ISSUER = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1`

export function employerResourceMetadata(req: Request): Response {
  const resourceUrl = `${getPublicOrigin(req)}/mcp/employer`
  return protectedResourceHandler({ authServerUrls: [AUTH_ISSUER], resourceUrl })(req)
}

export const metadataOptions = metadataCorsOptionsRequestHandler()
