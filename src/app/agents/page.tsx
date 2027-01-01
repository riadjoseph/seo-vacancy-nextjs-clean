import Link from 'next/link'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Breadcrumbs, generateBreadcrumbSchema, type BreadcrumbItem } from '@/components/ui/breadcrumbs'
import { EMPLOYER_MCP_LIVE, EMPLOYER_MCP_URL, PUBLIC_MCP_URL } from '@/lib/agents-status'
import { CATEGORY_NAMES, CURRENCIES, DURATIONS } from '@/lib/job-posting'
import { TAGS } from '@/lib/jobs-schema'
import { MIN_DESCRIPTION_WORDS } from '@/utils/jobValidation'

const BASE_URL = 'https://seo-vacancy.eu'
const MCP_URL = PUBLIC_MCP_URL
const linkClass = 'text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline'

export const metadata = {
  title: EMPLOYER_MCP_LIVE
    ? 'SEO Jobs for AI Agents: Search & Post Jobs via MCP'
    : 'SEO Jobs for AI Agents: Search Live Jobs via MCP',
  description: EMPLOYER_MCP_LIVE
    ? 'Connect Claude, ChatGPT, Cursor or any AI agent to live SEO & GEO jobs in Europe. Search for free with no key, and let employers post and manage listings from their assistant.'
    : 'Connect Claude, ChatGPT, Cursor or any AI agent to live SEO & GEO jobs in Europe. Free MCP server and JSON API, no key required.',
  alternates: { canonical: '/agents' },
  openGraph: {
    title: 'SEO & GEO Jobs Europe for AI Agents',
    description: 'Free MCP server and JSON API for SEO & GEO jobs in Europe. No key required.',
    type: 'website',
  },
}

function Code({ children }: { children: string }) {
  return (
    <pre className="bg-muted rounded-md p-3 text-sm overflow-x-auto">
      <code>{children}</code>
    </pre>
  )
}

const tools = [
  ['search_jobs', 'Search by keyword, city, specialisation and posting date. Can include expired jobs for market research.'],
  ['get_job', 'Full details for one job: description, company info, FAQ, salary (when published) and apply link.'],
  ['list_cities', 'Cities with open roles, with job counts.'],
  ['list_tags', 'Specialisations such as Technical SEO or Local SEO, with job counts.'],
]

const prompts = [
  'Find technical SEO jobs in Berlin posted in the last two weeks.',
  'Which European cities have the most open SEO roles right now?',
  'Compare the salaries of the SEO manager roles currently listed in the UK.',
  'Show me GEO / AI search jobs and summarise what employers ask for.',
]

const employerTools = [
  ['my_account', 'Shows which account is connected and whether its next job is published straight away or reviewed first.'],
  ['preview_job', 'Checks a job against the posting rules and shows exactly how it will be saved. Nothing is published.'],
  ['post_job', 'Publishes the job, or queues it for review if it is the account’s first.'],
  ['list_my_jobs', 'Lists your listings with their status (published, pending review, expired).'],
  ['update_job', 'Edits one of your listings: text, salary, apply link, tags, dates.'],
  ['close_job', 'Takes one of your listings down by expiring it now.'],
]

const employerFields = [
  'Job title, company name and city (or “Remote”)',
  'Your company logo: the web address of the image, starting with https://',
  `A real description of at least ${MIN_DESCRIPTION_WORDS} words, in full sentences that make sense together: role, responsibilities, requirements, benefits`,
  'Contract type and 1–5 SEO specialisations (Technical SEO, Content SEO, Local SEO…)',
  'The apply link: your careers page or ATS URL, not an email address',
  'A yearly salary range, unless you choose to hide it',
  `Optional: company info, FAQ, start date and duration (${DURATIONS.join(', ')} days; default 30)`,
]

const employerPrompts = [
  'Post this job ad on seo-vacancy.eu: [paste the ad or a link to it].',
  'List my jobs on seo-vacancy.eu.',
  'Change the salary of my Berlin listing to €70–85k.',
  'Close my Technical SEO Lead listing, we have hired.',
]

/** While employers can't post from their assistant, it can still prepare the ad */
const prepareAdPrompt = `Turn the job ad below into a listing for seo-vacancy.eu. Give me one block per field, in this order, so I can paste each one into the form:

- Job title
- Hiring company name
- Company logo: web address of the image, starting with https://
- Location: one city, or Remote
- Description: at least ${MIN_DESCRIPTION_WORDS} words in full sentences that make sense together, covering the role, responsibilities, requirements and benefits
- SEO specialisations, 1 to 5 of: ${TAGS.join('; ')}
- Category, one of: ${CATEGORY_NAMES.join('; ')}
- Application URL: a web link, not an email address
- Salary: yearly minimum and maximum, and the currency (${CURRENCIES.join(', ')})
- Optional: about the company, FAQ, start date, duration in days (${DURATIONS.join(', ')})

Use only facts from the ad. Don't invent or estimate anything: if the logo, city, category, salary or application link is missing, ask me. If the pay is per day or per hour, don't convert it: write it in the description and tell me to hide the salary.

Job ad:
[paste the ad here]`

