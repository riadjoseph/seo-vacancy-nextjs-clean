// A2A 1.0 agent (JSON-RPC): another agent sends a message, this one answers at once with matching jobs.
// Stateless and read-only: no AI model, no tasks, nothing stored. Card: /.well-known/agent-card.json
import { z } from 'zod'
import { A2A_VERSION, OUTPUT_MODES } from '@/lib/a2a'
import { answerJobQuestion, MAX_QUESTION_LENGTH, type JobFilters } from '@/lib/job-query'
import { BASE_URL, getJob, InvalidInputError, searchJobs } from '@/lib/jobs-api'
import { describeFilters, inline, jobListMarkdown } from '@/lib/jobs-markdown'
import { searchInputSchema, type SearchResult } from '@/lib/jobs-schema'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const MAX_BODY_LENGTH = 20_000
const HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, A2A-Version, A2A-Extensions, X-Agent-Name',
}

// ---------- Errors ----------

const INVALID_REQUEST = -32600
const INVALID_PARAMS = -32602
/** Errors defined by A2A, with the reason it asks for in error.data */
const A2A_ERRORS = {
  TASK_NOT_FOUND: -32001,
  PUSH_NOTIFICATION_NOT_SUPPORTED: -32003,
  UNSUPPORTED_OPERATION: -32004,
  CONTENT_TYPE_NOT_SUPPORTED: -32005,
  VERSION_NOT_SUPPORTED: -32009,
} as const

class RpcError extends Error {
  constructor(public code: number, message: string, public data?: object[]) {
    super(message)
  }
}

function a2aError(reason: keyof typeof A2A_ERRORS, message: string, metadata?: Record<string, string>) {
  return new RpcError(A2A_ERRORS[reason], message, [
    { '@type': 'type.googleapis.com/google.rpc.ErrorInfo', reason, domain: 'a2a-protocol.org', ...(metadata && { metadata }) },
  ])
}

function invalidParams(issues: { path: PropertyKey[]; message: string }[], prefix = '') {
  const fieldViolations = issues.map((i) => ({ field: prefix + i.path.join('.'), description: i.message }))
  const text = fieldViolations.map((v) => (v.field ? `${v.field}: ${v.description}` : v.description)).join('; ')
  return new RpcError(INVALID_PARAMS, `Invalid parameters. ${text}`.slice(0, 500), [
    { '@type': 'type.googleapis.com/google.rpc.BadRequest', fieldViolations },
  ])
}

// ---------- SendMessage ----------

const sendMessageSchema = z.object({
  message: z.object({
    messageId: z.string().min(1).max(200),
    role: z.literal('ROLE_USER'),
    parts: z
      .array(z.object({ text: z.string().optional(), data: z.unknown().optional(), raw: z.unknown().optional(), url: z.unknown().optional() }))
      .min(1)
      .max(20),
    contextId: z.string().max(200).optional(),
    taskId: z.string().max(200).optional(),
  }),
  configuration: z.object({ acceptedOutputModes: z.array(z.string()).optional() }).optional(),
})
const slugSchema = z.strictObject({ slug: z.string().min(1).max(300) })
const filtersSchema = searchInputSchema.strict()

interface Answer {
  text: string
  data: object
}

function searchAnswer(result: SearchResult, filters: JobFilters, notes: string[] = []): Answer {
  const understood = describeFilters(filters)
  const lines = [
    `${result.total} open job${result.total === 1 ? '' : 's'}${understood ? ` (${understood})` : ', newest first'}.` +
      (result.jobs.length < result.total ? ` Showing ${result.jobs.length}.` : ''),
    ...notes,
    ...(result.jobs.length ? [jobListMarkdown(result.jobs)] : []),
  ]
  return { text: lines.join('\n\n'), data: { filters, ...result } }
}

