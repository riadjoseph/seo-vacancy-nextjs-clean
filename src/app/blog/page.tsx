import Link from 'next/link'
import { allPosts } from '@/content/blog'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Breadcrumbs, generateBreadcrumbSchema, type BreadcrumbItem } from '@/components/ui/breadcrumbs'

export const metadata = {
  title: 'Blog',
  description: 'Articles, guides, and resources for SEO professionals.',
  alternates: {
    canonical: '/blog',
  },
}

export default function BlogIndexPage() {
  const posts = allPosts.sort((a, b) => (a.date < b.date ? 1 : -1))

  return (
    <div className="container mx-auto px-4 py-8 max-w-4xl">
      {(() => {
        const items: BreadcrumbItem[] = [
          { label: 'SEO Jobs', href: '/' },
          { label: 'Blog' },
        ]
        const schema = generateBreadcrumbSchema(items, 'https://seo-vacancy.eu')
        return (
          <>
            <div className="mb-4">
              <Breadcrumbs items={items} />
            </div>
            <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
          </>
        )
      })()}
      <h1 className="text-3xl font-bold mb-6">Blog</h1>
      <aside className="mb-6 rounded-lg border-l-4 border-blue-400 bg-blue-50 dark:bg-blue-950/40 p-4">
        <p className="text-gray-700 dark:text-gray-300">
          <strong>New:</strong> search our SEO &amp; GEO jobs from your AI assistant. Connect Claude, ChatGPT, Cursor or
          VS Code to our free MCP server and API.{' '}
          <Link href="/agents" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">
            See how to connect
          </Link>
        </p>
      </aside>
      <div className="space-y-4">
        {posts.map(post => (
          <Card key={post.slug}>
            <CardHeader>
              <Link href={`/blog/${post.slug}`} className="text-2xl font-semibold hover:text-blue-600 dark:hover:text-blue-400">
                {post.title}
              </Link>
              <p className="text-sm text-gray-500 dark:text-gray-400" suppressHydrationWarning>
                {new Date(post.date).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}
              </p>
            </CardHeader>
            {post.summary && (
              <CardContent>
                <p className="text-gray-700 dark:text-gray-300">{post.summary}</p>
              </CardContent>
            )}
          </Card>
        ))}
      </div>
    </div>
  )
}