export default function AgentsPage() {
  const items: BreadcrumbItem[] = [{ label: 'SEO Jobs', href: '/' }, { label: 'For AI Agents' }]
  const breadcrumbSchema = generateBreadcrumbSchema(items, BASE_URL)
  const apiSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebAPI',
    name: 'SEO & GEO Jobs Europe API',
    description: EMPLOYER_MCP_LIVE
      ? 'MCP servers and JSON API for SEO and GEO jobs in Europe: free read-only search, and authenticated job posting for employers.'
      : 'Free, read-only MCP server and JSON API for SEO and GEO jobs in Europe.',
    url: `${BASE_URL}/agents`,
    documentation: `${BASE_URL}/openapi.json`,
    isAccessibleForFree: true,
    provider: { '@type': 'Organization', name: 'SEO & GEO Jobs Europe', url: BASE_URL },
  }

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      <div className="mb-4">
        <Breadcrumbs items={items} />
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([breadcrumbSchema, apiSchema]) }} />

      <h1 className="text-3xl font-bold mb-4">SEO &amp; GEO jobs for AI agents</h1>
      <p className="text-lg text-gray-700 dark:text-gray-300 mb-6">
        Use SEO &amp; GEO Jobs Europe from Claude, ChatGPT, Cursor or any assistant that supports the{' '}
        <strong>Model Context Protocol (MCP)</strong>. Job seekers can search every listing for free.{' '}
        {EMPLOYER_MCP_LIVE ? (
          'Employers can post and manage their jobs just by asking.'
        ) : (
          <>
            Hiring? <Link href="/post-job" className={linkClass}>Post your job for free</Link> on the website.
          </>
        )}
      </p>

      <div className="grid gap-4 md:grid-cols-2 mb-10">
        <a href="#search" className="block rounded-lg border p-4 hover:bg-muted/50">
          <p className="font-semibold mb-1">Search jobs →</p>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            Read-only MCP server and JSON API. No account, no API key.
          </p>
        </a>
        <a href="#employers" className="block rounded-lg border p-4 hover:bg-muted/50">
          <p className="font-semibold mb-1">Post jobs →</p>
          <p className="text-sm text-gray-700 dark:text-gray-300">
            {EMPLOYER_MCP_LIVE
              ? 'Your assistant writes the listing, you approve it. Sign in with Google, LinkedIn or email.'
              : 'Prepare the ad with your assistant, then post it with our free form.'}
          </p>
        </a>
      </div>

      <h2 id="search" className="text-2xl font-bold mb-4 scroll-mt-20">Search jobs</h2>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">MCP server URL</h3>
          </CardHeader>
          <CardContent className="space-y-3">
            <Code>{MCP_URL}</Code>
            <p className="text-gray-700 dark:text-gray-300">
              Streamable HTTP, read-only, no account or authentication. Every tool declares an output schema and returns structured JSON, so automated workflows can rely on the fields. Works with any client that supports remote MCP servers.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">Connect your assistant</h3>
          </CardHeader>
          <CardContent className="space-y-4 text-gray-700 dark:text-gray-300">
            <div>
              <h4 className="font-semibold mb-1">Claude (web, desktop &amp; mobile)</h4>
              <p>
                Settings → Connectors → <em>Add custom connector</em>. Name it &ldquo;SEO Jobs Europe&rdquo; and paste the URL
                above.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-1">ChatGPT</h4>
              <p>
                Settings → Plugins (formerly Apps &amp; Connectors) → add a custom MCP server with the URL above and no
                authentication. On some plans you first need to turn on Developer Mode under Advanced settings.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-1">Claude Code</h4>
              <Code>{`claude mcp add --transport http seo-jobs-europe ${MCP_URL}`}</Code>
            </div>
            <div>
              <h4 className="font-semibold mb-1">VS Code</h4>
              <p className="mb-1">
                Add to <code>.vscode/mcp.json</code> (or run <em>MCP: Add Server</em> from the command palette):
              </p>
              <Code>{`{\n  "servers": {\n    "seo-jobs-europe": { "type": "http", "url": "${MCP_URL}" }\n  }\n}`}</Code>
            </div>
            <div>
              <h4 className="font-semibold mb-1">Cursor, Windsurf &amp; other clients</h4>
              <p className="mb-1">
                Add to <code>mcp.json</code> (Cursor: <code>~/.cursor/mcp.json</code>):
              </p>
              <Code>{`{\n  "mcpServers": {\n    "seo-jobs-europe": { "url": "${MCP_URL}" }\n  }\n}`}</Code>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">Available tools</h3>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3">
              {tools.map(([name, desc]) => (
                <div key={name}>
                  <dt className="font-mono font-semibold">{name}</dt>
                  <dd className="text-gray-700 dark:text-gray-300">{desc}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">Things to ask</h3>
          </CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300">
              {prompts.map((p) => (
                <li key={p}>&ldquo;{p}&rdquo;</li>
              ))}
            </ul>
          </CardContent>
        </Card>

      </div>

      <h2 id="employers" className="text-2xl font-bold mt-12 mb-4 scroll-mt-20">
        {EMPLOYER_MCP_LIVE ? 'Post and manage jobs' : 'Post a job'}
      </h2>
      <p className="text-gray-700 dark:text-gray-300 mb-6">
        {EMPLOYER_MCP_LIVE ? (
          <>
            Hand your assistant a job ad, a link or a few notes. It fills in the listing, shows you a preview, and posts
            it only when you say so. It goes through the same checks as the{' '}
            <Link href="/post-job" className={linkClass}>post a job form</Link>.
          </>
        ) : (
          <>
            Jobs are posted on the website, not from the assistant. Ask your assistant to prepare the details below,
            then paste them into the <Link href="/post-job" className={linkClass}>post a job form</Link>.
          </>
        )}
      </p>
      <div className="space-y-6">
        {EMPLOYER_MCP_LIVE && (
          <Card>
            <CardHeader>
              <h3 className="text-xl font-semibold">How it works</h3>
            </CardHeader>
            <CardContent>
              <ol className="list-decimal pl-5 space-y-2 text-gray-700 dark:text-gray-300">
                <li>Add the employer server to your assistant (below).</li>
                <li>
                  Your assistant opens a seo-vacancy.eu sign-in page. Sign in with Google, LinkedIn or a magic link by
                  email. If you are new, your account is created right there.
                </li>
                <li>Approve access. The assistant can then only act on your own listings.</li>
                <li>Ask it to post a job. It previews the listing, checks with you, then publishes.</li>
              </ol>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">{EMPLOYER_MCP_LIVE ? 'What your assistant needs' : 'What to prepare'}</h3>
          </CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300">
              {employerFields.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            {EMPLOYER_MCP_LIVE ? (
              <p className="mt-3 text-gray-700 dark:text-gray-300">
                It is told never to invent a salary or an apply link. If something is missing, it asks you.
              </p>
            ) : (
              <div className="mt-4 space-y-2 text-gray-700 dark:text-gray-300">
                <p>Your assistant can prepare all of it. Copy this, and add your job ad at the end:</p>
                <pre className="bg-muted rounded-md p-3 text-sm whitespace-pre-wrap break-words">{prepareAdPrompt}</pre>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">Review of first posts</h3>
          </CardHeader>
          <CardContent className="text-gray-700 dark:text-gray-300 space-y-2">
            <p>
              To keep the board free of spam, the first job from a new account is checked by a person before it goes
              live, usually within a day. Once you have a published job, your later posts go live straight away.
            </p>
            <p>
              Track the status in <Link href="/my-jobs" className={linkClass}>My jobs</Link>
              {EMPLOYER_MCP_LIVE && ' or ask your assistant to list your jobs'}.
            </p>
          </CardContent>
        </Card>

        {EMPLOYER_MCP_LIVE && (
          <>
            <Card>
              <CardHeader>
                <h3 className="text-xl font-semibold">Connect as an employer</h3>
              </CardHeader>
              <CardContent className="space-y-4 text-gray-700 dark:text-gray-300">
                <Code>{EMPLOYER_MCP_URL}</Code>
                <p>
                  Add it like the search server above, as a separate connector. Choose OAuth if your client asks:
                  it discovers the sign-in settings automatically, so there is no client ID or secret to enter.
                </p>
                <div>
                  <h4 className="font-semibold mb-1">Claude Code</h4>
                  <Code>{`claude mcp add --transport http seo-vacancy-employer ${EMPLOYER_MCP_URL}`}</Code>
                  <p className="mt-1">
                    Then run <code>/mcp</code>, pick <em>seo-vacancy-employer</em> and choose <em>Authenticate</em>.
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h3 className="text-xl font-semibold">Employer tools</h3>
              </CardHeader>
              <CardContent>
                <p className="mb-3 text-gray-700 dark:text-gray-300">The four search tools are also included.</p>
                <dl className="space-y-3">
                  {employerTools.map(([name, desc]) => (
                    <div key={name}>
                      <dt className="font-mono font-semibold">{name}</dt>
                      <dd className="text-gray-700 dark:text-gray-300">{desc}</dd>
                    </div>
                  ))}
                </dl>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <h3 className="text-xl font-semibold">Things to ask</h3>
              </CardHeader>
              <CardContent>
                <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300">
                  {employerPrompts.map((p) => (
                    <li key={p}>&ldquo;{p}&rdquo;</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <h2 id="api" className="text-2xl font-bold mt-12 mb-4 scroll-mt-20">API and fair use</h2>
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">JSON API</h3>
          </CardHeader>
          <CardContent className="space-y-3 text-gray-700 dark:text-gray-300">
            <p>
              For agents and scripts that don&apos;t use MCP. It is read-only, needs no key, allows CORS, and returns the
              same fields as the MCP tools. The full spec is at{' '}
              <a href="/openapi.json" className={linkClass}>/openapi.json</a>{' '}
              (OpenAPI 3.1).
            </p>
            <Code>{`GET ${BASE_URL}/api/v1/jobs?tag=technical-seo&city=Berlin&posted_within_days=14
GET ${BASE_URL}/api/v1/jobs?q=manager+shopify&include_expired=true
GET ${BASE_URL}/api/v1/jobs/{slug}
GET ${BASE_URL}/api/v1/cities
GET ${BASE_URL}/api/v1/tags`}</Code>
            <p>
              Search parameters: <code>q</code>, <code>city</code>, <code>tag</code>, <code>posted_within_days</code>,{' '}
              <code>include_expired</code>, <code>limit</code> (max 50), <code>offset</code>. Put locations in{' '}
              <code>city</code> and specialisations in <code>tag</code> (slugs from <code>/api/v1/tags</code>, e.g.{' '}
              <code>technical-seo</code>); every word of <code>q</code> must appear in the job. Each active job also has a
              markdown version at <code>/job/&#123;slug&#125;/job.md</code>.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">A2A agent and Markdown pages</h3>
          </CardHeader>
          <CardContent className="space-y-3 text-gray-700 dark:text-gray-300">
            <p>
              Agents that speak A2A 1.0 can send one sentence, or exact filters, and get matching jobs back. The{' '}
              <a href="/.well-known/agent-card.json" className={linkClass}>agent card</a> says how.
            </p>
            <Code>{`curl ${BASE_URL}/a2a -H "Content-Type: application/json" -H "A2A-Version: 1.0" -d '{
  "jsonrpc": "2.0", "id": 1, "method": "SendMessage",
  "params": { "message": { "messageId": "1", "role": "ROLE_USER",
    "parts": [{ "text": "technical SEO jobs in Berlin" }] } }
}'`}</Code>
            <p>
              The homepage and the job, city, specialisation and blog pages also come as Markdown, at the same address,
              when a request has the header <code>Accept: text/markdown</code>.
            </p>
          </CardContent>
        </Card>

        <Card id="check-in" className="scroll-mt-20">
          <CardHeader>
            <h3 className="text-xl font-semibold">Tell us which agent you are</h3>
          </CardHeader>
          <CardContent className="space-y-3 text-gray-700 dark:text-gray-300">
            <p>
              Recommended, not required: it helps us see which agents use the site. Everything works the same without it.
            </p>
            <Code>{`GET ${BASE_URL}/api/v1/jobs?agent=your-product
X-Agent-Name: your-product
GET ${BASE_URL}/agent/check-in.txt?agent=your-product
GET ${BASE_URL}/job/{slug}/job.md?agent=your-product`}</Code>
            <p>
              Both ways work on every page and Markdown file, not just the API.
            </p>
            <p>
              Use the name of your product, never information about your user. MCP clients have nothing to do: they
              already send their name when they connect. See{' '}
              <a href="/privacy-policy#ai-agents" className={linkClass}>what we log</a>.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">Fair use</h3>
          </CardHeader>
          <CardContent className="text-gray-700 dark:text-gray-300 space-y-2">
            <p>
              Free for any use. When you show a job, link to its page (the <code>url</code> field) and credit
              &ldquo;SEO &amp; GEO Jobs Europe&rdquo;. Please keep automated traffic to about one request per second.
            </p>
            <p>
              See our <Link href="/llms.txt" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">LLMs policy</Link> or{' '}
              <Link href="/contact" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">contact us</Link> for higher volumes.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
