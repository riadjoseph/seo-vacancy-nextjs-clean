import Link from 'next/link'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Breadcrumbs, generateBreadcrumbSchema, type BreadcrumbItem } from '@/components/ui/breadcrumbs'

const BASE_URL = 'https://seo-vacancy.eu'
const MCP_URL = `${BASE_URL}/mcp`

export const metadata = {
  title: 'SEO Jobs for AI Agents: MCP Server & Public API',
  description:
    'Connect Claude, ChatGPT, Cursor or any AI agent to live SEO & GEO jobs in Europe. Free MCP server and JSON API, no key required.',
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

export default function AgentsPage() {
  const items: BreadcrumbItem[] = [{ label: 'SEO Jobs', href: '/' }, { label: 'For AI Agents' }]
  const breadcrumbSchema = generateBreadcrumbSchema(items, BASE_URL)
  const apiSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebAPI',
    name: 'SEO & GEO Jobs Europe API',
    description: 'Public, read-only MCP server and JSON API for SEO and GEO jobs in Europe.',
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
      <p className="text-lg text-gray-700 dark:text-gray-300 mb-8">
        Ask your AI assistant to search this job board for you. Every listing on SEO &amp; GEO Jobs Europe is
        available through a free <strong>MCP server</strong> and a <strong>JSON API</strong>, with no login, no API key and
        no scraping.
      </p>

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold">MCP server URL</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            <Code>{MCP_URL}</Code>
            <p className="text-gray-700 dark:text-gray-300">
              Streamable HTTP, read-only, no authentication. Every tool declares an output schema and returns structured JSON, so automated workflows can rely on the fields. Works with any client that supports remote MCP servers.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold">Connect your assistant</h2>
          </CardHeader>
          <CardContent className="space-y-4 text-gray-700 dark:text-gray-300">
            <div>
              <h3 className="font-semibold mb-1">Claude (web, desktop &amp; mobile)</h3>
              <p>
                Settings → Connectors → <em>Add custom connector</em>. Name it &ldquo;SEO Jobs Europe&rdquo; and paste the URL
                above.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-1">ChatGPT</h3>
              <p>
                Settings → Plugins (formerly Apps &amp; Connectors) → add a custom MCP server with the URL above and no
                authentication. On some plans you first need to turn on Developer Mode under Advanced settings.
              </p>
            </div>
            <div>
              <h3 className="font-semibold mb-1">Claude Code</h3>
              <Code>{`claude mcp add --transport http seo-jobs-europe ${MCP_URL}`}</Code>
            </div>
            <div>
              <h3 className="font-semibold mb-1">VS Code</h3>
              <p className="mb-1">
                Add to <code>.vscode/mcp.json</code> (or run <em>MCP: Add Server</em> from the command palette):
              </p>
              <Code>{`{\n  "servers": {\n    "seo-jobs-europe": { "type": "http", "url": "${MCP_URL}" }\n  }\n}`}</Code>
            </div>
            <div>
              <h3 className="font-semibold mb-1">Cursor, Windsurf &amp; other clients</h3>
              <p className="mb-1">
                Add to <code>mcp.json</code> (Cursor: <code>~/.cursor/mcp.json</code>):
              </p>
              <Code>{`{\n  "mcpServers": {\n    "seo-jobs-europe": { "url": "${MCP_URL}" }\n  }\n}`}</Code>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold">Available tools</h2>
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
            <h2 className="text-xl font-semibold">Things to ask</h2>
          </CardHeader>
          <CardContent>
            <ul className="list-disc pl-5 space-y-1 text-gray-700 dark:text-gray-300">
              {prompts.map((p) => (
                <li key={p}>&ldquo;{p}&rdquo;</li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold">JSON API</h2>
          </CardHeader>
          <CardContent className="space-y-3 text-gray-700 dark:text-gray-300">
            <p>
              For agents and scripts that don&apos;t use MCP. It is read-only, needs no key, allows CORS, and returns the
              same fields as the MCP tools. The full spec is at{' '}
              <a href="/openapi.json" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">/openapi.json</a>{' '}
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
            <h2 className="text-xl font-semibold">Fair use</h2>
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
