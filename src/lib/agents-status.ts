/**
 * Flip to true once the Supabase OAuth server answers on
 * /.well-known/oauth-authorization-server (employer MCP sign-in works).
 * Until then, /agents and the homepage show employer posting as "coming soon".
 */
export const EMPLOYER_MCP_LIVE = false

export const PUBLIC_MCP_URL = 'https://seo-vacancy.eu/mcp'
export const EMPLOYER_MCP_URL = 'https://seo-vacancy.eu/mcp/employer'
