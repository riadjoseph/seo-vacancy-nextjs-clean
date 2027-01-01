import { NextRequest, NextResponse, type NextFetchEvent } from 'next/server'
import { AGENT_CHECK_IN_PATH, AGENT_CHECK_IN_STEP_1, claimedAgentName } from '@/lib/agent-check-in'
import { DISCOVERY_LINKS, hasMarkdown, needsHtml, prefersMarkdown } from '@/lib/markdown-pages'
import type { SignatureCheck } from '@/lib/web-bot-auth'

// Bot detection regex — comprehensive list from OpenAI docs, SEJ, Cloudflare, Momentic.
// Full classification (name, vendor, priority) happens server-side in log.php.
const BOT_UA_REGEX = new RegExp([
  // AI / LLM bots
  'gptbot', 'oai-searchbot', 'chatgpt-user', 'chatgpt',
  'claudebot', 'claude-user', 'claude-searchbot', 'anthropic',
  'perplexitybot', 'perplexity-user',
  'google-extended', 'google-cloudvertexbot', 'gemini-deep-research', 'google-agent', 'googleagent-mariner',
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

const AGENT_SEARCH_PATH = '/.well-known/search'
/** Small JSON files that say what agents can use here */
const AGENT_CATALOGS = new Set([
  '/.well-known/ai-catalog.json',
  '/.well-known/ard.json',
  '/.well-known/api-catalog',
  '/.well-known/agent-card.json',
  '/.well-known/agent-skills/index.json',
  '/.well-known/mcp/server-card.json',
  '/.well-known/poppy.json',
  '/mcp/server-card',
])

/** What an agent says about itself, and where it said it */
type AgentClaim = { source: 'check-in' | 'mcp' | 'api' | 'page'; name: string; version?: string }

/** Bot hit log to PHP backend; the promise is handed to waitUntil so the edge runtime doesn't drop it */
function logBotHit(
  req: NextRequest,
  event: NextFetchEvent,
  content_type: string,
  claim?: AgentClaim | Promise<AgentClaim | undefined>
) {
  const payload = {
    // log.php refuses an empty user agent
    user_agent: req.headers.get('user-agent') || '(no user-agent)',
    ip: req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || '',
    pathname: req.nextUrl.pathname,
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
    // Sent by agents that sign their requests (Web Bot Auth). signatureCheck() below says if it's genuine
    signature_agent: req.headers.get('signature-agent')?.slice(0, 300) || '',
    signature_input: req.headers.get('signature-input')?.slice(0, 500) || '',
  }

  const signature = isSigned(req) ? signatureCheck(req) : undefined

  const send = async () => {
    const [agent, wba] = await Promise.all([claim, signature])
    await fetch(BOT_LOG_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Log-Key': BOT_LOG_KEY,
      },
      body: JSON.stringify({
        ...payload,
        agent_source: agent?.source,
        agent_name: agent?.name,
        agent_version: agent?.version,
        wba_status: wba?.status ?? 'none',
        wba_agent: wba?.agent,
        wba_keyid: wba?.keyid,
        wba_reason: wba?.reason,
      }),
    })
  }
  event.waitUntil(
    send().catch(() => {
      // Silently ignore logging failures — never block the response
    })
  )
}

/** Browsers don't sign requests, so a signed one is an agent even with a normal Chrome user agent */
function isSigned(req: NextRequest): boolean {
  return req.headers.has('signature-agent') || req.headers.has('signature-input')
}

/** Runs in the background and never throws: a visit is logged even if its signature can't be checked */
async function signatureCheck(req: NextRequest): Promise<SignatureCheck> {
  const receivedAt = new Date() // some signatures expire within a minute
  const { pathname, search, host } = req.nextUrl
  const url = `https://${req.headers.get('host') || host}${pathname}${search}`
  const headers = new Headers(req.headers)
  try {
    const { checkSignature } = await import('@/lib/web-bot-auth')
    return await checkSignature(url, req.method, headers, receivedAt)
  } catch {
    return { status: 'error', reason: 'check failed' }
  }
}

/** Name and version MCP clients send when they connect. Nothing else is read from the body, tool arguments included. */
async function mcpClient(copy: Request): Promise<AgentClaim | undefined> {
  try {
    const body = await copy.json()
    const messages: unknown[] = Array.isArray(body) ? body : [body]
    type Info = { name?: unknown; version?: unknown }
    type Message = { params?: { clientInfo?: Info; _meta?: Record<string, Info | undefined> } } | null
    // In "initialize" up to protocol 2025-11-25, in every request's _meta after that
    const info = messages
      .map((m) => (m as Message)?.params)
      .map((params) => params?.clientInfo ?? params?._meta?.['io.modelcontextprotocol/clientInfo'])
      .find(Boolean)
    const { name, version } = info ?? {}
    if (typeof name !== 'string' || !name.trim()) return undefined
    return {
      source: 'mcp',
      name: name.trim().slice(0, 200),
      version: typeof version === 'string' ? version.slice(0, 40) : undefined,
    }
  } catch {
    return undefined
  }
}

