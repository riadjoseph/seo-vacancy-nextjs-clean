import { createClient } from '@/lib/supabase/server'
import { JobCard, JOB_CARD_COLUMNS } from '@/components/JobCard'
import { sanitize } from '@/lib/jobs-api'
import { ServerPagination, ServerPaginationSummary } from '@/components/ui/server-pagination'
import { calculatePagination } from '@/utils/pagination'
import { AiAssistantsSection } from '@/components/AiAssistantsSection'
import { HomeHero } from '@/components/home/HomeHero'
import { HomeSearchBar } from '@/components/home/HomeSearchBar'
import { AgentCheckIn } from '@/components/home/AgentCheckIn'
import { BrowseLinks } from '@/components/home/BrowseLinks'
import { getHomeData } from '@/lib/home-data'


interface JobsListProps {
  searchParams: {
    q?: string
    category?: string
    city?: string
    tags?: string[]
    page?: string
  }
}

async function JobsList({ searchParams }: JobsListProps) {
  // Normalize tags to always be an array for this component
  const normalizedSearchParams = {
    ...searchParams,
    tags: searchParams.tags ? (Array.isArray(searchParams.tags) ? searchParams.tags : [searchParams.tags]) : undefined
  }
  
  const supabase = await createClient()
  const currentPage = Math.max(1, parseInt(searchParams.page || '1', 10) || 1)
  const itemsPerPage = 24 // even number: no lone card in the 2-column grid
  const offset = (currentPage - 1) * itemsPerPage

  // Base query for counting total items
  let countQuery = supabase
    .from('jobs')
    .select('id', { count: 'exact', head: true })

  // Base query for fetching jobs
  let dataQuery = supabase
    .from('jobs')
    .select(JOB_CARD_COLUMNS)
    .order('featured', { ascending: false })
    .order('created_at', { ascending: false })
    .range(offset, offset + itemsPerPage - 1)

  // Filter out expired jobs
  const currentDate = new Date().toISOString()
  const expiredFilter = `expires_at.is.null,expires_at.gte.${currentDate}`
  countQuery = countQuery.or(expiredFilter)
  dataQuery = dataQuery.or(expiredFilter)

  // Apply filters based on search params
  // Sanitized: commas or brackets in the text would otherwise change the filter
  const searchTerm = normalizedSearchParams.q ? sanitize(normalizedSearchParams.q) : ''
  if (searchTerm) {
    const searchFilter = `title.ilike.%${searchTerm}%,company_name.ilike.%${searchTerm}%,description.ilike.%${searchTerm}%,category.ilike.%${searchTerm}%`
    countQuery = countQuery.or(searchFilter)
    dataQuery = dataQuery.or(searchFilter)
  }
  
  if (normalizedSearchParams.category) {
    countQuery = countQuery.eq('category', normalizedSearchParams.category)
    dataQuery = dataQuery.eq('category', normalizedSearchParams.category)
  }
  
  if (normalizedSearchParams.city) {
    // Case-insensitive exact match (escape LIKE wildcards)
    const cityPattern = normalizedSearchParams.city.replace(/[\\%_]/g, (c) => `\\${c}`)
    countQuery = countQuery.ilike('city', cityPattern)
    dataQuery = dataQuery.ilike('city', cityPattern)
  }
  
  if (normalizedSearchParams.tags && normalizedSearchParams.tags.length > 0) {
    const tags = Array.isArray(normalizedSearchParams.tags) ? normalizedSearchParams.tags : [normalizedSearchParams.tags]
    countQuery = countQuery.contains('tags', tags)
    dataQuery = dataQuery.contains('tags', tags)
  }

  // Execute both queries
  const [{ data: jobs }, { count }] = await Promise.all([
    dataQuery,
    countQuery
  ])

  // Calculate pagination data
  const paginationData = calculatePagination(currentPage, count || 0, itemsPerPage)

  if (!jobs?.length) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <ServerPaginationSummary data={paginationData} />
        </div>
        <div className="text-center py-12">
          <p className="text-muted-foreground text-lg">No jobs found.</p>
        </div>
      </div>
    )
  }

  const featuredJobs = jobs.filter(job => job.featured)
  const regularJobs = jobs.filter(job => !job.featured)

  return (
    <>
      {/* Results summary */}
      <div className="flex justify-between items-center mb-6">
        <ServerPaginationSummary data={paginationData} />
      </div>

      {/* Featured Jobs (only show on first page for clean pagination) */}
      {featuredJobs.length > 0 && currentPage === 1 && (
        <div className="mb-12">
          <div className="flex items-center gap-4 mb-6 flex-wrap">
            <h2 className="text-2xl font-bold">Featured Jobs</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {featuredJobs.map((job) => (
              <JobCard key={job.id} job={job} isFeatured={true} />
            ))}
          </div>
        </div>
      )}

      {/* All Jobs */}
      <div className="mb-12">
        <h2 className="text-2xl font-bold mb-6">
          {currentPage === 1 && featuredJobs.length > 0 ? 'All Jobs' : 'Jobs'}
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {(currentPage === 1 ? regularJobs : jobs).map((job) => (
            <JobCard key={job.id} job={job} />
          ))}
        </div>
      </div>

      {/* Pagination */}
      <div className="flex justify-center">
        <ServerPagination 
          data={paginationData} 
          basePath="/" 
          searchParams={{
            ...Object.fromEntries(
              Object.entries(searchParams).map(([key, value]) => [
                key, 
                Array.isArray(value) ? value.join(',') : value
              ])
            )
          } as Record<string, string>} 
        />
      </div>
    </>
  )
}


