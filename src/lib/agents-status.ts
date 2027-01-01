/**
 * Can employers post from their AI assistant? Needs a working OAuth server; Supabase's answers "disabled".
 * false: /agents and the homepage send employers to the form, the API catalog leaves out /mcp/employer, and the
 * site-wide OAuth metadata answers 404. true: the full employer texts and the metadata come back.
 */
export const EMPLOYER_MCP_LIVE = false

export const PUBLIC_MCP_URL = 'https://seo-vacancy.eu/mcp'
/** A2A agent: other agents send it a message, it answers with jobs */
export const PUBLIC_AGENT_URL = 'https://seo-vacancy.eu/a2a'
export const EMPLOYER_MCP_URL = 'https://seo-vacancy.eu/mcp/employer'
