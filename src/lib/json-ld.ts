// JSON for a <script type="application/ld+json"> tag. Escaping "<" stops text typed by
// an employer (title, FAQ, description) from closing the script tag and adding its own.
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}
