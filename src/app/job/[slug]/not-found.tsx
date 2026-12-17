import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Search, ArrowLeft } from 'lucide-react'
import { NotFoundRelatedJobs } from '@/components/NotFoundRelatedJobs'

export default function NotFound() {
  return (
    <div className="container mx-auto py-8 px-4">
      <div className="mb-6">
        <Link href="/" className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300">
          <ArrowLeft className="h-4 w-4" />
          Back to Jobs
        </Link>
      </div>

      <Card className="border-gray-200 dark:border-gray-700 bg-gray-50 dark:bg-muted">
        <CardContent className="p-8 text-center">
          <Search className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100 mb-2">Sorry This Job is Gone: Check Out More Below</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-6">
            The job you&apos;re looking for has been removed and is no longer available.
          </p>
          <div className="flex gap-4 justify-center">
            <Link href="/">
              <Button>Browse Other SEO Jobs</Button>
            </Link>
          </div>
        </CardContent>
      </Card>

      <NotFoundRelatedJobs />
    </div>
  )
}
