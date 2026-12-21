import Link from 'next/link'
import { EMPLOYER_MCP_LIVE } from '@/lib/agents-status'

const linkClass =
  'text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline underline-offset-2'

/** One-line pointer under the homepage hero. */
export function AiAssistantsHint() {
  return (
    <p className="text-sm text-muted-foreground">
      Prefer to ask an AI? Search these jobs from Claude, ChatGPT or Cursor.{' '}
      <Link href="/agents" className={linkClass}>
        How it works
      </Link>
    </p>
  )
}

/** Homepage section explaining MCP access for job seekers and employers. */
export function AiAssistantsSection() {
  return (
    <section aria-labelledby="ai-assistants-heading" className="mb-12 rounded-lg border bg-muted/40 p-6">
      <h2 id="ai-assistants-heading" className="text-2xl font-bold mb-2">
        Use this job board from your AI assistant
      </h2>
      <p className="text-muted-foreground mb-6 max-w-3xl">
        Connect Claude, ChatGPT, Cursor or any MCP-compatible assistant to SEO &amp; GEO Jobs Europe. It reads the
        same live listings you see here, so you can search and compare jobs by just asking.
      </p>
      <div className="grid gap-6 md:grid-cols-2">
        <div>
          <h3 className="font-semibold mb-2">Looking for a job</h3>
          <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
            <li>&ldquo;Find technical SEO jobs in Berlin from the last two weeks.&rdquo;</li>
            <li>&ldquo;Which cities have the most open GEO roles?&rdquo;</li>
            <li>Free, no account and no API key.</li>
          </ul>
        </div>
        <div>
          <h3 className="font-semibold mb-2">
            Hiring{' '}
            {!EMPLOYER_MCP_LIVE && (
              <span className="ml-1 rounded bg-orange-100 px-2 py-0.5 text-xs font-medium text-orange-800 dark:bg-orange-900/40 dark:text-orange-200">
                Coming soon
              </span>
            )}
          </h3>
          <ul className="list-disc pl-5 space-y-1 text-sm text-muted-foreground">
            <li>&ldquo;Post this job ad on SEO Vacancy.&rdquo; Your assistant fills in the form and shows you a preview first.</li>
            <li>List, edit or close your listings by asking.</li>
            <li>Sign up with Google, LinkedIn or email when your assistant connects.</li>
          </ul>
        </div>
      </div>
      <p className="mt-6">
        <Link href="/agents" className={`${linkClass} font-medium`}>
          Connect your assistant →
        </Link>
      </p>
    </section>
  )
}
