/**
 * Can employers post from their AI assistant? Needs a working OAuth server; Supabase's answers "disabled".
 * false: /agents and the homepage send employers to the form, the API catalog leaves out /mcp/employer, and the
 * site-wide OAuth metadata answers 404. true: the full employer texts and the metadata come back.
 */
export const EMPLOYER_MCP_LIVE = false

export const PUBLIC_MCP_URL = 'https://seo-vacancy.eu/mcp'
export const EMPLOYER_MCP_URL = 'https://seo-vacancy.eu/mcp/employer'