async function jobAnswer(slug: string): Promise<Answer> {
  const job = await getJob(slug)
  if (!job) return { text: `No job has the slug "${inline(slug)}".`, data: { job: null } }
  // The full text stays in one place, the job's own Markdown page
  const facts = { ...job, description: undefined }
  const more = job.markdown_url ? `Full details: ${job.markdown_url}` : 'This job has expired.'
  return { text: `${jobListMarkdown([job])}\n\n${more}\n\nApply: ${job.apply_url}`, data: { job: facts } }
}

async function textAnswer(text: string): Promise<Answer> {
  const slug = text.match(/\/job\/([\p{L}\p{N}_-]+)/u)?.[1]
  if (slug && text.includes(new URL(BASE_URL).host)) return jobAnswer(slug)

  if (text.length > MAX_QUESTION_LENGTH)
    throw new RpcError(INVALID_PARAMS, `Message too long: send one sentence of up to ${MAX_QUESTION_LENGTH} characters, or a data part with filters.`)
  const { filters, dropped, result } = await answerJobQuestion(text)
  const notes: string[] = []
  if (dropped) notes.push(`No job matches "${inline(dropped)}" as well, so these keywords were left out.`)
  else if (!Object.keys(filters).length)
    notes.push('I only search jobs, and found no city, specialisation, period or keyword in your message. Try "technical SEO jobs in Berlin from the last two weeks".')
  else if (!result.total) notes.push('I only search SEO and GEO jobs in Europe. Try fewer keywords, or only a city or a specialisation.')
  const answer = searchAnswer(result, filters, notes)
  return dropped ? { ...answer, data: { ...answer.data, dropped_keywords: dropped } } : answer
}

async function dataAnswer(data: unknown): Promise<Answer> {
  if (data && typeof data === 'object' && 'slug' in data) {
    const bySlug = slugSchema.safeParse(data)
    if (!bySlug.success) throw invalidParams(bySlug.error.issues, 'message.parts.data.')
    return jobAnswer(bySlug.data.slug)
  }
  const filters = filtersSchema.safeParse(data)
  if (!filters.success) throw invalidParams(filters.error.issues, 'message.parts.data.')
  const result = await searchJobs(filters.data)
  const { query, city, tag, posted_within_days } = filters.data
  return searchAnswer(result, JSON.parse(JSON.stringify({ query, city, tag, posted_within_days })))
}

async function sendMessage(params: unknown) {
  const parsed = sendMessageSchema.safeParse(params)
  if (!parsed.success) throw invalidParams(parsed.error.issues)
  const { message, configuration } = parsed.data
  if (message.taskId) throw a2aError('TASK_NOT_FOUND', 'Task not found: this agent answers directly and keeps no tasks.', { taskId: message.taskId })
  if (message.parts.some((p) => p.raw !== undefined || p.url !== undefined))
    throw a2aError('CONTENT_TYPE_NOT_SUPPORTED', 'Files are not supported: send text, or a data part with filters.')

  const accepted = configuration?.acceptedOutputModes
  const accepts = (type: string) => !accepted?.length || accepted.some((m) => m === type || m === '*/*')
  // Markdown is readable as plain text too
  const wantsText = accepts('text/markdown') || accepts('text/plain')
  const wantsData = accepts('application/json')
  if (!wantsText && !wantsData) throw a2aError('CONTENT_TYPE_NOT_SUPPORTED', `This agent answers in ${OUTPUT_MODES.join(' and ')}.`)

  // Exact filters win over a sentence
  const data = message.parts.find((p) => p.data !== undefined)?.data
  const text = message.parts.map((p) => p.text ?? '').join(' ').trim()
  if (data === undefined && !text) throw invalidParams([{ path: ['message', 'parts'], message: 'Send text or a data part' }])
  const answer = data !== undefined ? await dataAnswer(data) : await textAnswer(text)

  return {
    message: {
      messageId: crypto.randomUUID(),
      ...(message.contextId && { contextId: message.contextId }),
      role: 'ROLE_AGENT',
      parts: [
        ...(wantsText ? [{ text: answer.text, mediaType: accepts('text/markdown') ? 'text/markdown' : 'text/plain' }] : []),
        ...(wantsData ? [{ data: answer.data, mediaType: 'application/json' }] : []),
      ],
    },
  }
}

