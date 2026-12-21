// Read-only job tools, shared by the public /mcp server and the signed-in /mcp/employer server.
import { createMcpHandler } from 'mcp-handler'
import { z } from 'zod'
import { getJob, listCities, listTags, searchJobs, InvalidInputError } from '@/lib/jobs-api'
import {
  cityListSchema,
  jobDetailSchema,
  searchInputSchema,
  searchResultSchema,
  tagListSchema,
} from '@/lib/jobs-schema'

export type McpServerLike = Parameters<Parameters<typeof createMcpHandler>[0]>[0]

export const readOnly = { readOnlyHint: true, openWorldHint: false, idempotentHint: true } as const

export const MCP_CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers':
    'Content-Type, Accept, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Last-Event-ID',
  'Access-Control-Expose-Headers': 'Mcp-Session-Id, Mcp-Protocol-Version, WWW-Authenticate',
  'Access-Control-Max-Age': '86400',
}

export function withCors(response: Response): Response {
  const headers = new Headers(response.headers)
  for (const [k, v] of Object.entries(MCP_CORS_HEADERS)) headers.set(k, v)
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers })
}

export function fail(e: unknown) {
  const message =
    e instanceof InvalidInputError ? e.message : `Temporary server error, please retry. (${(e as Error).message})`
  return { isError: true as const, content: [{ type: 'text' as const, text: message }] }
}

export function registerReadTools(server: McpServerLike) {
  server.registerTool(
    'search_jobs',
    {
      title: 'Search SEO & GEO jobs in Europe',
      description:
        'Search SEO, GEO (AI search) and organic-growth job listings across Europe. All filters are optional and ' +
        'combined with AND; results are newest first with featured jobs on top. ' +
        'Tips: put locations in `city` and specialisations (e.g. technical-seo) in `tag` rather than in `query`; ' +
        'keep `query` to a few keywords. Only active jobs are returned unless include_expired is true.',
      inputSchema: searchInputSchema,
      outputSchema: searchResultSchema,
      annotations: readOnly,
    },
    async (args) => {
      try {
        return { structuredContent: await searchJobs(args) }
      } catch (e) {
        return fail(e)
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
        slug: z.string().min(1).max(300).describe('The job slug, e.g. "seo-manager-acme-berlin".'),
      }),
      outputSchema: jobDetailSchema,
      annotations: readOnly,
    },
    async ({ slug }) => {
      try {
        const job = await getJob(slug)
        if (!job) throw new InvalidInputError(`No job found with slug "${slug}". Use search_jobs to find valid slugs.`)
        return { structuredContent: job }
      } catch (e) {
        return fail(e)
      }
    }
  )

  server.registerTool(
    'list_cities',
    {
      title: 'List cities with open jobs',
      description: 'European cities that currently have active SEO/GEO jobs, with job counts and listing URLs. Use the city names as the `city` filter of search_jobs.',
      inputSchema: z.object({}),
      outputSchema: cityListSchema,
      annotations: readOnly,
    },
    async () => {
      try {
        return { structuredContent: await listCities() }
      } catch (e) {
        return fail(e)
      }
    }
  )

  server.registerTool(
    'list_tags',
    {
      title: 'List SEO specialisations',
      description: 'All specialisation tags (e.g. Technical SEO, Local SEO) with active job counts and listing URLs. Use the slugs as the `tag` filter of search_jobs.',
      inputSchema: z.object({}),
      outputSchema: tagListSchema,
      annotations: readOnly,
    },
    async () => {
      try {
        return { structuredContent: await listTags() }
      } catch (e) {
        return fail(e)
      }
    }
  )
}
