import { notFound } from 'next/navigation'
import { Metadata } from 'next'
import Link from 'next/link'
import Image from 'next/image'
import ReactMarkdown from 'react-markdown'
import { createPublicClient } from '@/lib/supabase/public'
import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Breadcrumbs, generateBreadcrumbSchema, type BreadcrumbItem } from '@/components/ui/breadcrumbs'
import { ExpandableJobDescription } from '@/components/ExpandableJobDescription'
import { ApplyButton } from '@/components/ApplyButton'
import { LocationInitializer } from '@/components/LocationInitializer'
import { RelatedJobs } from '@/components/RelatedJobs'
import { JobPageActions } from '@/components/JobPageActions'
import {
  MapPin,
  Briefcase,
  Calendar,
  Building2
} from 'lucide-react'
import { createTagSlug } from '@/utils/tagUtils'
import { jsonLd } from '@/lib/json-ld'
import { SHOW_JOB_DESCRIPTION } from '@/config/features'
import { getPageContext } from '@/lib/page-context'
import { CITY_LOOKUP } from '@/data/cityClusters'
import type { Tables } from '@/lib/supabase/types'


type Job = Tables<'jobs'>

// schema.org values for the categories of the post-a-job form
const EMPLOYMENT_TYPES: Record<string, string> = {
  'Full-time permanent': 'FULL_TIME',
  'Part-time permanent': 'PART_TIME',
  'Remote freelance': 'CONTRACTOR',
  'On-premise freelance': 'CONTRACTOR',
  'Contract (fixed-term)': 'TEMPORARY',
  Consultancy: 'CONTRACTOR',
  Internship: 'INTERN',
  'Agency positions': 'OTHER',
}
const CURRENCY_CODES: Record<string, string> = { '€': 'EUR', $: 'USD', '£': 'GBP' }

// Cache this page for 30 days (matches job lifetime)
// Next.js will regenerate it every 30 days or when you manually purge
export const revalidate = 2592000 // 30 days in seconds

interface JobPageProps {
  params: Promise<{
    slug: string
  }>
  searchParams?: Promise<{
    cache?: string
  }>
}
async function getJobBySlug(slug: string): Promise<Job | null> {
  const supabase = createPublicClient()

  const { data: job, error } = await supabase
    .from('jobs')
    .select('*')
    .eq('slug', slug)
    .single()

  if (error || !job) {
    return null
  }

  return job
}

