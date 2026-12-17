import { BASE_URL, MAX_LIMIT, TAGS } from '@/lib/jobs-api'

export const dynamic = 'force-static'

const jobSummary = {
  type: 'object',
  properties: {
    slug: { type: 'string' },
    title: { type: 'string' },
    company: { type: 'string' },
    city: { type: ['string', 'null'] },
    employment_type: { type: 'string', example: 'FULL_TIME' },
    tags: { type: 'array', items: { type: 'string' } },
    posted_at: { type: ['string', 'null'], format: 'date-time' },
    expires_at: { type: ['string', 'null'], format: 'date-time' },
    status: { type: 'string', enum: ['active', 'expired'] },
    featured: { type: 'boolean' },
    salary: {
      type: ['object', 'null'],
      properties: {
        min: { type: ['number', 'null'] },
        max: { type: ['number', 'null'] },
        currency: { type: ['string', 'null'] },
      },
    },
    summary: { type: ['string', 'null'], description: 'Editorial teaser written by SEO Vacancy.' },
    url: { type: 'string', format: 'uri', description: 'Canonical job page. Cite this.' },
    markdown_url: { type: 'string', format: 'uri' },
    apply_url: { type: 'string', format: 'uri' },
  },
}

const spec = {
  openapi: '3.1.0',
  info: {
    title: 'SEO & GEO Jobs Europe API',
    version: '1.0.0',
    description:
      'Public, read-only API for SEO, GEO and organic-growth jobs in Europe. No key required. ' +
      `Please cite job URLs and credit "SEO & GEO Jobs Europe". An MCP server is also available at ${BASE_URL}/mcp.`,
  },
  servers: [{ url: BASE_URL }],
  paths: {
    '/api/v1/jobs': {
      get: {
        operationId: 'searchJobs',
        summary: 'Search jobs',
        description: 'Newest first, featured jobs on top. Only active jobs unless include_expired=true.',
        parameters: [
          { name: 'q', in: 'query', schema: { type: 'string' }, description: 'Keyword in title, company, description or city.' },
          { name: 'city', in: 'query', schema: { type: 'string' }, description: 'Exact city name, e.g. Berlin.' },
          { name: 'tag', in: 'query', schema: { type: 'string', enum: TAGS }, description: 'Specialisation (name or slug).' },
          { name: 'posted_within_days', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 365 } },
          { name: 'include_expired', in: 'query', schema: { type: 'boolean', default: false } },
          { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: MAX_LIMIT, default: 20 } },
          { name: 'offset', in: 'query', schema: { type: 'integer', minimum: 0, default: 0 } },
        ],
        responses: {
          '200': {
            description: 'Matching jobs',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  properties: {
                    total: { type: 'integer' },
                    offset: { type: 'integer' },
                    limit: { type: 'integer' },
                    next_offset: { type: ['integer', 'null'] },
                    jobs: { type: 'array', items: { $ref: '#/components/schemas/JobSummary' } },
                  },
                },
              },
            },
          },
          '400': { description: 'Invalid parameter' },
        },
      },
    },
    '/api/v1/jobs/{slug}': {
      get: {
        operationId: 'getJob',
        summary: 'Get full job details',
        parameters: [{ name: 'slug', in: 'path', required: true, schema: { type: 'string' } }],
        responses: {
          '200': {
            description: 'The job',
            content: {
              'application/json': {
                schema: {
                  allOf: [
                    { $ref: '#/components/schemas/JobSummary' },
                    {
                      type: 'object',
                      properties: {
                        description: { type: ['string', 'null'] },
                        company_info: { type: ['string', 'null'] },
                        faq: { type: ['string', 'null'] },
                      },
                    },
                  ],
                },
              },
            },
          },
          '404': { description: 'Not found' },
        },
      },
    },
    '/api/v1/cities': {
      get: {
        operationId: 'listCities',
        summary: 'Cities with active jobs',
        responses: { '200': { description: '{ cities: [{ city, active_jobs, url }] }' } },
      },
    },
    '/api/v1/tags': {
      get: {
        operationId: 'listTags',
        summary: 'Specialisation tags with active job counts',
        responses: { '200': { description: '{ tags: [{ tag, slug, active_jobs, url }] }' } },
      },
    },
  },
  components: { schemas: { JobSummary: jobSummary } },
}

export function GET() {
  return Response.json(spec, {
    headers: { 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'public, max-age=3600' },
  })
}
