/** Only allow same-site relative paths (blocks //evil.com and /\evil.com open redirects). */
export function safeRedirectPath(value: string | null | undefined, fallback = '/my-jobs'): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return fallback
  return value
}