// ---------- JSON-RPC ----------

async function call(method: string, params: unknown): Promise<object> {
  switch (method) {
    case 'SendMessage':
      return sendMessage(params)
    case 'ListTasks':
      return { tasks: [], nextPageToken: '', pageSize: 50, totalSize: 0 }
    case 'GetTask':
    case 'CancelTask': {
      const id = (params as { id?: unknown } | null | undefined)?.id
      if (typeof id !== 'string' || !id) throw invalidParams([{ path: ['id'], message: 'Required' }])
      throw a2aError('TASK_NOT_FOUND', 'Task not found: this agent answers directly and keeps no tasks.', { taskId: id.slice(0, 200) })
    }
    case 'SendStreamingMessage':
    case 'SubscribeToTask':
      throw a2aError('UNSUPPORTED_OPERATION', 'Streaming is not supported: use SendMessage.')
    case 'GetExtendedAgentCard':
      throw a2aError('UNSUPPORTED_OPERATION', 'There is no extended card: the public card is complete.')
    case 'CreateTaskPushNotificationConfig':
    case 'GetTaskPushNotificationConfig':
    case 'ListTaskPushNotificationConfigs':
    case 'DeleteTaskPushNotificationConfig':
      throw a2aError('PUSH_NOTIFICATION_NOT_SUPPORTED', 'Push notifications are not supported.')
    default:
      throw new RpcError(-32601, `Method not found. This agent answers SendMessage (A2A ${A2A_VERSION}).`)
  }
}

export async function POST(request: Request) {
  let id: string | number | null = null
  const send = (body: object) => Response.json({ jsonrpc: '2.0', id, ...body }, { headers: HEADERS })
  try {
    const raw = await request.text()
    if (raw.length > MAX_BODY_LENGTH) throw new RpcError(INVALID_REQUEST, 'Request too large.')
    let body: { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: unknown } | null
    try {
      body = JSON.parse(raw)
    } catch {
      throw new RpcError(-32700, 'Invalid JSON.')
    }
    if (typeof body?.id === 'string' || typeof body?.id === 'number') id = body.id
    if (!body || Array.isArray(body) || body.jsonrpc !== '2.0' || typeof body.method !== 'string' || id === null)
      throw new RpcError(INVALID_REQUEST, 'Send one JSON-RPC 2.0 request with "jsonrpc", "id", "method" and "params".')

    // A2A: a request without a version speaks 0.3
    const version = request.headers.get('a2a-version') || new URL(request.url).searchParams.get('A2A-Version') || '0.3'
    if (!/^1\.0(\.\d+)?$/.test(version.trim()))
      throw a2aError('VERSION_NOT_SUPPORTED', `This agent speaks A2A ${A2A_VERSION}. Send the header "A2A-Version: ${A2A_VERSION}" and the method SendMessage.`, {
        requestedVersion: version.slice(0, 20),
        supportedVersions: A2A_VERSION,
      })
    return send({ result: await call(body.method, body.params) })
  } catch (e) {
    if (e instanceof InvalidInputError) return send({ error: { code: INVALID_PARAMS, message: e.message } })
    if (e instanceof RpcError) return send({ error: { code: e.code, message: e.message, ...(e.data && { data: e.data }) } })
    console.error('POST /a2a', e)
    return send({ error: { code: -32603, message: 'Temporary server error, please retry in a minute.' } })
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: HEADERS })
}

/** Someone opened the address in a browser, or an agent is looking for the card */
export function GET() {
  return Response.json(
    { error: `This is an A2A ${A2A_VERSION} agent: send it JSON-RPC requests with POST.`, agent_card: `${BASE_URL}/.well-known/agent-card.json` },
    { status: 405, headers: { ...HEADERS, Allow: 'POST, OPTIONS' } }
  )
}
