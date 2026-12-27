import { OIDC_PUBLIC_JWKS, oidcJsonHeaders } from '@/lib/oidc-issuer'

export const dynamic = 'force-static'

export function GET() {
  return Response.json(OIDC_PUBLIC_JWKS, { headers: oidcJsonHeaders })
}
