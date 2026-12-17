import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { PaginationData } from '@/utils/pagination'
import { cn } from '@/lib/utils'

interface ServerPaginationProps {
  data: PaginationData
  className?: string
  basePath?: string
  searchParams?: URLSearchParams | Record<string, string>
}

function generatePageUrl(
  basePath: string = '/', 
  page: number, 
  searchParams?: URLSearchParams | Record<string, string>
): string {
  const url = new URL(basePath, 'http://localhost')
  
  // Convert searchParams to URLSearchParams if it's a plain object
  let params: URLSearchParams
  if (searchParams instanceof URLSearchParams) {
    params = searchParams
  } else if (searchParams) {
    params = new URLSearchParams()
    Object.entries(searchParams).forEach(([key, value]) => {
      if (value) params.set(key, value)
    })
  } else {
    params = new URLSearchParams()
  }
  
  // Copy existing params except 'page'
  params.forEach((value, key) => {
    if (key !== 'page') {
      url.searchParams.set(key, value)
    }
  })
  
  // Set page (remove if page 1)
  if (page === 1) {
    url.searchParams.delete('page')
  } else {
    url.searchParams.set('page', page.toString())
  }
  
  return url.pathname + url.search
}

export function ServerPagination({ data, className, basePath = '/', searchParams }: ServerPaginationProps) {
  if (data.totalPages <= 1) {
    return null
  }

  return (
    <nav
      className={cn('flex items-center justify-center gap-1 flex-wrap', className)}
      aria-label="Pagination Navigation"
    >
      {/* Previous Button */}
      {data.hasPrevPage ? (
        <Link
          href={generatePageUrl(basePath, data.currentPage - 1, searchParams)}
          className="flex items-center px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400 bg-background border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          aria-label="Go to previous page"
        >
          <ChevronLeft className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-1" />
          <span className="hidden sm:inline">Previous</span>
        </Link>
      ) : (
        <span className="flex items-center px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium text-gray-300 bg-gray-100 dark:bg-muted border border-gray-300 dark:border-gray-600 rounded-md cursor-not-allowed">
          <ChevronLeft className="w-3 h-3 sm:w-4 sm:h-4 sm:mr-1" />
          <span className="hidden sm:inline">Previous</span>
        </span>
      )}

      {/* Page Numbers */}
      <div className="flex items-center gap-1">
        {data.ranges.map((range) => {
          if (range.type === 'ellipsis') {
            return (
              <span
                key={range.key}
                className="px-2 py-2 text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400"
                aria-hidden="true"
              >
                ...
              </span>
            )
          }

          const isCurrentPage = range.page === data.currentPage
          
          return (
            <Link
              key={range.key}
              href={generatePageUrl(basePath, range.page!, searchParams)}
              className={cn(
                'px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium border rounded-md transition-colors min-w-[32px] sm:min-w-[36px] text-center',
                isCurrentPage
                  ? 'bg-blue-600 text-white border-blue-600 cursor-default'
                  : 'text-gray-700 dark:text-gray-300 bg-background border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-gray-100'
              )}
              aria-label={
                isCurrentPage
                  ? `Current page, page ${range.page}`
                  : `Go to page ${range.page}`
              }
              aria-current={isCurrentPage ? 'page' : undefined}
            >
              {range.page}
            </Link>
          )
        })}
      </div>

      {/* Next Button */}
      {data.hasNextPage ? (
        <Link
          href={generatePageUrl(basePath, data.currentPage + 1, searchParams)}
          className="flex items-center px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium text-gray-500 dark:text-gray-400 bg-background border border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          aria-label="Go to next page"
        >
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 sm:ml-1" />
        </Link>
      ) : (
        <span className="flex items-center px-2 sm:px-3 py-2 text-xs sm:text-sm font-medium text-gray-300 bg-gray-100 dark:bg-muted border border-gray-300 dark:border-gray-600 rounded-md cursor-not-allowed">
          <span className="hidden sm:inline">Next</span>
          <ChevronRight className="w-3 h-3 sm:w-4 sm:h-4 sm:ml-1" />
        </span>
      )}
    </nav>
  )
}

// Results summary component
interface ServerPaginationSummaryProps {
  data: PaginationData
  className?: string
}

export function ServerPaginationSummary({ data, className }: ServerPaginationSummaryProps) {
  const currentPage = isNaN(data.currentPage) ? 1 : data.currentPage
  const itemsPerPage = isNaN(data.itemsPerPage) ? 25 : data.itemsPerPage
  const totalItems = isNaN(data.totalItems) ? 0 : data.totalItems
  
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1
  const endItem = totalItems === 0 ? 0 : Math.min(currentPage * itemsPerPage, totalItems)

  if (totalItems === 0) {
    return (
      <div className={cn('text-sm text-muted-foreground', className)}>
        No jobs found
      </div>
    )
  }

  return (
    <div className={cn('text-sm text-muted-foreground', className)}>
      Showing <span className="font-medium">{startItem}</span> to{' '}
      <span className="font-medium">{endItem}</span> of{' '}
      <span className="font-medium">{totalItems}</span> jobs
    </div>
  )
}