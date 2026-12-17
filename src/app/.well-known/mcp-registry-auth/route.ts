// Proof of domain ownership for the official MCP Registry (registry.modelcontextprotocol.io).
// Public key only; the private key is kept off-repo by the site owner.
export const dynamic = 'force-static'

const PROOF = 'v=MCPv1; k=ed25519; p=QnHjtKL0uyjZbAmtK59EjKjrwE8bv6BnsuifoSVtPEg='

export function GET() {
  return new Response(PROOF + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  })
}
