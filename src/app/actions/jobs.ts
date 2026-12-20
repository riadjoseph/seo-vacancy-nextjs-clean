'use server'

// Server actions used by the post-job and edit-job forms.
// They run on the server with the user's cookie session, so validation can't be
// skipped, and the database rules (RLS + protect_job_columns) still apply.
import { createClient } from '@/lib/supabase/server'
import {
  createJobPosting,
  updateJobPosting,
  JobPostingError,
  type JobPostingErrorCode,
  type JobPostingResult,
} from '@/lib/job-posting'

export type JobActionResult =
  | { ok: true; job: JobPostingResult }
  | { ok: false; code: JobPostingErrorCode | 'auth'; message: string; fields?: Record<string, string> }

async function withUser(run: (ctx: Parameters<typeof createJobPosting>[0]) => Promise<JobPostingResult>): Promise<JobActionResult> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { ok: false, code: 'auth', message: 'You must be signed in.' }

  try {
    return { ok: true, job: await run({ supabase, userId: user.id }) }
  } catch (e) {
    if (e instanceof JobPostingError) return { ok: false, code: e.code, message: e.message, fields: e.fields }
    console.error('Job action failed:', e)
    return { ok: false, code: 'db_error', message: 'Unexpected error, please try again.' }
  }
}

export async function createJobAction(input: unknown): Promise<JobActionResult> {
  return withUser((ctx) => createJobPosting(ctx, input))
}

export async function updateJobAction(id: string, input: unknown): Promise<JobActionResult> {
  if (typeof id !== 'string' || !id) return { ok: false, code: 'invalid_input', message: 'Missing job id' }
  return withUser((ctx) => updateJobPosting(ctx, id, input))
}
