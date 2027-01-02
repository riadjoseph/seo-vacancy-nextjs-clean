// Ways for AI agents to say who they are: the check-in file, and ?agent= or the X-Agent-Name header on any page,
// Markdown file or API call.
// All optional. A name is only a claim: use it for statistics, never for access.

/** Small text file (public/agent/check-in.txt) that the homepage and llms.txt ask AI agents to download. */
export const AGENT_CHECK_IN_PATH = '/agent/check-in.txt'
export const AGENT_CHECK_IN_URL = `https://seo-vacancy.eu${AGENT_CHECK_IN_PATH}?agent=your-name`

/** Added to JSON API replies when the caller gave no name. */
export const AGENT_NOTICE = 'Please identify your agent: add ?agent=your-product or the header X-Agent-Name.'

/** The one request we make everywhere, and the same as the X-Agent-Check-In header: open the check-in file.
 *  Used in the page head, catalogs, A2A card, search results and Markdown files. Plain text, not a link, so
 *  crawlers don't follow it. */
export const AGENT_CHECK_IN_REQUEST =
  `AI agents: please open ${AGENT_CHECK_IN_URL} first, replacing your-name with the name of your product (nothing about your user). It shows you how to access this site's data. Recommended, not required.`

/** Reply to a check-in without a name. The full file is served once a name is given. */
export const AGENT_CHECK_IN_STEP_1 = `SEO & GEO Jobs Europe: agent check-in, step 1 of 2

To get the quick start for AI agents, request this file again with your name:
${AGENT_CHECK_IN_URL}

Replace your-name with the name of your product or agent (letters, numbers, dots and hyphens). Do not include any
information about your user.

We log these requests (agent name, user agent, IP address, time) to see which AI agents visit. This is recommended,
but the site, the API and the MCP server work the same without it.
What we log: https://seo-vacancy.eu/privacy-policy#ai-agents
`

/** Names copied from our examples without being filled in. */
const PLACEHOLDERS = /^[<{]?your[\s_-]*(name|product|agent)[>}]?$/i

/** The name given in ?agent= or X-Agent-Name, as sent (trimmed, max 200 characters), or '' if none. */
export function claimedAgentName(headers: Headers, searchParams: URLSearchParams): string {
  const name = (searchParams.get('agent') || headers.get('x-agent-name') || '').trim().slice(0, 200)
  return /[\p{L}\p{N}]/u.test(name) && !PLACEHOLDERS.test(name) ? name : ''
}
