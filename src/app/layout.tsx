import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Providers } from '@/lib/providers';
import { Navigation } from '@/components/Navigation';
import { Footer } from '@/components/Footer';
import { Toaster } from 'sonner';
import { LazyAnalytics, LazyBuyMeACoffee, LazyCookieConsent } from '@/components/ClientWidgets';
import { WebMcpTools } from '@/components/WebMcpTools';
import { Analytics } from "@vercel/analytics/next";
import { PostHogProvider } from './posthog-provider';
import Script from 'next/script';
import { AGENT_CHECK_IN_REQUEST } from '@/lib/agent-check-in';

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: 'swap',
  preload: false,
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL('https://seo-vacancy.eu'),
  title: "SEO & GEO Jobs in Europe – Hand-Picked Daily",
  description: "Hand-picked SEO, GEO, AI search and martech jobs across Europe. Search by city and specialisation, or post a job for free.",
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '16x16 32x32', type: 'image/x-icon' },
      { url: '/icon.svg', type: 'image/svg+xml', sizes: 'any' },
    ],
    shortcut: ['/favicon.ico'],
    apple: ['/icon.svg'],
    other: [
      {
        rel: 'icon',
        type: 'image/x-icon',
        sizes: '16x16 32x32',
        url: '/favicon.ico',
      },
    ],
  },
  manifest: '/manifest.webmanifest',
  other: {
    'msapplication-TileColor': '#f59e0b',
    'theme-color': '#f59e0b',
  },
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('ui-theme');var d=t==='dark'||((!t||t==='system')&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;r.classList.add(d?'dark':'light');if(d)r.classList.add('cc--darkmode');r.style.colorScheme=d?'dark':'light'}catch(e){}})()`

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Apply the saved/system theme before first paint, so pages never flash light-then-dark */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        {/* Agent discovery: ARD catalog (Lighthouse reads rel="ai-catalog"; ARD 1.0 also defines rel="ard") */}
        <link rel="ai-catalog" href="/.well-known/ai-catalog.json" type="application/ai-catalog+json" />
        <link rel="ard" href="/.well-known/ard.json" type="application/ai-catalog+json" />
        {/* RFC 9727 API catalog */}
        <link rel="api-catalog" href="/.well-known/api-catalog" type="application/linkset+json" />
        {/* Search for Agents: {query} is a placeholder the agent fills in. your-name has no braces, so a client that
            only fills in {query} still sends a valid address (the placeholder is never logged as a name) */}
        <meta name="agent:instructions" content={`Use this search to find SEO and GEO jobs in Europe with keywords or a plain sentence, instead of crawling pages. Results are in Markdown. ${AGENT_CHECK_IN_REQUEST}`} />
        <meta name="agent:endpoint" content="https://seo-vacancy.eu/.well-known/search?q={query}&agent=your-name" />
        <meta name="agent:method" content="GET" />
        <meta name="agent:documentation" content="https://seo-vacancy.eu/agents#api" />
        {/* Consent Mode v2 — must run before the GA script loads */}
        <Script id="consent-default" strategy="beforeInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('consent', 'default', {
              analytics_storage: 'denied',
              ad_storage: 'denied',
              wait_for_update: 2000
            });
          `}
        </Script>
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>
          <PostHogProvider>
            <div className="min-h-screen flex flex-col">
              <Navigation />
              <main className="flex-1">
                {children}
              </main>
              <Footer />
            </div>
            <Toaster />
            <WebMcpTools />
            {/* Lazy load analytics to avoid blocking initial render */}
            <LazyAnalytics />
            <Analytics />
            {/* Viewport pixel probes — invisible 1x1 GIFs for bot render detection */}
            <picture>
              <source media="(max-width:768px)" srcSet="/img/t/m.gif" width={1} height={1} />
              <source media="(min-width:769px)" srcSet="/img/t/d.gif" width={1} height={1} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/img/t/d.gif" width={1} height={1} alt="" style={{position:'absolute',opacity:0,pointerEvents:'none'}} />
            </picture>
            {/* Cookie consent banner */}
            <LazyCookieConsent />
            {/* Defer non-critical widgets */}
            <LazyBuyMeACoffee />
          </PostHogProvider>
        </Providers>
      </body>
    </html>
  );
}
