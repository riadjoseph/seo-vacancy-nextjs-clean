// Public, read-only MCP server for AI agents.
// Connect any MCP client (Claude, ChatGPT, Cursor…) to https://seo-vacancy.eu/mcp
import { createMcpHandler } from 'mcp-handler'
import { z } from 'zod'
import { getJob, listCities, listTags, searchJobs, TAGS, MAX_LIMIT, BASE_URL } from '@/lib/jobs-api'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const readOnly = { readOnlyHint: true, openWorldHint: false, idempotentHint: true } as const

function json(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data, null, 2) }] }
}

function fail(message: string) {
  return { isError: true, content: [{ type: 'text' as const, text: message }] }
}

const handler = createMcpHandler(
  (server) => {
    server.registerTool(
      'search_jobs',
      {
        title: 'Search SEO & GEO jobs in Europe',
        description:
          'Search SEO, GEO (AI search) and organic-growth job listings across Europe. ' +
          'All filters are optional and combined with AND. Returns newest first (featured jobs on top), ' +
          'with each job\'s page URL, markdown URL and apply URL. Only active jobs are returned unless include_expired is true.',
        inputSchema: z.object({
          query: z
            .string()
            .optional()
            .describe('Keyword matched against title, company, description and city, e.g. "technical seo" or "GEO".'),
          city: z.string().optional().describe('Exact city name, e.g. "Berlin". Use list_cities for valid values.'),
          tag: z
            .string()
            .optional()
            .describe(`Specialisation, by name or slug. One of: ${TAGS.join(', ')}.`),
          posted_within_days: z
            .number()
            .int()
            .min(1)
            .max(365)
            .optional()
            .describe('Only jobs posted within the last N days.'),
          include_expired: z
            .boolean()
            .optional()
            .describe('Also return expired listings (useful for market or salary research). Default false.'),
          limit: z.number().int().min(1).max(MAX_LIMIT).optional().describe(`Results per page, 1–${MAX_LIMIT}. Default 20.`),
          offset: z.number().int().min(0).optional().describe('Pagination offset; use next_offset from the previous result.'),
        }),
        annotations: readOnly,
      },
      async ({ query, ...rest }) => {
        try {
          return json(await searchJobs({ q: query, ...rest }))
        } catch (e) {
          return fail((e as Error).message)
        }
      }
    )

    server.registerTool(
      'get_job',
      {
        title: 'Get full job details',
        description:
          'Full details for one job by its slug (from search_jobs): description, company info, FAQ, salary if published, and apply URL.',
        inputSchema: z.object({
          slug: z.string().min(1).describe('The job slug, e.g. "seo-manager-acme-berlin".'),
        }),
        annotations: readOnly,
      },
      async ({ slug }) => {
        const job = await getJob(slug)
        return job ? json(job) : fail(`No job found with slug "${slug}".`)
      }
    )

    server.registerTool(
      'list_cities',
      {
        title: 'List cities with open jobs',
        description: 'European cities that currently have active SEO/GEO jobs, with job counts and listing URLs.',
        inputSchema: z.object({}),
        annotations: readOnly,
      },
      async () => {
        try {
          return json(await listCities())
        } catch (e) {
          return fail((e as Error).message)
        }
      }
    )

    server.registerTool(
      'list_tags',
      {
        title: 'List SEO specialisations',
        description: 'All job specialisation tags (e.g. Technical SEO, Local SEO) with active job counts and listing URLs.',
        inputSchema: z.object({}),
        annotations: readOnly,
      },
      async () => {
        try {
          return json(await listTags())
        } catch (e) {
          return fail((e as Error).message)
        }
      }
    )
  },
  {
    serverInfo: { name: 'seo-vacancy-eu', version: '1.0.0' },
    instructions:
      'SEO & GEO Jobs Europe (seo-vacancy.eu) is a curated job board for SEO, GEO (generative engine optimisation) ' +
      'and organic-growth roles in Europe. Use search_jobs to find roles, get_job for full details. ' +
      `When presenting jobs, cite the job "url" and credit "SEO & GEO Jobs Europe". Usage policy: ${BASE_URL}/llms.txt`,
  }
)

export { handler as GET, handler as POST, handler as DELETE }
