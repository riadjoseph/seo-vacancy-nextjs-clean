// Tells the admin that a job is waiting for review, via a Slack or Discord
// incoming webhook (REVIEW_WEBHOOK_URL). Job text is written by users: it is
// escaped for Slack and mentions are disabled for Discord, so it can't ping anyone.
import 'server-only'

export type ReviewJob = {
  id?: string | null
  title?: string | null
  company_name?: string | null
  city?: string | null
  job_url?: string | null
  user_id?: string | null
}

const clip = (s: string | null | undefined, n: number) => {
  const v = (s ?? '').replace(/\s+/g, ' ').trim()
  return v.length > n ? `${v.slice(0, n - 1)}…` : v || '—'
}

function buildLines(job: ReviewJob) {
  return {
    heading: 'New job waiting for review',
    what: `${clip(job.title, 120)} at ${clip(job.company_name, 80)} (${clip(job.city, 60)})`,
    url: clip(job.job_url, 300),
    approve: `update jobs set status = 'published' where id = '${job.id}';`,
    reject: `update jobs set status = 'rejected' where id = '${job.id}';`,
  }
}

const slackEscape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export async function notifyJobNeedsReview(job: ReviewJob): Promise<void> {
  const webhook = process.env.REVIEW_WEBHOOK_URL
  if (!webhook) {
    console.warn('REVIEW_WEBHOOK_URL not set: no review notification sent for job', job.id)
    return
  }

  const l = buildLines(job)
  const isDiscord = /discord(app)?\.com\/api\/webhooks\//.test(webhook)

  const body = isDiscord
    ? {
        content:
          `**${l.heading}**\n${l.what}\nApply URL: <${l.url}>\n` +
          `Approve in Supabase SQL Editor:\n\`\`\`sql\n${l.approve}\n\`\`\`Reject:\n\`\`\`sql\n${l.reject}\n\`\`\``,
        allowed_mentions: { parse: [] },
      }
    : {
        text: `${l.heading}: ${slackEscape(l.what)}`,
        blocks: [
          { type: 'section', text: { type: 'mrkdwn', text: `*${l.heading}*\n${slackEscape(l.what)}\nApply URL: ${slackEscape(l.url)}` } },
          { type: 'section', text: { type: 'mrkdwn', text: `Approve (SQL Editor):\n\`\`\`${l.approve}\`\`\`\nReject:\n\`\`\`${l.reject}\`\`\`` } },
        ],
      }

  try {
    const res = await fetch(webhook, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3000),
    })
    if (!res.ok) console.error('Review notification failed:', res.status, await res.text().catch(() => ''))
  } catch (error) {
    console.error('Review notification error:', error)
  }
}
