interface HomeHeroProps {
  openJobs: number
  cities: number
  newThisWeek: number
}

const nf = new Intl.NumberFormat('en-GB')

/** Compact hero: title + one line of context and live stats. */
export function HomeHero({ openJobs, cities, newThisWeek }: HomeHeroProps) {
  return (
    <section className="mb-5 text-center">
      <h1 className="text-3xl md:text-4xl font-bold mb-2 bg-gradient-to-r from-orange-500 to-red-500 bg-clip-text text-transparent">
        SEO &amp; GEO jobs in Europe
      </h1>
      <p className="text-muted-foreground">
        Hand-picked SEO, GEO/AEO, data and martech roles
        {openJobs > 0 && (
          <>
            <span aria-hidden="true"> · </span>
            <strong className="text-foreground">{nf.format(openJobs)}</strong> open in{' '}
            <strong className="text-foreground">{nf.format(cities)}</strong> cities
            {newThisWeek > 0 && (
              <>
                <span aria-hidden="true"> · </span>
                <strong className="text-foreground">{nf.format(newThisWeek)}</strong> new this week
              </>
            )}
          </>
        )}
      </p>
    </section>
  )
}