export async function generateMetadata({ params }: JobPageProps): Promise<Metadata> {
  const { slug } = await params
  const job = await getJobBySlug(slug)
  const baseUrl = process.env.NEXTAUTH_URL || 'https://seo-vacancy.eu'

  if (!job) {
    // For 404 pages, Next.js automatically adds noindex when notFound() is called
    // So we don't need to explicitly set robots metadata here to avoid duplicate meta tags
    return {
      title: 'Job Not Found - Permanently Removed',
      description: 'The job you are looking for has been removed and is no longer available.',
    }
  }

  // Check if job is expired
  const isExpired = job.expires_at && new Date(job.expires_at) < new Date()

  if (isExpired) {
    // For expired jobs, don't include canonical tag and don't index
    return {
      title: `${job.title} - Job Expired`,
      description: 'This job posting has expired and is no longer accepting applications.',
      robots: {
        index: false,
        follow: true,
      },
    }
  }

  // Title: {job title} in {city} at {company name}
  const cityPart = job.city ? ` in ${job.city}` : ''
  const seoTitle = `${job.title}${cityPart} at ${job.company_name}`

  // Meta Description: {tag specializations} skills required at {company name} for an SEO Job in {city} -> Apply now: {job title}.
  const skillsText = job.tags && job.tags.length > 0 ? `${job.tags.join(', ')} skills` : 'SEO skills'
  const cityText = job.city ? ` in ${job.city}` : ''
  const metaDescription = `${skillsText} required at ${job.company_name} for an SEO Job${cityText} -> Apply now: ${job.title}.`
  const canonicalUrl = `${baseUrl}/job/${slug}`
  const logoCandidate = job.company_logo?.trim()
  const ogImage = logoCandidate && logoCandidate !== "'" ? logoCandidate : `${baseUrl}/apple-touch-icon.png`
  const ogImageAlt = `${job.title} at ${job.company_name}`

  return {
    title: seoTitle,
    description: metaDescription,
    alternates: {
      canonical: canonicalUrl,
      types: {
        'text/markdown': `${baseUrl}/job/${slug}/job.md`,
      },
    },
    openGraph: {
      title: seoTitle,
      description: metaDescription,
      type: 'article',
      publishedTime: job.created_at || undefined,
      url: canonicalUrl,
      images: [
        {
          url: ogImage,
          width: 1200,
          height: 630,
          alt: ogImageAlt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: seoTitle,
      description: metaDescription,
      images: [ogImage],
    },
  }
}

export default async function JobPage({ params, searchParams }: JobPageProps) {
  const { slug } = await params
  const searchParamsResolved = searchParams ? await searchParams : {}

  // Check for cache purge parameter
  if (searchParamsResolved.cache === 'purge') {
    // Redirect to cache purge API with redirect URL
    const { redirect } = await import('next/navigation')
    redirect(`/api/cache-purge/job/${slug}?redirect=${encodeURIComponent(`/job/${slug}`)}`)
  }

  const job = await getJobBySlug(slug)

  if (!job) {
    notFound()
  }

  // Expired jobs should return 404 so search engines drop them quickly
  const isExpired = job.expires_at && new Date(job.expires_at) < new Date()

  if (isExpired) {
    notFound()
  }

  // Set page context so the Footer can show country-relevant cities
  if (job.city) {
    const entry = CITY_LOOKUP[job.city.toLowerCase()]
    if (entry) getPageContext().countryKey = entry.countryKey
  }

  const baseUrl = process.env.NEXTAUTH_URL || 'https://seo-vacancy.eu'

  // Only jobs posted by an employer have an owner; imported jobs don't.
  const isEmployerPost = Boolean(job.user_id)
  const showDescription = Boolean(job.description?.trim()) && (isEmployerPost || SHOW_JOB_DESCRIPTION)

  // Generate breadcrumbs
  const breadcrumbItems: BreadcrumbItem[] = [
    { label: 'SEO Jobs', href: '/' }
  ]
  
  if (job.city) {
    breadcrumbItems.push({ 
      label: job.city, 
      href: `/jobs/city/${job.city.toLowerCase()}` 
    })
  }
  
  breadcrumbItems.push({ 
    label: `${job.title} at ${job.company_name}` 
  })

  const breadcrumbSchema = generateBreadcrumbSchema(breadcrumbItems, 'https://seo-vacancy.eu')
  
  return (
    <div className="container mx-auto py-8 px-4" itemScope itemType="https://schema.org/JobPosting">
      <LocationInitializer city={job.city} />
      <div className="mb-6">
        <Breadcrumbs items={breadcrumbItems} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <div className="flex justify-between items-start gap-4">
                <div className="flex gap-4 flex-1">
                  {job.company_logo && job.company_logo.trim() && job.company_logo !== "'" && (
                    <Image
                      src={job.company_logo}
                      alt={job.company_name}
                      width={64}
                      height={64}
                      className="w-16 h-16 rounded-lg object-cover flex-shrink-0"
                      unoptimized
                      itemProp="image"
                    />
                  )}
                  <div className="flex-1 min-w-0">
                    <h1 className="text-3xl font-bold mb-2" itemProp="title">{job.title}{job.city ? ` ${job.city}` : ''}</h1>
                    <div className="flex items-center gap-2 text-xl text-muted-foreground" itemProp="hiringOrganization" itemScope itemType="https://schema.org/Organization">
                      <Building2 className="h-5 w-5" />
                      <span itemProp="name">{job.company_name}</span>
                    </div>
                  </div>
                </div>
                {job.featured && (
                  <Badge className="bg-yellow-100 dark:bg-yellow-900/40 text-yellow-800 dark:text-yellow-200 border-yellow-300">
                    Featured
                  </Badge>
                )}
              </div>
              
              <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground pt-4">
                {job.city && (
                  <address className="flex items-center gap-1 not-italic" itemProp="jobLocation" itemScope itemType="https://schema.org/Place">
                    <MapPin className="h-4 w-4" />
                    <Link href={`/jobs/city/${job.city.toLowerCase()}`} className="text-primary hover:text-primary/80 hover:underline transition-colors">
                      <span itemProp="address">{job.city}</span>
                    </Link>
                  </address>
                )}
                {job.category && job.category !== 'FULL_TIME' && (
                  <div className="flex items-center gap-1">
                    <Briefcase className="h-4 w-4" />
                    <span itemProp="employmentType">{job.category}</span>
                  </div>
                )}
                {job.created_at && (
                  <div className="flex items-center gap-1">
                    <Calendar className="h-4 w-4" />
                    <time dateTime={job.created_at} itemProp="datePosted" suppressHydrationWarning>Posted {new Date(job.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}</time>
                  </div>
                )}
              </div>
            </CardHeader>
          </Card>

          <JobPageActions
            markdownUrl={`/job/${slug}/job.md`}
            pageUrl={`${baseUrl}/job/${slug}`}
            jobTitle={job.title}
            companyName={job.company_name}
          />

          {job.teaser && job.teaser.trim() && (
            <Card className="bg-primary/5 border-primary/20">
              <CardHeader>
                <h2 className="text-xl font-semibold">What Makes This Opportunity Special</h2>
              </CardHeader>
              <CardContent itemProp="description">
                <div className="rich-article">
                  <ReactMarkdown>
                    {job.teaser}
                  </ReactMarkdown>
                </div>
              </CardContent>
            </Card>
          )}

          {showDescription && (
            <Card>
              <CardHeader>
                <h2 className="text-xl font-semibold">Job Description</h2>
              </CardHeader>
              <CardContent itemProp="description">
                {isEmployerPost ? (
                  <div className="rich-article user-text">
                    <ReactMarkdown
                      components={{
                        // The page already has its h1
                        h1: ({children}) => <h2>{children}</h2>,
                        a: ({href, children}) => <a href={href} rel="nofollow ugc noopener">{children}</a>,
                      }}
                    >
                      {job.description}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <ExpandableJobDescription description={job.description} />
                )}
              </CardContent>
            </Card>
          )}

          {job.company_info && job.company_info.trim() && job.city && job.city !== 'Remote' && (
            <Card>
              <CardHeader>
                <h2 className="text-xl font-semibold">About {job.company_name}</h2>
              </CardHeader>
              <CardContent>
                <div className="rich-article">
                  <ReactMarkdown>
                    {job.company_info}
                  </ReactMarkdown>
                </div>
              </CardContent>
            </Card>
          )}

          {job.faq && job.faq.trim() && (
            <Card>
              <CardHeader>
                <h2 className="text-xl font-semibold">Frequently Asked Questions</h2>
              </CardHeader>
              <CardContent>
                <div className="rich-article">
                  <ReactMarkdown
                    components={{
                      h2: ({children}) => <h2 className="text-base font-bold my-2">{children}</h2>
                    }}
                  >
                    {job.faq}
                  </ReactMarkdown>
                </div>
              </CardContent>
            </Card>
          )}
          
          {job.tags && job.tags.length > 0 && (
            <Card>
              <CardHeader>
                <h2 className="text-xl font-semibold">Skills & Requirements</h2>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {job.tags.map((tag, index) => (
                    <Link key={index} href={`/jobs/tag/${createTagSlug(tag)}`}>
                      <Badge className="bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary cursor-pointer transition-colors border-0" itemProp="skills">
                        {tag}
                      </Badge>
                    </Link>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </div>
        
        <div className="space-y-6" role="complementary" aria-label="Job details">
          <Card className="sticky top-6">
            <CardHeader>
              <h3 className="text-lg font-semibold">Apply for this position</h3>
            </CardHeader>
            <CardContent className="space-y-4">
              <ApplyButton
                jobId={job.id}
                jobTitle={job.title}
                companyName={job.company_name}
                jobUrl={job.job_url}
              />
              
              {job.expires_at && (
                <p className="text-sm text-muted-foreground text-center">
                  <time dateTime={job.expires_at} itemProp="validThrough" suppressHydrationWarning>Application deadline: {new Date(job.expires_at).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}</time>
                </p>
              )}
            </CardContent>
          </Card>
          
          <Card>
            <CardHeader>
              <h3 className="text-lg font-semibold">Job Details</h3>
            </CardHeader>
            <CardContent className="space-y-3">
              {/* Salary (shown only when not hidden and values exist) */}
              {job.hide_salary !== true && (job.salary_min !== null || job.salary_max !== null) && (
                <div className="flex justify-between" itemProp="baseSalary" itemScope itemType="https://schema.org/MonetaryAmount">
                  <span className="text-muted-foreground">Salary:</span>
                  {job.salary_currency && <meta itemProp="currency" content={job.salary_currency} />}
                  <span className="font-medium" itemProp="value" itemScope itemType="https://schema.org/QuantitativeValue">
                    {job.salary_min !== null && <meta itemProp="minValue" content={String(job.salary_min)} />}
                    {job.salary_max !== null && <meta itemProp="maxValue" content={String(job.salary_max)} />}
                    <meta itemProp="unitText" content="YEAR" />
                    {(() => {
                      const currency = job.salary_currency || ''
                      const fmt = (n: number) => new Intl.NumberFormat('en-US').format(n)
                      const min = job.salary_min ?? undefined
                      const max = job.salary_max ?? undefined
                      if (min != null && max != null) return `${currency}${fmt(min)} - ${currency}${fmt(max)}`
                      if (min != null) return `From ${currency}${fmt(min)}`
                      if (max != null) return `Up to ${currency}${fmt(max)}`
                      return null
                    })()}
                  </span>
                </div>
              )}
              {job.city && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Location:</span>
                  <Link href={`/jobs/city/${job.city.toLowerCase()}`} className="font-medium text-primary hover:text-primary/80 hover:underline transition-colors">
                    {job.city}
                  </Link>
                </div>
              )}
              {job.category && job.category !== 'FULL_TIME' && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Category:</span>
                  <span className="font-medium">{job.category}</span>
                </div>
              )}
              {job.created_at && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Posted:</span>
                  <span className="font-medium" suppressHydrationWarning>{new Date(job.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' })}</span>
                </div>
              )}
            </CardContent>
          </Card>

        </div>
      </div>

      {/* Related Jobs Section */}
      {job.city && (
        <div className="mt-12">
          <RelatedJobs currentJobId={job.id} city={job.city} />
        </div>
      )}
      
      {/* JSON-LD Structured Data — only render when description is visible */}
      {showDescription && (() => {
        // Build JobPosting schema, optionally adding baseSalary if shown on page
        const hasSalary = job.hide_salary !== true && (job.salary_min !== null || job.salary_max !== null)
        const schema: Record<string, unknown> = {
          "@context": "https://schema.org/",
          "@type": "JobPosting",
          title: job.title,
          description: job.description?.replace(/<[^>]*>/g, '') || '',
          identifier: {
            "@type": "PropertyValue",
            name: "Job ID",
            value: job.id,
          },
          datePosted: job.created_at,
          validThrough: job.expires_at,
          employmentType: EMPLOYMENT_TYPES[job.category] ?? 'FULL_TIME',
          hiringOrganization: {
            "@type": "Organization",
            name: job.company_name,
            ...(job.company_logo?.startsWith('https://') && { logo: job.company_logo }),
          },
          ...(job.city === 'Remote' && { jobLocationType: 'TELECOMMUTE' }),
          jobLocation: job.city && job.city !== 'Remote' ? {
            "@type": "Place",
            address: {
              "@type": "PostalAddress",
              addressLocality: job.city,
            },
          } : undefined,
        }

        if (hasSalary) {
          const value: Record<string, unknown> = {
            "@type": "QuantitativeValue",
          }
          if (job.salary_min !== null) value.minValue = job.salary_min
          if (job.salary_max !== null) value.maxValue = job.salary_max
          // Default to YEAR when unspecified; mirrors page-level display semantics
          value.unitText = 'YEAR'

          const baseSalary: Record<string, unknown> = {
            "@type": "MonetaryAmount",
            value,
          }
          if (job.salary_currency) baseSalary.currency = CURRENCY_CODES[job.salary_currency] ?? job.salary_currency

          schema.baseSalary = baseSalary
        }

        return (
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{ __html: jsonLd(schema) }}
          />
        )
      })()}

      {/* FAQ JSON-LD Schema */}
      {job.faq && job.faq.trim() && (() => {
        // Parse FAQ markdown to extract Q&A pairs
        const faqContent = job.faq.trim()
        const faqItems: Array<{question: string, answer: string}> = []

        // Split by markdown headers (## or #)
        const sections = faqContent.split(/^#+\s+/gm).filter(section => section.trim())

        sections.forEach(section => {
          const lines = section.trim().split('\n')
          if (lines.length >= 2) {
            const question = lines[0].trim()
            const answer = lines.slice(1).join('\n').trim()
            if (question && answer) {
              faqItems.push({ question, answer })
            }
          }
        })

        if (faqItems.length > 0) {
          const faqSchema = {
            "@context": "https://schema.org/",
            "@type": "FAQPage",
            mainEntity: faqItems.map(item => ({
              "@type": "Question",
              name: item.question,
              acceptedAnswer: {
                "@type": "Answer",
                text: item.answer.replace(/<[^>]*>/g, '')
              }
            }))
          }

          return (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: jsonLd(faqSchema) }}
            />
          )
        }

        return null
      })()}
      
      {/* Breadcrumb JSON-LD Schema */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: jsonLd(breadcrumbSchema),
        }}
      />
      
    </div>
  )
}
