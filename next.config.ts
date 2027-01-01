import type { NextConfig } from "next";
import path from "path";
import { AGENT_CHECK_IN_URL } from "./src/lib/agent-check-in";

// Pages with a Markdown version at the same address (see src/lib/markdown-pages.ts)
const MARKDOWN_PAGES = ['/', '/agents', '/blog', '/blog/:slug', '/job/:slug', '/jobs/:kind(city|tag)/:name'];

const nextConfig: NextConfig = {
  // A package-lock.json in the home folder made Turbopack pick the wrong workspace root.
  turbopack: {
    root: path.resolve(__dirname),
  },
  async redirects() {
    return [
      {
        source: '/tag/:slug*',
        destination: '/jobs/tag/:slug*',
        permanent: true,
      },
    ]
  },
  async headers() {
    return [
      {
        // Tells AI agents that read headers where to say who they are (optional, see /agents#check-in)
        source: '/:path*',
        headers: [{ key: 'X-Agent-Check-In', value: AGENT_CHECK_IN_URL }],
      },
      {
        // Not on HTML pages: Next.js sends its own Link header there (font and CSS preloads)
        source: '/(api/v1/.*|mcp|llms\\.txt|llms\\.md|openapi\\.json)',
        headers: [{ key: 'Link', value: `<${AGENT_CHECK_IN_URL}>; rel="https://seo-vacancy.eu/agents#check-in"` }],
      },
      // Next.js overwrites the Vary header of HTML pages, also the one set in the middleware, so "Accept" is added here
      // to Next's own list. Only Vercel applies it: "next start" drops it.
      ...MARKDOWN_PAGES.map((source) => ({
        source,
        headers: [
          {
            key: 'Vary',
            value: 'rsc, next-router-state-tree, next-router-prefetch, next-router-segment-prefetch, Accept',
          },
        ],
      })),
      {
        // Cache static assets (images, fonts, etc.) for 1 year
        source: '/(.*)\\.(jpg|jpeg|png|gif|webp|svg|ico|woff|woff2|ttf|eot|otf)$',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        // Cache CSS and JS chunks for 1 year (Next.js includes hash in filename)
        source: '/_next/static/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        // Cache API routes for shorter duration (5 minutes). Not the health check: it sets its own, and this would win
        source: '/api/((?!v1/status$).*)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, s-maxage=300, stale-while-revalidate=600',
          },
        ],
      },
      {
        // Cache XML files (sitemap.xml, feed.xml) for 1 hour
        source: '/(sitemap\\.xml|feed\\.xml)',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, s-maxage=3600',
          },
          {
            key: 'Content-Type',
            value: 'application/xml; charset=utf-8',
          },
        ],
      },
      {
        // Cache sitemap.txt for 1 hour (plain text format)
        source: '/sitemap.txt',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, s-maxage=3600',
          },
          {
            key: 'Content-Type',
            value: 'text/plain; charset=utf-8',
          },
        ],
      },
      {
        // Cache robots.txt for 1 hour (text/plain, not XML)
        source: '/robots.txt',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, s-maxage=3600',
          },
          {
            key: 'Content-Type',
            value: 'text/plain; charset=utf-8',
          },
        ],
      },
    ]
  },
};

export default nextConfig;
