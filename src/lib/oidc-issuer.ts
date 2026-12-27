// Our own token issuer, trusted by Supabase through Third-Party Auth (Custom OIDC).
// Only public data lives here: the issuer URL and the public signing key(s).
// The private key is never in the repo.

export const OIDC_ISSUER = 'https://seo-vacancy.eu/oidc'

export const OIDC_PUBLIC_JWKS = {
  keys: [
    {
      kty: 'EC',
      crv: 'P-256',
      x: 'CdiyYZaJccKZ06zwHEaj_Hf8hxjg6KlIpF_WcmWuMVI',
      y: 'B6UlALZHifKG8RSMPlLOoDIlV_2bq__uVKOYhPwKPJ8',
      kid: 'sv-test-1',
      alg: 'ES256',
      use: 'sig',
    },
  ],
}

export const oidcJsonHeaders = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'public, max-age=300',
  'Access-Control-Allow-Origin': '*',
}
