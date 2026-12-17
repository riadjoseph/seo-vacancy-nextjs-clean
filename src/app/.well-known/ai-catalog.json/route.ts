import { ARD_CONTENT_TYPE, buildArdManifest } from '@/lib/ard'

export const dynamic = 'force-static'

export function GET() {
  return new Response(JSON.stringify(buildArdManifest(), null, 2), {
    headers: {
      'Content-Type': `${ARD_CONTENT_TYPE}; charset=utf-8`,
      'Access-Control-Allow-Origin': '*',
      'Cache-Control': 'public, max-age=3600',
    },
  })
}
