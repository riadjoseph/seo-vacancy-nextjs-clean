// Signed-in MCP server for employers: https://seo-vacancy.eu/mcp/employer
// Same read tools as /mcp, plus posting and managing your own jobs.
// Sign-in uses Supabase Auth as the OAuth 2.1 server: the MCP client discovers it via
// /.well-known/oauth-protected-resource/mcp/employer, the user signs in (or signs up) on
// seo-vacancy.eu and approves access on /oauth/consent.
import { createMcpHandler, withMcpAuth } from 'mcp-handler'
import type { AuthInfo } from '@modelcontextprotocol/server'
import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import type { Database } from '@/lib/supabase/types'
import { SITE_NAME } from '@/lib/jobs-api'
import { MCP_CORS_HEADERS, registerReadTools, withCors } from '@/lib/mcp-read-tools'
import {
  closeJobPosting,
  createJobPosting,
  jobPostingToolShape,
  JobPostingError,
  listMyJobPostings,
  updateJobPosting,
  validateJobPosting,
  type JobPostingContext,
} from '@/lib/job-posting'

export const dynamic = 'force-dynamic'
export const maxDuration = 30

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

/** Supabase client that acts as the signed-in user, so RLS and the protect_job_columns trigger apply. */
function userClient(token: string) {
  return createSupabaseClient<Database>(SUPABASE_URL, SUPABASE_ANON_KEY, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
}

function decodeClaims(token: string): Record<string, unknown> {
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString('utf8'))
  } catch {
    return {}
  }
}

/** Validates the bearer token with Supabase Auth (works with any signing key type). */
async function verifyToken(_req: Request, bearerToken?: string): Promise<AuthInfo | undefined> {
  if (!bearerToken) return undefined
  const { data, error } = await userClient(bearerToken).auth.getUser(bearerToken)
  if (error || !data.user) return undefined
  const claims = decodeClaims(bearerToken)
  return {
    token: bearerToken,
    clientId: typeof claims.client_id === 'string' ? claims.client_id : 'supabase-session',
    scopes: typeof claims.scope === 'string' ? claims.scope.split(' ') : [],
    expiresAt: typeof claims.exp === 'number' ? claims.exp : undefined,
    extra: { userId: data.user.id, email: data.user.email ?? null },
  }
}

function contextFrom(extra: unknown): JobPostingContext & { email: string | null } {
  const e = extra as { http?: { authInfo?: AuthInfo }; authInfo?: AuthInfo } | undefined
  const auth = e?.http?.authInfo ?? e?.authInfo
  const userId = auth?.extra?.userId
  if (!auth || typeof userId !== 'string') throw new JobPostingError('invalid_input', 'Not signed in. Reconnect the connector to sign in.')
  return { supabase: userClient(auth.token), userId, email: (auth.extra?.email as string | null) ?? null }
}

const ok = (summary: string, data: unknown) => ({
  content: [{ type: 'text' as const, text: `${summary}\n\n${JSON.stringify(data, null, 2)}` }],
})

function failPosting(e: unknown) {
  if (e instanceof JobPostingError) {
    const fields = e.fields ? `\n${Object.entries(e.fields).map(([k, v]) => `- ${k}: ${v}`).join('\n')}` : ''
    return { isError: true as const, content: [{ type: 'text' as const, text: `${e.message}${fields}` }] }
  }
  console.error('Employer MCP tool failed:', e)
  return { isError: true as const, content: [{ type: 'text' as const, text: 'Temporary server error, please retry.' }] }
}

const jobInput = z.object(jobPostingToolShape)
const jobId = z.string().uuid().describe('The job id, from post_job or list_my_jobs.')

