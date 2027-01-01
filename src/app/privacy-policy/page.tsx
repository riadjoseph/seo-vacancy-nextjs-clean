import { Metadata } from 'next'
import Link from 'next/link'
import { ArrowLeft, Shield } from 'lucide-react'
import { Card, CardContent, CardHeader } from '@/components/ui/card'

export const metadata: Metadata = {
  title: 'Privacy Policy | SEO & GEO Jobs Europe',
  description: 'Privacy Policy explaining how we collect, use, and protect your information when you visit SEO & GEO Jobs Europe.',
  alternates: {
    canonical: '/privacy-policy',
  },
  openGraph: {
    title: 'Privacy Policy | SEO & GEO Jobs Europe',
    description: 'Learn how we handle your data and protect your privacy.',
    type: 'website',
  },
}

export default function PrivacyPolicyPage() {
  return (
    <div className="container mx-auto py-8 px-4 max-w-4xl">
      <div className="mb-6">
        <Link href="/" className="inline-flex items-center gap-2 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300">
          <ArrowLeft className="h-4 w-4" />
          Back to Jobs
        </Link>
      </div>

      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-4 flex items-center gap-3">
          <Shield className="h-8 w-8 text-blue-600 dark:text-blue-400" />
          Privacy Policy
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          This Privacy Policy explains how we collect, use, and protect your information when you visit our website.
        </p>
      </div>

      <div className="space-y-6">
        {/* Information We Collect */}
        <Card>
          <CardHeader>
            <h2 className="text-2xl font-bold">Information We Collect</h2>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              We collect personal information such as your email address, and any other information you provide to us, 
              when you post a job opening.
            </p>
          </CardContent>
        </Card>

        {/* How We Use Your Information */}
        <Card>
          <CardHeader>
            <h2 className="text-2xl font-bold">How We Use Your Information</h2>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              We use your information to provide the service, communicate with you, and comply with legal obligations.
            </p>
          </CardContent>
        </Card>

        {/* Data Security */}
        <Card>
          <CardHeader>
            <h2 className="text-2xl font-bold">Data Security & Infrastructure</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              We take reasonable measures to protect your information from unauthorized access, use, or disclosure.
            </p>

            {/* Third-Party Authentication */}
            <div className="bg-green-50 dark:bg-green-950/40 p-4 rounded-lg border-l-4 border-green-400">
              <h3 className="font-semibold text-gray-800 dark:text-gray-100 mb-2">Why We Don&apos;t Collect Your Emails or Passwords</h3>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                We use <strong>third-party authentication</strong> through Google, LinkedIn, and GitHub logins. This means:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mb-3">
                <li><strong>We never see your passwords</strong> - They remain securely with Google, LinkedIn, or GitHub</li>
                <li><strong>We don&apos;t store your email directly</strong> - We only receive a secure token that identifies you</li>
                <li><strong>You control your data</strong> - You can revoke access anytime from your Google/LinkedIn/GitHub settings</li>
                <li><strong>Industry-standard security</strong> - These platforms have billion-dollar security infrastructures</li>
              </ul>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                This approach is significantly safer than traditional username/password systems because we eliminate the risk 
                of password breaches and reduce the personal data we handle.
              </p>
            </div>

            {/* Infrastructure */}
            <div className="bg-blue-50 dark:bg-blue-950/40 p-4 rounded-lg border-l-4 border-blue-400">
              <h3 className="font-semibold text-gray-800 dark:text-gray-100 mb-2">Our Infrastructure</h3>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                We currently use free accounts on trusted platforms:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mb-3">
                <li><strong>Vercel</strong> - Hosts our website with enterprise-grade security and SSL encryption</li>
                <li><strong>Supabase</strong> - Stores job postings and user authentication tokens in a secure PostgreSQL database</li>
              </ul>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                Both platforms are SOC 2 compliant and follow industry-standard security practices. Using free tiers 
                allows us to keep our service completely free while maintaining professional-grade security.
              </p>
            </div>
            
            <div className="bg-yellow-50 dark:bg-yellow-950/40 p-4 rounded-lg border-l-4 border-yellow-400">
              <h3 className="font-semibold text-gray-800 dark:text-gray-100 mb-2">Analytics & Tracking</h3>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                We use Google Analytics and PostHog to analyze website traffic and improve our services. 
                These tools collect anonymized information such as your IP address (anonymized), browser type, 
                and pages visited without storing cookies or personally identifiable information on your device.
              </p>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                The tracking is privacy-focused and does not require consent. You can opt out of Google Analytics 
                by installing the <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noopener noreferrer" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">Google Analytics Opt-out Browser Add-on</a>.
              </p>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                The tracking does not collect any personally identifiable information unless you provide it to us directly, 
                such as when you post a job opening or contact us.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* AI Agents & API */}
        <Card id="ai-agents">
          <CardHeader>
            <h2 className="text-2xl font-bold">AI Agents, MCP Server &amp; API</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              We offer a read-only <a href="/agents" className="text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 underline">MCP server and
              JSON API</a> that let AI assistants such as Claude or ChatGPT search our public job listings. They need no
              account or login, and they only return public job data.
            </p>
            <div className="bg-purple-50 dark:bg-purple-950/40 p-4 rounded-lg border-l-4 border-purple-400">
              <h3 className="font-semibold text-gray-800 dark:text-gray-100 mb-2">What we log</h3>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed mb-3">
                When an AI assistant uses our MCP server, A2A agent, JSON API or agent search, when a crawler or bot visits the site, when a
                request includes an agent name (<code>?agent=</code> or <code>X-Agent-Name</code>), or when anyone downloads our
                agent check-in file (<code>/agent/check-in.txt</code>), we record technical request details for traffic
                analytics and abuse prevention:
              </p>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mb-3">
                <li>The page or endpoint requested, and the time of the request</li>
                <li>The client&apos;s user agent and related browser headers</li>
                <li>The name and version your AI assistant or app gives when it connects to the MCP server, and any agent name given in <code>?agent=</code> or the <code>X-Agent-Name</code> header</li>
                <li>The <code>Signature-Agent</code> and <code>Signature-Input</code> headers, if the client signs its requests</li>
                <li>The IP address and the country derived from it</li>
              </ul>
              <h3 className="font-semibold text-gray-800 dark:text-gray-100 mb-2">What we don&apos;t collect</h3>
              <ul className="list-disc list-inside text-gray-700 dark:text-gray-300 space-y-2 mb-3">
                <li>The contents of your conversation with your AI assistant</li>
                <li>The search terms or other tool arguments your assistant sends</li>
                <li>Any account, name or email address (the connector has no login)</li>
              </ul>
              <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
                We use these logs only to understand how AI assistants and bots use the site and to detect abuse. To tell
                genuine bots from impersonators, we check their signatures and compare their IP addresses with the lists and
                domain names their owners publish. We do not sell or share these logs. Your AI assistant&apos;s provider handles your conversations under its own privacy
                policy.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Changes to Policy */}
        <Card>
          <CardHeader>
            <h2 className="text-2xl font-bold">Changes to This Privacy Policy</h2>
          </CardHeader>
          <CardContent>
            <p className="text-gray-700 dark:text-gray-300 leading-relaxed">
              We may update this Privacy Policy from time to time. We will publish the changes by posting 
              the new Privacy Policy on this page.
            </p>
          </CardContent>
        </Card>

        {/* Last Updated */}
        <div className="text-center text-sm text-gray-500 dark:text-gray-400 pt-6 border-t">
          <p>Last updated: January 1, 2027</p>
        </div>
      </div>
    </div>
  )
}