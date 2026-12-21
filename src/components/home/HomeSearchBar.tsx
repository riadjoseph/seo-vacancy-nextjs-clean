'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

interface Option {
  label: string
  slug: string
}

interface HomeSearchBarProps {
  cities: Option[]
  tags: Option[]
  initial?: { q?: string; city?: string; tag?: string }
}

const fieldClass =
  'h-11 w-full rounded-lg border border-input bg-background px-3 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-ring'

export function HomeSearchBar({ cities, tags, initial }: HomeSearchBarProps) {
  const router = useRouter()
  const [isPending, startTransition] = useTransition()
  const [q, setQ] = useState(initial?.q ?? '')
  const [city, setCity] = useState(initial?.city ?? '')
  const [tag, setTag] = useState(initial?.tag ?? '')

  function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    const keyword = q.trim()
    const typedCity = city.trim()
    const cityMatch = cities.find((c) => c.label.toLowerCase() === typedCity.toLowerCase())
    const cityValue = cityMatch?.label ?? typedCity
    const tagMatch = tags.find((t) => t.label === tag)

    let url = '/'
    if (keyword && !cityValue && !tagMatch) {
      url = `/search?${new URLSearchParams({ q: keyword })}`
    } else if (!keyword && cityValue && !tagMatch) {
      url = `/jobs/city/${encodeURIComponent(cityValue.toLowerCase())}`
    } else if (!keyword && !cityValue && tagMatch) {
      url = `/jobs/tag/${tagMatch.slug}`
    } else if (keyword || cityValue || tagMatch) {
      const params = new URLSearchParams()
      if (keyword) params.set('q', keyword)
      if (cityValue) params.set('city', cityValue)
      if (tagMatch) params.set('tags', tagMatch.label)
      url = `/?${params}#jobs`
    }
    startTransition(() => router.push(url))
  }

  return (
    <form
      onSubmit={onSubmit}
      role="search"
      aria-label="Search jobs"
      className="mb-8"
    >
      <div className="rounded-xl border bg-card p-3 shadow-sm">
      <div className="grid gap-3 md:grid-cols-[2fr_1.3fr_1.3fr_auto]">
        <div className="relative">
          <label htmlFor="home-q" className="sr-only">
            Keyword
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id="home-q"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Job title, company or keyword"
            className="h-11 pl-10 text-base sm:text-sm"
          />
        </div>

        <div>
          <label htmlFor="home-tag" className="sr-only">
            Specialisation
          </label>
          <select id="home-tag" value={tag} onChange={(e) => setTag(e.target.value)} className={fieldClass}>
            <option value="">All specialisations</option>
            {tags.map((t) => (
              <option key={t.slug} value={t.label}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="home-city" className="sr-only">
            City
          </label>
          <input
            id="home-city"
            list="home-city-options"
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Any city"
            autoComplete="off"
            className={fieldClass}
          />
          <datalist id="home-city-options">
            {cities.map((c) => (
              <option key={c.slug} value={c.label} />
            ))}
          </datalist>
        </div>

        <Button type="submit" size="lg" className="h-11" disabled={isPending}>
          {isPending ? 'Searching…' : 'Search'}
        </Button>
      </div>
      </div>
      <p className="mt-3 text-center text-sm text-muted-foreground">
        Hiring?{' '}
        <Link href="/post-job" className="font-medium text-primary underline-offset-2 hover:underline">
          Post a job for free
        </Link>
        <span aria-hidden="true"> · </span>
        Prefer to ask an AI?{' '}
        <Link href="/agents" className="font-medium text-primary underline-offset-2 hover:underline">
          Search from Claude or ChatGPT
        </Link>
      </p>
    </form>
  )
}