interface HomeProps {
  searchParams: Promise<{
    q?: string
    category?: string
    city?: string
    tags?: string | string[]
    page?: string
    cache?: string
  }>
}

export async function generateMetadata({ searchParams }: HomeProps) {
  const params = await searchParams
  const currentPage = Math.max(1, parseInt(params.page || '1', 10) || 1)

  // Build canonical URL
  const searchParamsObj = new URLSearchParams()
  if (params.q) searchParamsObj.set('q', params.q)
  if (params.category) searchParamsObj.set('category', params.category)
  if (params.city) searchParamsObj.set('city', params.city)
  if (params.tags) {
    const tags = Array.isArray(params.tags) ? params.tags : [params.tags]
    tags.forEach(tag => searchParamsObj.append('tags', tag))
  }
  if (currentPage > 1) searchParamsObj.set('page', currentPage.toString())

  const isFiltered = Boolean(params.q || params.category || params.city || params.tags)
  const canonicalPath = searchParamsObj.toString() ? `/?${searchParamsObj.toString()}` : '/'

  return {
    alternates: {
      canonical: canonicalPath,
    },
    // Filtered views are for visitors, not for Google: the city and tag pages are the indexable versions.
    ...(isFiltered ? { robots: { index: false, follow: true } } : {}),
    openGraph: {
      title: 'SEO & GEO Jobs in Europe',
      description:
        'Hand-picked SEO, GEO, AI search and martech jobs across Europe. Search by city and specialisation, or post a job for free.',
      siteName: 'SEO & GEO Jobs Europe',
      type: 'website',
      url: canonicalPath,
    },
  }
}

export default async function Home({ searchParams }: HomeProps) {
  const params = await searchParams
  
  // Check for cache purge parameter
  if (params.cache === 'purge') {
    // Prepare clean URL without cache parameter
    const cleanParams = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (key !== 'cache' && value) {
        if (Array.isArray(value)) {
          value.forEach(v => cleanParams.append(key, v))
        } else {
          cleanParams.set(key, value)
        }
      }
    })
    const redirectUrl = cleanParams.toString() ? `/?${cleanParams.toString()}` : '/'
    
    // Redirect to cache purge API with redirect URL
    const { redirect } = await import('next/navigation')
    redirect(`/api/cache-purge?redirect=${encodeURIComponent(redirectUrl)}`)
  }

  // Stats and browse links are extras: never let them break the job list.
  const homeData = await getHomeData().catch((err) => {
    console.error('Home data failed', err)
    return { openJobs: 0, newThisWeek: 0, cities: [], tags: [] }
  })

  const searchActionSchema = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "name": "SEO & GEO Jobs Europe",
    "url": "https://seo-vacancy.eu/",
    "potentialAction": {
      "@type": "SearchAction",
      "target": {
        "@type": "EntryPoint",
        "urlTemplate": "https://seo-vacancy.eu/search?q={query}"
      },
      "query-input": "required name=query"
    }
  }

  return (
    <>
      {/* SearchAction JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(searchActionSchema) }}
      />

      <div className="container mx-auto py-8 px-4">
        <HomeHero
          openJobs={homeData.openJobs}
          cities={homeData.cities.length}
          newThisWeek={homeData.newThisWeek}
        />

        <HomeSearchBar
          cities={homeData.cities.map((c) => ({ label: c.city, slug: c.slug }))}
          tags={homeData.tags.map((t) => ({ label: t.tag, slug: t.slug }))}
          initial={{
            q: params.q,
            city: params.city,
            tag: Array.isArray(params.tags) ? params.tags[0] : params.tags,
          }}
        />

        <AgentCheckIn />

        <div id="jobs" className="scroll-mt-20">
        <JobsList searchParams={{
          ...params,
          tags: params.tags ? (Array.isArray(params.tags) ? params.tags : [params.tags]) : undefined
        }} />
        </div>

        <BrowseLinks cities={homeData.cities} tags={homeData.tags} />

        <AiAssistantsSection />
      </div>
    </>
  )
}