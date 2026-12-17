"use client"

import * as React from "react"

// The initial class on <html> is set before first paint by THEME_INIT_SCRIPT in
// app/layout.tsx. This provider only keeps it in sync after user or system changes.

type Theme = "dark" | "light" | "system"
type ResolvedTheme = "dark" | "light"

type ThemeProviderProps = {
  children: React.ReactNode
  defaultTheme?: Theme
  storageKey?: string
}

type ThemeProviderState = {
  theme: Theme
  resolvedTheme: ResolvedTheme
  setTheme: (theme: Theme) => void
}

const ThemeProviderContext = React.createContext<ThemeProviderState | undefined>(undefined)

function systemTheme(): ResolvedTheme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light"
}

function applyTheme(resolved: ResolvedTheme) {
  const root = document.documentElement
  root.classList.remove("light", "dark")
  root.classList.add(resolved)
  root.classList.toggle("cc--darkmode", resolved === "dark") // cookie banner's dark theme
  root.style.colorScheme = resolved
}

export function ThemeProvider({ children, defaultTheme = "system", storageKey = "ui-theme" }: ThemeProviderProps) {
  // Start from defaults so server and client render the same markup; read storage after mount.
  const [theme, setThemeState] = React.useState<Theme>(defaultTheme)
  const [resolvedTheme, setResolvedTheme] = React.useState<ResolvedTheme>("light")
  const [loaded, setLoaded] = React.useState(false)

  React.useEffect(() => {
    const stored = localStorage.getItem(storageKey) as Theme | null
    if (stored === "dark" || stored === "light" || stored === "system") setThemeState(stored)
    setResolvedTheme(document.documentElement.classList.contains("dark") ? "dark" : "light")
    setLoaded(true)
  }, [storageKey])

  React.useEffect(() => {
    if (!loaded) return // the init script already applied the right theme; don't override it before storage is read
    if (theme !== "system") {
      setResolvedTheme(theme)
      applyTheme(theme)
      return
    }
    const media = window.matchMedia("(prefers-color-scheme: dark)")
    const sync = () => {
      const resolved = systemTheme()
      setResolvedTheme(resolved)
      applyTheme(resolved)
    }
    sync()
    media.addEventListener("change", sync)
    return () => media.removeEventListener("change", sync)
  }, [theme, loaded])

  const setTheme = React.useCallback(
    (next: Theme) => {
      localStorage.setItem(storageKey, next)
      setThemeState(next)
    },
    [storageKey]
  )

  const value = React.useMemo(() => ({ theme, resolvedTheme, setTheme }), [theme, resolvedTheme, setTheme])

  return <ThemeProviderContext.Provider value={value}>{children}</ThemeProviderContext.Provider>
}

export const useTheme = () => {
  const context = React.useContext(ThemeProviderContext)
  if (context === undefined) throw new Error("useTheme must be used within a ThemeProvider")
  return context
}