export function middleware(req: NextRequest, event: NextFetchEvent) {
  const { pathname } = req.nextUrl

  // Public JSON API: log every call, whatever its user agent. The path only, never the search terms.
  // Not the health check: monitors would call it all day
  if (pathname.startsWith('/api/v1/')) {
    if (BOT_LOG_URL && req.method !== 'OPTIONS' && pathname !== '/api/v1/status') {
      logBotHit(req, event, 'api', { source: 'api', name: claimedAgentName(req.headers, req.nextUrl.searchParams) })
    }
    return NextResponse.next()
  }

  // Skip other APIs, Next internals, and favicon — always bypass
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
    const name = claimedAgentName(req.headers, req.nextUrl.searchParams)
    if (BOT_LOG_URL) logBotHit(req, event, 'agent_check_in', { source: 'check-in', name })
    // Without a name: a short reply asking for it. With one: the file itself
    const res = name
      ? NextResponse.next()
      : new NextResponse(AGENT_CHECK_IN_STEP_1, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } })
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

  // Built for the Markdown versions of pages below, not an address of its own
  if (pathname === '/markdown' || pathname.startsWith('/markdown/')) {
    return new NextResponse('Not found', { status: 404 })
  }

  // Same address, two versions: Markdown for agents that ask for it in the Accept header, HTML for everyone else
  const asMarkdown =
    hasMarkdown(pathname) &&
    (req.method === 'GET' || req.method === 'HEAD') &&
    prefersMarkdown(req.headers.get('accept')) &&
    !needsHtml(pathname, req.nextUrl.searchParams)

  // Pass pathname to server components (used by Footer for context-aware city links)
  const requestHeaders = new Headers(req.headers)
  requestHeaders.set('x-pathname', pathname)
  const res = NextResponse.next({ request: { headers: requestHeaders } })

  // --- Bot logging (fire-and-forget) ---
  const ua = req.headers.get('user-agent') || ''
  // Pages, Markdown files, llms.txt…: ?agent= or X-Agent-Name, if given. This runs before the CDN cache, so cached
  // replies are logged too
  const pageAgent = pathname === '/mcp' ? '' : claimedAgentName(req.headers, req.nextUrl.searchParams)
  // Every /mcp, /a2a and agent search request comes from an agent, whatever its user agent (Cursor, openai-mcp, undici…).
  // So does a request with an agent name, even with a normal Chrome user agent
  // and a request for Markdown
  const isAgentOnly = pathname === '/mcp' || pathname === '/a2a' || pathname === AGENT_SEARCH_PATH || asMarkdown
  if (
    BOT_LOG_URL &&
    ((isAgentOnly && req.method !== 'OPTIONS') || pageAgent || isSigned(req) || BOT_UA_REGEX.test(ua))
  ) {
    // Classify content type for response size estimation
    let content_type = 'html'
    if (pathname === '/mcp') content_type = 'mcp'
    else if (pathname === '/a2a') content_type = 'a2a'
    else if (pathname === '/openapi.json') content_type = 'openapi'
    else if (AGENT_CATALOGS.has(pathname)) content_type = 'ard'
    else if (pathname.endsWith('.md') || pathname === AGENT_SEARCH_PATH || asMarkdown) content_type = 'markdown'
    else if (pathname === '/llms.txt' || pathname === '/llms.md') content_type = 'llms_txt'
    else if (pathname === '/robots.txt') content_type = 'robots_txt'
    else if (pathname === '/sitemap.txt') content_type = 'sitemap_txt'
    else if (pathname.endsWith('.xml') || pathname.startsWith('/feed')) content_type = 'xml_feed'

    let claim: AgentClaim | Promise<AgentClaim | undefined> | undefined
    if (pathname === '/mcp' && req.method === 'POST') claim = mcpClient(req.clone())
    else if (pageAgent) claim = { source: 'page', name: pageAgent }

    logBotHit(req, event, content_type, claim)
  }

  // The Markdown route sets its own headers
  if (asMarkdown) {
    const url = req.nextUrl.clone()
    url.pathname = pathname === '/' ? '/markdown' : `/markdown${pathname}`
    return NextResponse.rewrite(url)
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

  // Next.js adds its own Link header (font and CSS preloads)
  if (pathname === '/') res.headers.append('Link', DISCOVERY_LINKS)

  return res
}

export const config = {
  matcher: [
    // Catch all page routes; exclude api, _next, favicon, and static assets
    '/((?!api|_next|favicon).*)',
    // The public JSON API is the only API logged
    '/api/v1/:path*',
  ],
}
