// A2A (Agent2Agent) 1.0: the card that tells other agents what ours can do. The agent itself is at /a2a.
import { PUBLIC_AGENT_URL } from '@/lib/agents-status'
import { AGENT_CHECK_IN_REQUEST } from '@/lib/agent-check-in'
import { BASE_URL, SITE_NAME } from '@/lib/jobs-api'
import { MAX_QUESTION_LENGTH } from '@/lib/job-query'
import serverJson from '../../server.json'

export const A2A_VERSION = '1.0'
export const INPUT_MODES = ['text/plain', 'application/json']
export const OUTPUT_MODES = ['text/markdown', 'application/json']

export const AGENT_CARD = {
  name: `${SITE_NAME} job search`,
  description:
    'Finds current SEO, GEO (AI search) and organic-growth jobs in Europe. Read-only, free, no account. ' +
    'It works with fixed rules, not an AI model: it understands job searches in simple English and nothing else, ' +
    `and every answer shows the filters it used. ${AGENT_CHECK_IN_REQUEST}`,
  supportedInterfaces: [{ url: PUBLIC_AGENT_URL, protocolBinding: 'JSONRPC', protocolVersion: A2A_VERSION }],
  provider: { organization: SITE_NAME, url: BASE_URL },
  version: serverJson.version,
  documentationUrl: `${BASE_URL}/agents`,
  iconUrl: `${BASE_URL}/icon-512.png`,
  capabilities: { streaming: false, pushNotifications: false, extendedAgentCard: false },
  defaultInputModes: INPUT_MODES,
  defaultOutputModes: OUTPUT_MODES,
  skills: [
    {
      id: 'search_jobs',
      name: 'Search jobs',
      description:
        `Send one sentence (up to ${MAX_QUESTION_LENGTH} characters) with a city, a specialisation, a period or keywords. ` +
        'For exact filters, send a data part instead: {"query", "city", "tag", "posted_within_days", "include_expired", "limit", "offset"}, all optional.',
      tags: ['jobs', 'seo', 'geo', 'europe', 'search'],
      examples: [
        'Technical SEO jobs in Berlin from the last two weeks',
        'GEO jobs in London',
        '{"tag": "content-seo", "city": "Paris", "limit": 5}',
      ],
    },
    {
      id: 'get_job',
      name: 'Get one job',
      description: `Send the address of a job on ${new URL(BASE_URL).host}, or a data part {"slug": "..."} with the slug from a search result.`,
      tags: ['jobs', 'seo', 'details'],
      examples: [`${BASE_URL}/job/{slug}`, '{"slug": "..."}'],
    },
  ],
}
