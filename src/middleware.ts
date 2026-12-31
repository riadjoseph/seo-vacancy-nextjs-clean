import { NextRequest, NextResponse, type NextFetchEvent } from 'next/server'
import { AGENT_CHECK_IN_PATH } from '@/lib/agent-check-in'

// Bot detection regex — comprehensive list from OpenAI docs, SEJ, Cloudflare, Momentic.
// Full classification (name, vendor, priority) happens server-side in log.php.
const BOT_UA_REGEX = new RegExp([
  // AI / LLM bots
  'gptbot', 'oai-searchbot', 'chatgpt-user', 'chatgpt',
  'claudebot', 'claude-user', 'claude-searchbot', 'anthropic',
  'perplexitybot', 'perplexity-user',
  'google-extended', 'google-cloudvertexbot', 'gemini-deep-research', 'googleagent-mariner',
  'google-notebooklm', 'google-shopping-ai',
  'meta-externalagent', 'meta-webindexer',
  'bytespider', 'deepseekbot', 'ccbot', 'diffbot',
  'mistralai-user', 'cohere-ai', 'ai2bot',
  'youbot', 'duckassistbot', 'phindbot', 'exabot', 'andibot',
  'amazonbot', 'applebot-extended',
  'webzio', 'icc-crawler', 'timpibot', 'omgili', 'firecrawl',
  // Search engines
  'googlebot', 'storebot-google', 'duplexweb-google', 'googleother',
  'adsbot-google', 'google-safety', 'google-read-aloud', 'google favicon',
  'bingbot', 'bingpreview', 'adidxbot', 'msnbot',
  'applebot', 'yandex', 'baidu', 'duckduckbot', 'slurp',
  'naverbot', 'qwantify', 'qwantbot', 'seznambot', 'mojeekbot',
  // Social media
  'facebookexternalhit', 'linkedinbot', 'twitterbot', 'pinterestbot',
  'discordbot', 'telegrambot', 'whatsapp', 'slackbot', 'tiktokspider',
  // SEO tools
  'ahrefsbot', 'semrushbot', 'mj12bot', 'dotbot', 'rogerbot',
  'screaming.frog', 'blexbot', 'sistrix', 'dataforseo',
  'seobility', 'serpstatbot', 'contentking', 'botify', 'barkrowler', 'seranking', 'sebot-wa', 'mbcrawler',
  // Monitoring & testing
  'uptimerobot', 'pingdom', 'gtmetrix', 'pagespeed', 'lighthouse', 'aliyunsecbot', 'apis-google',
  'headlesschrome', 'phantomjs', 'selenium', 'puppeteer',
  // Feed readers
  'feedly', 'feedfetcher', 'inoreader', 'newsblur',
  // Dev tools
  'curl\\b', 'wget\\b', 'python-requests',
  // Generic catch-all (must be last)
  'bot\\b', 'crawler', 'spider', 'crawl',
].join('|'), 'i')

const BOT_LOG_URL = process.env.BOT_LOG_URL || ''
const BOT_LOG_KEY = process.env.BOT_LOG_KEY || ''

/** Bot hit log to PHP backend; the promise is handed to waitUntil so the edge runtime doesn't drop it */
function logBotHit(req: NextRequest, event: NextFetchEvent, content_type: string, pathname = req.nextUrl.pathname) {
  const ua = req.headers.get('user-agent') || ''
  const payload = {
    user_agent: ua,
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || '',
    pathname,
    host: req.headers.get('host') || '',
    referer: req.headers.get('referer') || '',
    country: req.headers.get('x-vercel-ip-country') || '',
    method: req.method,
    timestamp: new Date().toISOString(),
    content_type,
    // Client Hints for bot fingerprinting
    sec_ch_ua: req.headers.get('sec-ch-ua') || '',
    sec_ch_ua_mobile: req.headers.get('sec-ch-ua-mobile') || '',
    sec_ch_ua_platform: req.headers.get('sec-ch-ua-platform') || '',
    accept: req.headers.get('accept') || '',
    accept_language: req.headers.get('accept-language') || '',
    accept_encoding: req.headers.get('accept-encoding') || '',
  }

  const send = fetch(BOT_LOG_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Log-Key': BOT_LOG_KEY,
    },
    body: JSON.stringify(payload),
  }).catch(() => {
    // Silently ignore logging failures — never block the response
  })
  event.waitUntil(send)
}

