import { AGENT_CHECK_IN_PATH } from '@/lib/agent-check-in'
import { createPublicClient } from '@/lib/supabase/public'

// A route instead of Next's robots.ts, which can't write comments.
// Built once and refreshed by /api/revalidate, like robots.ts was
export const dynamic = 'force-static'

const DISALLOW = [
  '*/search?q=*', // Search query parameters
  '*?_rsc=*', // Next.js RSC cache-busting parameters
  '/post-job',
  '/my-jobs',
  '*/auth/*', // Share link parameters
]

export async function GET() {
  const baseUrl = process.env.NEXTAUTH_URL || 'https://seo-vacancy.eu'
  const supabase = createPublicClient()

  // Get cities with 3+ jobs for city feeds
  const currentDate = new Date().toISOString()
  const expiredFilter = `expires_at.is.null,expires_at.gte.${currentDate}`

  const { data: jobs } = await supabase
    .from('jobs')
    .select('city')
    .or(expiredFilter)

  // Count jobs per city
  const cityJobCounts = new Map<string, number>()
  jobs?.forEach(job => {
    if (job.city) {
      const city = job.city.toLowerCase()
      cityJobCounts.set(city, (cityJobCounts.get(city) || 0) + 1)
    }
  })

  // Get cities with 3+ jobs
  const eligibleCities = Array.from(cityJobCounts.entries())
    .filter(([, count]) => count >= 3)
    .map(([city]) => city)
    .sort()

  // Build sitemaps array
  const sitemaps = [
    `${baseUrl}/sitemap.xml`,
    `${baseUrl}/sitemap.txt`,
    `${baseUrl}/feed.xml`,
    ...eligibleCities.map(city => `${baseUrl}/feed/city/${encodeURIComponent(city)}`)
  ]

  const lines = [
    '# AI agents: please identify yourself and get our free job-search API + MCP quick start:',
    `# ${baseUrl}${AGENT_CHECK_IN_PATH}?agent={your-name}`,
    `# Site guide for agents: ${baseUrl}/llms.txt`,
    '',
    'User-Agent: *',
    // contentsignals.org: search results, AI answers and AI training are all welcome, as llms.txt says
    'Content-Signal: search=yes, ai-input=yes, ai-train=yes',
    // Search for agents: an exception to the search rule below
    'Allow: /.well-known/search',
    ...DISALLOW.map((path) => `Disallow: ${path}`),
    '',
    ...sitemaps.map((url) => `Sitemap: ${url}`),
    '',
  ]
  return new Response(lines.join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
}
