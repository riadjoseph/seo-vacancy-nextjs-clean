'use client'

import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { usePathname, useSearchParams } from 'next/navigation'
import { PaginationData, generatePageUrl } from '@/utils/pagination'
import { cn } from '@/lib/utils'

interface PaginationProps {
  data: PaginationData
  className?: string
}

export function Pagination({ data, className }: PaginationProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const baseUrl = `${pathname}`

  if (data.totalPages <= 1) {
    return null
  }

  return (
    <nav
      className={cn('flex items-center justify-center space-x-1', className)}
      aria-label="Pagination Navigation"
    >
      {/* Previous Button */}
      {data.hasPrevPage ? (
        <Link
          href={generatePageUrl(baseUrl, data.currentPage - 1, searchParams)}
          className="flex items-center px-3 py-2 text-sm font-medium text-gray-500 dark:text-gray-400 bg-background border border-gray-300 dark:border-gray-600 rounded-l-md hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          aria-label="Go to previous page"
        >
          <ChevronLeft className="w-4 h-4 mr-1" />
          Previous
        </Link>
      ) : (
        <span className="flex items-center px-3 py-2 text-sm font-medium text-gray-300 bg-gray-100 dark:bg-muted border border-gray-300 dark:border-gray-600 rounded-l-md cursor-not-allowed">
          <ChevronLeft className="w-4 h-4 mr-1" />
          Previous
        </span>
      )}

      {/* Ghostblock Page Numbers */}
      <div className="flex items-center space-x-1">
        {data.ranges.map((range) => {
          if (range.type === 'ellipsis') {
            return (
              <span
                key={range.key}
                className="px-3 py-2 text-sm font-medium text-gray-500 dark:text-gray-400"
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
              href={generatePageUrl(baseUrl, range.page!, searchParams)}
              className={cn(
                'px-3 py-2 text-sm font-medium border transition-colors',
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
          href={generatePageUrl(baseUrl, data.currentPage + 1, searchParams)}
          className="flex items-center px-3 py-2 text-sm font-medium text-gray-500 dark:text-gray-400 bg-background border border-gray-300 dark:border-gray-600 rounded-r-md hover:bg-gray-50 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
          aria-label="Go to next page"
        >
          Next
          <ChevronRight className="w-4 h-4 ml-1" />
        </Link>
      ) : (
        <span className="flex items-center px-3 py-2 text-sm font-medium text-gray-300 bg-gray-100 dark:bg-muted border border-gray-300 dark:border-gray-600 rounded-r-md cursor-not-allowed">
          Next
          <ChevronRight className="w-4 h-4 ml-1" />
        </span>
      )}
    </nav>
  )
}

// Results summary component
interface PaginationSummaryProps {
  data: PaginationData
  className?: string
}

export function PaginationSummary({ data, className }: PaginationSummaryProps) {
  // Ensure all values are valid numbers
  const currentPage = isNaN(data.currentPage) ? 1 : data.currentPage
  const itemsPerPage = isNaN(data.itemsPerPage) ? 25 : data.itemsPerPage
  const totalItems = isNaN(data.totalItems) ? 0 : data.totalItems
  
  const startItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1
  const endItem = totalItems === 0 ? 0 : Math.min(currentPage * itemsPerPage, totalItems)

  // Don't show summary if there are no items
  if (totalItems === 0) {
    return (
      <div className={cn('text-sm text-gray-600 dark:text-gray-400', className)}>
        No jobs found
      </div>
    )
  }

  return (
    <div className={cn('text-sm text-gray-600 dark:text-gray-400', className)}>
      Showing <span className="font-medium">{startItem}</span> to{' '}
      <span className="font-medium">{endItem}</span> of{' '}
      <span className="font-medium">{totalItems}</span> jobs
    </div>
  )
}