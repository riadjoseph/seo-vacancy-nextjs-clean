// Receives Allow / Cancel from /oauth/consent and sends the browser back to the AI assistant.
import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST(request: NextRequest) {
  // Same-origin form posts only (CSRF guard on top of SameSite cookies).
  const origin = request.headers.get('origin')
  if (origin && origin !== request.nextUrl.origin) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const form = await request.formData()
  const authorizationId = String(form.get('authorization_id') ?? '')
  const decision = String(form.get('decision') ?? '')
  if (!authorizationId || !['approve', 'deny'].includes(decision)) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    const back = `/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`
    return NextResponse.redirect(new URL(`/auth/signin?redirect=${encodeURIComponent(back)}`, request.url), 303)
  }

  const { data, error } =
    decision === 'approve'
      ? await supabase.auth.oauth.approveAuthorization(authorizationId, { skipBrowserRedirect: true })
      : await supabase.auth.oauth.denyAuthorization(authorizationId, { skipBrowserRedirect: true })

  if (error || !data?.redirect_url) {
    console.error('OAuth decision failed:', error)
    return NextResponse.redirect(new URL(`/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`, request.url), 303)
  }

  return NextResponse.redirect(data.redirect_url, 303)
}