const mcpHandler = createMcpHandler(
  (server) => {
    registerReadTools(server)

    server.registerTool(
      'my_account',
      {
        title: 'My employer account',
        description:
          'Who is signed in, how many jobs they have, and whether their next post goes live immediately or waits for review.',
        inputSchema: z.object({}),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (_args, extra) => {
        try {
          const ctx = contextFrom(extra)
          const jobs = await listMyJobPostings(ctx, 200)
          const published = jobs.filter((j) => j.status === 'published').length
          return ok('Signed-in account:', {
            email: ctx.email,
            jobs_total: jobs.length,
            published,
            pending_review: jobs.filter((j) => j.status === 'pending_review').length,
            next_post: published > 0 ? 'goes live immediately' : 'waits for a quick manual review (first post)',
          })
        } catch (e) {
          return failPosting(e)
        }
      }
    )

    server.registerTool(
      'preview_job',
      {
        title: 'Check a job before posting',
        description:
          'Validates a job ad without saving it and returns the cleaned-up fields, or the list of problems to fix. ' +
          'Always call this first, show the result to the user, and only call post_job after they confirm. ' +
          'Fill the fields from the job ad the user gives you; ask the user for anything missing (e.g. salary or apply link) rather than inventing it.',
        inputSchema: jobInput,
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (args) => {
        try {
          const job = validateJobPosting(args)
          return ok('Looks good. Show this to the user and ask them to confirm before calling post_job.', job)
        } catch (e) {
          return failPosting(e)
        }
      }
    )

    server.registerTool(
      'post_job',
      {
        title: 'Post a job',
        description:
          `Publishes a job on ${SITE_NAME} under the signed-in account. Only call after the user confirmed the preview_job result. ` +
          'A new account’s first job waits for a quick manual review; later jobs go live immediately. ' +
          'Returns the job id, public URL and status.',
        inputSchema: jobInput,
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: true },
      },
      async (args, extra) => {
        try {
          const job = await createJobPosting(contextFrom(extra), args)
          const summary =
            job.status === 'pending_review'
              ? `Saved. This is the account's first job, so it will go live at ${job.url} after a quick review (usually within a day).`
              : `Published: ${job.url}`
          return ok(summary, job)
        } catch (e) {
          return failPosting(e)
        }
      }
    )

    server.registerTool(
      'list_my_jobs',
      {
        title: 'List my jobs',
        description: 'The signed-in user’s own jobs, newest first, with status (published, pending_review, rejected) and expiry.',
        inputSchema: z.object({}),
        annotations: { readOnlyHint: true, openWorldHint: false },
      },
      async (_args, extra) => {
        try {
          const jobs = await listMyJobPostings(contextFrom(extra))
          return ok(`${jobs.length} job(s):`, jobs)
        } catch (e) {
          return failPosting(e)
        }
      }
    )

    server.registerTool(
      'update_job',
      {
        title: 'Edit one of my jobs',
        description:
          'Changes fields of one of the user’s own jobs; send only the fields to change. The URL (slug) never changes. ' +
          'Setting duration_days restarts the listing period from today. Confirm the changes with the user first.',
        inputSchema: z.object({ id: jobId, ...Object.fromEntries(Object.entries(jobPostingToolShape).map(([k, v]) => [k, v.optional()])) }),
        annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: true },
      },
      async (args, extra) => {
        try {
          const { id, ...fields } = args as { id: string } & Record<string, unknown>
          const job = await updateJobPosting(contextFrom(extra), id, fields)
          return ok(`Updated: ${job.url}`, job)
        } catch (e) {
          return failPosting(e)
        }
      }
    )

    server.registerTool(
      'close_job',
      {
        title: 'Take one of my jobs down',
        description: 'Expires one of the user’s own jobs now, e.g. when the position is filled. Confirm with the user first.',
        inputSchema: z.object({ id: jobId }),
        annotations: { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: true },
      },
      async ({ id }, extra) => {
        try {
          const job = await closeJobPosting(contextFrom(extra), id)
          return ok('Closed. The job no longer appears in listings.', job)
        } catch (e) {
          return failPosting(e)
        }
      }
    )
  },
  {
    serverInfo: { name: 'seo-vacancy-eu-employer', version: '1.0.0' },
    instructions:
      `${SITE_NAME} (seo-vacancy.eu) is a curated job board for SEO, GEO and organic-growth roles in Europe. ` +
      'This server lets the signed-in employer post and manage their own job ads. To post: gather the job details ' +
      '(the user can paste the ad or describe it), call preview_job, show the result, and call post_job only after the ' +
      'user confirms. Never invent salary, apply link or company details: ask. Search tools work as on the public server.',
  }
)

const authedHandler = withMcpAuth(mcpHandler, verifyToken, {
  required: true,
  resourceMetadataPath: '/.well-known/oauth-protected-resource/mcp/employer',
})

async function handler(request: Request) {
  return withCors(await authedHandler(request))
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: MCP_CORS_HEADERS })
}

export { handler as GET, handler as POST, handler as DELETE }
