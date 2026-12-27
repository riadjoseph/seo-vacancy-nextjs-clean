import { OIDC_ISSUER, oidcJsonHeaders } from '@/lib/oidc-issuer'

export const dynamic = 'force-static'

export function GET() {
  return Response.json(
    {
      issuer: OIDC_ISSUER,
      jwks_uri: `${OIDC_ISSUER}/.well-known/jwks.json`,
      response_types_supported: ['code'],
      subject_types_supported: ['public'],
      id_token_signing_alg_values_supported: ['ES256'],
    },
    { headers: oidcJsonHeaders }
  )
}
