import 'server-only'
import { unstable_cache } from 'next/cache'
import { createPublicClient } from '@/lib/supabase/public'
import { listCities, listTags } from '@/lib/jobs-api'

export interface HomeData {
  openJobs: number
  newThisWeek: number
  cities: { city: string; slug: string; activeJobs: number }[]
  tags: { tag: string; slug: string; activeJobs: number }[]
}

async function loadHomeData(): Promise<HomeData> {
  const supabase = createPublicClient()
  const now = new Date()
  const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const active = `expires_at.is.null,expires_at.gte.${now.toISOString()}`

  const [{ cities }, { tags }, openRes, newRes] = await Promise.all([
    listCities(),
    listTags(),
    supabase.from('jobs').select('id', { count: 'exact', head: true }).not('slug', 'is', null).or(active),
    supabase
      .from('jobs')
      .select('id', { count: 'exact', head: true })
      .not('slug', 'is', null)
      .or(active)
      .gte('created_at', weekAgo),
  ])

  return {
    openJobs: openRes.count ?? 0,
    newThisWeek: newRes.count ?? 0,
    cities: cities.map((c) => ({
      city: c.city,
      slug: c.city.toLowerCase(),
      activeJobs: c.active_jobs,
    })),
    tags: tags.map((t) => ({ tag: t.tag, slug: t.slug, activeJobs: t.active_jobs })),
  }
}

/** Homepage stats, city and specialisation counts. Cached for 10 minutes. */
export const getHomeData = unstable_cache(loadHomeData, ['home-data-v1'], { revalidate: 600 })
