import { buildLlmsTxt } from '@/lib/llms'

export async function GET() {
  const baseUrl = process.env.NEXTAUTH_URL || 'https://seo-vacancy.eu'
  return new Response(buildLlmsTxt(baseUrl), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=0, s-maxage=3600',
    },
  })
}
