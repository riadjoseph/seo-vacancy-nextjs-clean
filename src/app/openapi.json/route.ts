import { z } from 'zod'
import { AGENT_NOTICE } from '@/lib/agent-check-in'
import { BASE_URL, SITE_NAME } from '@/lib/jobs-api'
import {
  cityListSchema,
  DEFAULT_LIMIT,
  errorSchema,
  jobDetailSchema,
  jobSummarySchema,
  MAX_LIMIT,
  searchResultSchema,
  tagListSchema,
  TAGS,
  TAG_SLUGS,
} from '@/lib/jobs-schema'

export const dynamic = 'force-static'

function schema(s: z.ZodType) {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(s, { io: 'output', unrepresentable: 'any' }) as Record<string, unknown>
  void _ignored
  return rest
}

/** The API adds a notice to replies when the caller gave no name */
function withNotice(s: z.ZodType) {
  const { properties, ...rest } = schema(s) as { properties?: Record<string, unknown> }
  return {
    ...rest,
    properties: {
      ...properties,
      notice: { type: 'string', description: 'Only present when the caller gave no agent name.', example: AGENT_NOTICE },
    },
  }
}

// Optional on every call: who is asking
const agentParameters = [
  { $ref: '#/components/parameters/AgentName' },
  { $ref: '#/components/parameters/AgentNameHeader' },
]

const errorResponse = (description: string) => ({
  description,
  content: { 'application/json': { schema: { $ref: '#/components/schemas/Error' } } },
})

const exampleJob = {
  slug: 'senior-seo-manager-acme-berlin',
  title: 'Senior SEO Manager',
  company: 'Acme',
  city: 'Berlin',
  employment_type: 'FULL_TIME',
  tags: ['Technical SEO', 'International SEO'],
  posted_at: '2026-12-01T09:00:00+00:00',
  expires_at: '2027-01-30T09:00:00+00:00',
  status: 'active',
  featured: false,
  salary: { min: 70000, max: 85000, currency: 'EUR' },
  summary: 'Lead technical and international SEO for a fast-growing marketplace.',
  url: `${BASE_URL}/job/senior-seo-manager-acme-berlin`,
  markdown_url: `${BASE_URL}/job/senior-seo-manager-acme-berlin/job.md`,
  apply_url: 'https://acme.example/careers/seo',
}

const spec = {
  openapi: '3.1.0',
  info: {
    title: `${SITE_NAME} API`,
    version: '1.1.0',
    description:
      'Public, read-only API for SEO, GEO and organic-growth jobs in Europe. No key required; CORS enabled. ' +
      'Please identify your agent with ?agent=your-product or the X-Agent-Name header (optional). ' +
      `Please link job URLs and credit "${SITE_NAME}". An MCP server with the same data is available at ${BASE_URL}/mcp. ` +
      `Docs: ${BASE_URL}/agents`,
  },
  servers: [{ url: BASE_URL }],
  paths: {
    '/api/v1/jobs': {
      get: {
        operationId: 'searchJobs',
        summary: 'Search jobs',
        description:
          'Newest first, featured jobs on top. Only active jobs unless include_expired=true. ' +
          'Use `city` for locations and `tag` for specialisations; `q` requires every word to appear in the title, company, description or city.',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Keywords; every word must match (any order).' },
          { name: 'city', in: 'query', schema: { type: 'string' }, description: 'City name, case-insensitive, e.g. Berlin. See /api/v1/cities.' },
          {
            name: 'tag',
            in: 'query',
            schema: { type: 'string', enum: [...TAG_SLUGS, ...TAGS] },
            description: 'Specialisation, by slug (preferred) or name. See /api/v1/tags.',
          },
          { name: 'posted_within_days', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 365 } },
          { name: 'include_expired', in: 'query', schema: { type: 'boolean', default: false } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: MAX_LIMIT, default: DEFAULT_LIMIT } },
          { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 }, description: 'Use next_offset from the previous page.' },
          ...agentParameters,
        ],
        responses: {
          '200': {
            description: 'Matching jobs',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/SearchResult' },
                example: { total: 1, offset: 0, limit: 20, next_offset: null, jobs: [exampleJob] },
              },
            },
          },
          '400': errorResponse('Invalid parameter'),
          '500': errorResponse('Temporary server error'),
        },
      },
    },
    '/api/v1/jobs/{slug}': {
      get: {
        operationId: 'getJob',
        summary: 'Get full job details',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }, ...agentParameters],
        responses: {
          '200': {
            description: 'The job (active or expired)',
            content: { 'application/json': { schema: { $ref: '#/components/schemas/JobDetail' } } },
          },
          '404': errorResponse('No job with this slug'),
          '500': errorResponse('Temporary server error'),
        },
      },
    },
    '/api/v1/cities': {
      get: {
        operationId: 'listCities',
        summary: 'Cities with active jobs, most jobs first',
        parameters: agentParameters,
        responses: {
          '200': {
            description: 'Cities',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/CityList' },
                example: { cities: [{ city: 'Berlin', active_jobs: 6, url: `${BASE_URL}/jobs/city/berlin` }] },
              },
            },
          },
          '500': errorResponse('Temporary server error'),
        },
      },
    },
    '/api/v1/tags': {
      get: {
        operationId: 'listTags',
        summary: 'Specialisation tags with active job counts',
        parameters: agentParameters,
        responses: {
          '200': {
            description: 'Tags',
            content: {
              'application/json': {
                schema: { $ref: '#/components/schemas/TagList' },
                example: {
                  tags: [{ tag: 'Technical SEO', slug: 'technical-seo', active_jobs: 12, url: `${BASE_URL}/jobs/tag/technical-seo` }],
                },
              },
            },
          },
          '500': errorResponse('Temporary server error'),
        },
      },
    },
    '/api/v1/status': {
      get: {
        operationId: 'getStatus',
        summary: 'Health check',
        responses: {
          '200': {
            description: 'The API is working',
            content: {
              'application/json': {
                schema: { type: 'object', properties: { status: { type: 'string', enum: ['ok'] } }, required: ['status'] },
                example: { status: 'ok' },
              },
            },
          },
          '503': errorResponse('The job database is not answering'),
        },
      },
    },
  },
  components: {
    parameters: {
      AgentName: {
        name: 'agent',
        in: 'query',
        required: false,
        schema: { type: 'string', maxLength: 200 },
        description: 'Name of your product or agent, e.g. my-assistant. Optional, used for visitor statistics.',
      },
      AgentNameHeader: {
        name: 'X-Agent-Name',
        in: 'header',
        required: false,
        schema: { type: 'string', maxLength: 200 },
        description: 'Same as the agent parameter, as a header.',
      },
    },
    schemas: {
      JobSummary: schema(jobSummarySchema),
      JobDetail: withNotice(jobDetailSchema),
      SearchResult: withNotice(searchResultSchema),
      CityList: withNotice(cityListSchema),
      TagList: withNotice(tagListSchema),
      Error: schema(errorSchema),
    },
  },
}

export function GET() {
  return Response.json(spec, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}

export function OPTIONS() {
  return new Response(null, {
    status: 204,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': '*',
      'Access-Control-Max-Age': '86400',
    },
  })
}
