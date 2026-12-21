// OAuth consent screen for Supabase Auth's OAuth 2.1 server.
// An AI assistant (Claude, ChatGPT…) connecting to /mcp/employer sends the user here.
// New users sign in (or sign up) first, then approve access to post jobs as themselves.
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Connect your AI assistant', robots: { index: false, follow: false } }

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="container mx-auto py-12 px-4">
      <Card className="max-w-md mx-auto p-6">{children}</Card>
    </div>
  )
}

export default async function ConsentPage({
  searchParams,
}: {
  searchParams: Promise<{ authorization_id?: string }>
}) {
  const { authorization_id: authorizationId } = await searchParams
  if (!authorizationId) {
    return (
      <Shell>
        <CardContent>This link is missing its authorization request. Start the connection again from your assistant.</CardContent>
      </Shell>
    )
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    const back = `/oauth/consent?authorization_id=${encodeURIComponent(authorizationId)}`
    redirect(`/auth/signin?redirect=${encodeURIComponent(back)}`)
  }

  const { data, error } = await supabase.auth.oauth.getAuthorizationDetails(authorizationId)
  if (error || !data) {
    return (
      <Shell>
        <CardContent>
          This request has expired or is invalid. Start the connection again from your assistant.
        </CardContent>
      </Shell>
    )
  }
  // Already approved before: go straight back to the assistant.
  if (!('authorization_id' in data)) redirect(data.redirect_url)

  const clientName = data.client.name || 'An AI assistant'

  return (
    <Shell>
      <CardHeader>
        <h1 className="text-2xl font-bold">Connect {clientName}</h1>
      </CardHeader>
      <CardContent className="space-y-4 text-gray-700 dark:text-gray-300">
        <p>
          <strong>{clientName}</strong> wants to use your SEO &amp; GEO Jobs Europe account{' '}
          <strong>{user.email}</strong> to:
        </p>
        <ul className="list-disc pl-5 space-y-1">
          <li>post job ads in your name (your first ad is reviewed before it goes live)</li>
          <li>see, edit and close the jobs you posted</li>
        </ul>
        <p className="text-sm">It can&apos;t see anyone else&apos;s jobs or change your sign-in details. You can disconnect it at any time.</p>
        <p className="text-xs text-gray-500 break-all">Returns to: {data.redirect_uri}</p>
        <form action="/api/oauth/decision" method="post" className="flex gap-3 pt-2">
          <input type="hidden" name="authorization_id" value={data.authorization_id} />
          <Button type="submit" name="decision" value="approve">
            Allow
          </Button>
          <Button type="submit" name="decision" value="deny" variant="outline">
            Cancel
          </Button>
        </form>
      </CardContent>
    </Shell>
  )
}
