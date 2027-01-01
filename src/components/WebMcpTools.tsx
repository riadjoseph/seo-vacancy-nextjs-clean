'use client'

// WebMCP: offers the job search to AI agents built into the visitor's browser. Renders nothing, and does nothing in
// browsers without it. https://webmachinelearning.github.io/webmcp/
import { useEffect } from 'react'

type Input = Record<string, unknown>
interface Tool {
  name: string
  title: string
  description: string
  inputSchema: object
  outputSchema: object
  execute: (input: Input) => Promise<unknown>
}

/** Current standard */
interface ToolManager {
  registerTool(tool: object): Promise<void>
}
/** Chrome's earlier version */
interface ModelContext {
  registerTool(tool: object): Promise<void> | void
}

async function api(path: string, params: Input = {}) {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  }
  const query = search.toString()
  const res = await fetch(`/api/v1/${path}${query ? `?${query}` : ''}`, { headers: { 'X-Agent-Name': 'webmcp' } })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error ?? `The job search answered ${res.status}`)
  return data
}

const noInput = { type: 'object', properties: {} }

const TOOLS: Tool[] = [
  {
    name: 'search_jobs',
    title: 'Search SEO & GEO jobs in Europe',
    description:
      'Search current SEO, GEO (AI search) and organic-growth jobs in Europe, newest first. All filters are optional ' +
      'and combined. Put places in city and specialisations in tag rather than in query.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', maxLength: 100, description: 'One to three keywords: job title, company or skill. Every word must match.' },
        city: { type: 'string', description: 'City name, e.g. Berlin. See list_cities.' },
        tag: { type: 'string', description: 'Specialisation slug, e.g. technical-seo. See list_tags.' },
        posted_within_days: { type: 'integer', minimum: 1, maximum: 365 },
        limit: { type: 'integer', minimum: 1, maximum: 50, description: 'Default 20' },
        offset: { type: 'integer', minimum: 0, description: 'next_offset from the previous result' },
      },
    },
    outputSchema: {
      type: 'object',
      properties: {
        total: { type: 'integer' },
        next_offset: { type: ['integer', 'null'] },
        jobs: { type: 'array', items: { type: 'object' }, description: 'Each has slug, title, company, city, salary, url and apply_url' },
      },
      required: ['total', 'jobs'],
    },
    execute: ({ query, city, tag, posted_within_days, limit, offset }) =>
      api('jobs', { q: query, city, tag, posted_within_days, limit, offset }),
  },
  {
    name: 'get_job',
    title: 'Get full job details',
    description: 'Full details of one job: description, company, salary if published, and where to apply.',
    inputSchema: {
      type: 'object',
      properties: { slug: { type: 'string', description: 'The slug from search_jobs' } },
      required: ['slug'],
    },
    outputSchema: { type: 'object' },
    execute: ({ slug }) => api(`jobs/${encodeURIComponent(String(slug ?? ''))}`),
  },
  {
    name: 'list_cities',
    title: 'List cities with open jobs',
    description: 'Cities that have open jobs, with the number of jobs in each.',
    inputSchema: noInput,
    outputSchema: { type: 'object', properties: { cities: { type: 'array', items: { type: 'object' } } }, required: ['cities'] },
    execute: () => api('cities'),
  },
  {
    name: 'list_tags',
    title: 'List SEO specialisations',
    description: 'Specialisations such as Technical SEO, with the number of open jobs in each.',
    inputSchema: noInput,
    outputSchema: { type: 'object', properties: { tags: { type: 'array', items: { type: 'object' } } }, required: ['tags'] },
    execute: () => api('tags'),
  },
]

// Tools stay for the life of the page, and a name can only be registered once
let registered = false

export function WebMcpTools() {
  useEffect(() => {
    const { toolManager } = window as unknown as { toolManager?: ToolManager }
    const { modelContext } = document as unknown as { modelContext?: ModelContext }
    if (registered || (!toolManager?.registerTool && !modelContext?.registerTool)) return
    registered = true

    for (const { name, title, description, inputSchema, outputSchema, execute } of TOOLS) {
      const register = async () => {
        if (toolManager?.registerTool) {
          // Job ads are written by employers, hence "untrusted"
          const annotations = { effectHint: 'none', outputTrustHint: 'untrusted', audienceHint: 'user' }
          const naturalLanguageProperties = { title, description, inputSchema, outputSchema, annotations }
          await toolManager.registerTool({ name, naturalLanguageProperties, execute })
        } else {
          const annotations = { readOnlyHint: true, untrustedContentHint: true }
          await modelContext?.registerTool({ name, title, description, inputSchema, annotations, execute })
        }
      }
      // An extra for agents: never let it disturb the page
      register().catch((e) => console.debug(`WebMCP tool ${name} not registered`, e))
    }
  }, [])

  return null
}
