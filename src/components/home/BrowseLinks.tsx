import Link from 'next/link'

interface BrowseLinksProps {
  cities: { city: string; slug: string; activeJobs: number }[]
  tags: { tag: string; slug: string; activeJobs: number }[]
}

const chipClass =
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm hover:border-primary/50 hover:bg-primary/10 hover:text-primary transition-colors'

export function BrowseLinks({ cities, tags }: BrowseLinksProps) {
  const topCities = cities.slice(0, 12)
  const activeTags = tags.filter((t) => t.activeJobs > 0).sort((a, b) => b.activeJobs - a.activeJobs)
  if (topCities.length === 0 && activeTags.length === 0) return null

  return (
    <section aria-labelledby="browse-heading" className="mb-12">
      <h2 id="browse-heading" className="text-2xl font-bold mb-6">
        Browse SEO jobs
      </h2>
      <div className="grid gap-8 md:grid-cols-2">
        {topCities.length > 0 && (
          <div>
            <h3 className="font-semibold mb-3">By city</h3>
            <ul className="flex flex-wrap gap-2">
              {topCities.map((c) => (
                <li key={c.slug}>
                  <Link href={`/jobs/city/${encodeURIComponent(c.slug)}`} className={chipClass}>
                    {c.slug === 'remote' ? 'Remote SEO jobs' : `SEO jobs in ${c.city}`}
                    <span className="text-xs text-muted-foreground">{c.activeJobs}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        {activeTags.length > 0 && (
          <div>
            <h3 className="font-semibold mb-3">By specialisation</h3>
            <ul className="flex flex-wrap gap-2">
              {activeTags.map((t) => (
                <li key={t.slug}>
                  <Link href={`/jobs/tag/${t.slug}`} className={chipClass}>
                    {t.tag}
                    <span className="text-xs text-muted-foreground">{t.activeJobs}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  )
}