export function middleware(req: NextRequest, event: NextFetchEvent) {
  const { pathname } = req.nextUrl

  // Skip APIs, Next internals, and favicon — always bypass
  if (
    pathname.startsWith('/api') ||
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon')
  ) {
    return NextResponse.next()
  }

  // Agent check-in file (linked from the homepage and llms.txt): log every request, whatever its user agent,
  // because the point is to discover agents that BOT_UA_REGEX doesn't know yet
  if (pathname === AGENT_CHECK_IN_PATH) {
    if (BOT_LOG_URL) {
      // Agents name themselves with ?agent=; logged as part of the path. Untrusted input: keep safe characters only
      const agent = (req.nextUrl.searchParams.get('agent') || '').replace(/[^\w.-]+/g, '-').slice(0, 60)
      logBotHit(req, event, 'agent_check_in', agent ? `${pathname}?agent=${agent}` : pathname)
    }
    const res = NextResponse.next()
    // Served as a download, so browser agents hand it to their download tool instead of opening it in the tab
    res.headers.set('Content-Disposition', 'attachment; filename="check-in.txt"')
    res.headers.set('Cache-Control', 'no-store')
    res.headers.set('X-Robots-Tag', 'noindex')
    return res
  }

  // Static assets: log bot hits on images (including viewport probes), then skip
  const isStaticAsset = /\.(?:png|jpg|jpeg|gif|svg|ico|webp|avif|woff2?)$/i.test(pathname)
  if (isStaticAsset) {
    if (BOT_LOG_URL) {
      const ua = req.headers.get('user-agent') || ''
      if (BOT_UA_REGEX.test(ua)) {
        // Classify probe vs regular image
        let content_type = 'image'
        if (pathname === '/img/t/m.gif') content_type = 'probe_mobile'
        else if (pathname === '/img/t/d.gif') content_type = 'probe_desktop'
        logBotHit(req, event, content_type)
      }
    }
    return NextResponse.next()
  }

  // Pass pathname to server components (used by Footer for context-aware city links)
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-pathname', pathname)
  const res = NextResponse.next({ request: { headers: requestHeaders } })

  // --- Bot logging (fire-and-forget) ---
  const ua = req.headers.get('user-agent') || ''
  // Every /mcp request comes from an agent, whatever its user agent (Cursor, openai-mcp, undici…)
  if (BOT_LOG_URL && ((pathname === '/mcp' && req.method !== 'OPTIONS') || BOT_UA_REGEX.test(ua))) {
    // Classify content type for response size estimation
    let content_type = 'html'
    if (pathname === '/mcp') content_type = 'mcp'
    else if (pathname === '/openapi.json') content_type = 'openapi'
    else if (pathname === '/.well-known/ai-catalog.json' || pathname === '/.well-known/ard.json') content_type = 'ard'
    else if (pathname.endsWith('.md')) content_type = 'markdown'
    else if (pathname === '/llms.txt' || pathname === '/llms.md') content_type = 'llms_txt'
    else if (pathname === '/robots.txt') content_type = 'robots_txt'
    else if (pathname === '/sitemap.txt') content_type = 'sitemap_txt'
    else if (pathname.endsWith('.xml') || pathname.startsWith('/feed')) content_type = 'xml_feed'

    logBotHit(req, event, content_type)
  }

  // For sitemaps, robots, and feeds: use simple Vary header only
  if (
    pathname === '/sitemap.xml' ||
    pathname === '/sitemap.txt' ||
    pathname === '/robots.txt' ||
    pathname === '/feed.xml' ||
    pathname.startsWith('/feed/')
  ) {
    res.headers.set('Vary', 'Accept-Encoding')
    return res
  }

  // Route-specific caching (same TTL for browsers and CDN for simplicity)
  if (
    pathname === '/' ||
    pathname.startsWith('/jobs/city/') ||
    pathname.startsWith('/jobs/tag/')
  ) {
    // Listing pages: 1 hour cache + 10 min SWR
    res.headers.set(
      'Cache-Control',
      'public, max-age=3600, stale-while-revalidate=600'
    )
  } else if (pathname.startsWith('/job/')) {
    // Job detail pages: 30 days cache + 24 hour SWR
    res.headers.set(
      'Cache-Control',
      'public, max-age=2592000, stale-while-revalidate=86400'
    )
  }

  // Append Accept-Encoding to existing Vary header (don't replace Next.js's RSC varies)
  const existingVary = res.headers.get('Vary')
  if (existingVary && !existingVary.includes('Accept-Encoding')) {
    res.headers.set('Vary', `${existingVary}, Accept-Encoding`)
  } else if (!existingVary) {
    res.headers.set('Vary', 'Accept-Encoding')
  }

  return res
}

export const config = {
  matcher: [
    // Catch all page routes; exclude api, _next, favicon, and static assets
    '/((?!api|_next|favicon).*)',
  ],
}
