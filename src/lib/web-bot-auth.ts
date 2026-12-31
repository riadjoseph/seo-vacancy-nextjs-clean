// Checks the signature some bots add to their requests (Web Bot Auth), to tell genuine ones from impersonators.
// For statistics only: the package isn't audited and the standard is still a draft, so never use the result for access.
import {
  HTTP_MESSAGE_SIGNATURES_DIRECTORY,
  listSignatures,
  parseSignatureAgentHeader,
  verify,
  type RequestDescriptor,
  type WebBotJsonWebKey,
  type WebBotVerifier,
} from 'web-bot-auth'
import { verifierFromJWK } from 'web-bot-auth/crypto'

/**
 * Bot owners whose public keys we fetch, and for how long we keep them (minutes).
 * Keys are only ever fetched from these hosts, never from an address a visitor sends.
 */
const KNOWN_SIGNERS: Record<string, number> = {
  'agent.bot.goog': 60,
  'chatgpt.com': 5,
  'ahrefs.com': 60,
  'glama.ai': 5,
}

const CLOCK_SKEW_SECONDS = 30
const REFETCH_AFTER_MS = 5 * 60_000 // an unknown key ID may be a new key, but look at most this often
const RETRY_AFTER_MS = 60_000 // after a failed download
const FETCH_TIMEOUT_MS = 3000
const MAX_KEY_FILE_CHARS = 100_000
const MAX_HEADER_CHARS = 4000
const MAX_SIGNATURES = 3

export type SignatureCheck = {
  /** failed: claims a known signer but doesn't prove it. untrusted: signer not in KNOWN_SIGNERS. error: couldn't check */
  status: 'verified' | 'failed' | 'untrusted' | 'error' | 'none'
  /** Host of the signer. Only proven when status is "verified" */
  agent?: string
  keyid?: string
  reason?: string
}

/** null: the key exists but this runtime can't use it */
type Keys = Map<string, WebBotVerifier | null>
type KeyFile = { keys?: Keys; fetchedAt: number; triedAt: number; pending?: Promise<void>; problem?: string }

async function downloadKeys(host: string): Promise<unknown> {
  const res = await fetch(`https://${host}${HTTP_MESSAGE_SIGNATURES_DIRECTORY}`, {
    headers: { Accept: 'application/http-message-signatures-directory+json, application/json' },
    redirect: 'manual',
    cache: 'no-store',
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (res.status !== 200) throw new Error(`HTTP ${res.status}`)
  const text = await res.text()
  if (text.length > MAX_KEY_FILE_CHARS) throw new Error('key file too large')
  return JSON.parse(text)
}

async function readKeys(file: unknown): Promise<Keys> {
  const list = (file as { keys?: unknown } | null)?.keys
  if (!Array.isArray(list)) throw new Error('key file has no keys')
  const keys: Keys = new Map()
  for (const jwk of list as (WebBotJsonWebKey & { kid?: unknown })[]) {
    const kid = typeof jwk?.kid === 'string' ? jwk.kid : undefined
    try {
      const verifier = await verifierFromJWK(jwk)
      keys.set(verifier.keyid, verifier)
      // The package expects the key's fingerprint as its ID, but Google signs with short IDs such as "DYiMjA"
      if (kid && kid !== verifier.keyid) {
        keys.set(kid, { algorithm: verifier.algorithm, keyid: kid, verify: (data, signature) => verifier.verify(data, signature) })
      }
    } catch {
      if (kid) keys.set(kid, null)
    }
  }
  if (keys.size === 0) throw new Error('key file has no usable keys')
  return keys
}

/** The arguments exist for tests: the website uses the instance below, with the real signers. */
export function createSignatureChecker(signers: Record<string, number> = KNOWN_SIGNERS, download = downloadKeys) {
  const files = new Map<string, KeyFile>()

  /** The key, null if this runtime can't use it, undefined if the signer doesn't publish it. Throws if we can't know. */
  async function findKey(host: string, keyid: string): Promise<WebBotVerifier | null | undefined> {
    const file: KeyFile = files.get(host) ?? { fetchedAt: -Infinity, triedAt: -Infinity }
    files.set(host, file)

    const age = Date.now() - file.fetchedAt
    const outdated = age > signers[host] * 60_000 || (!file.keys?.has(keyid) && age > REFETCH_AFTER_MS)
    if (outdated && !file.pending && Date.now() - file.triedAt > RETRY_AFTER_MS) {
      file.triedAt = Date.now()
      file.pending = download(host)
        .then(readKeys)
        .then((keys) => {
          file.keys = keys
          file.fetchedAt = Date.now()
          file.problem = undefined
        })
        .catch((error: Error) => {
          file.problem = error.name === 'TimeoutError' ? 'timeout' : error.message
        })
        .finally(() => {
          file.pending = undefined
        })
    }
    await file.pending

    const key = file.keys?.get(keyid)
    if (key !== undefined) return key // possibly from an older copy, still the signer's own key
    // Without a recent copy we can't say that the key doesn't exist
    if (!file.keys || file.problem || Date.now() - file.fetchedAt > REFETCH_AFTER_MS) {
      throw new Error(`key file unavailable (${file.problem ?? 'outdated'})`)
    }
    return undefined
  }

  return async function checkSignature(url: string, method: string, headers: Headers, receivedAt: Date): Promise<SignatureCheck> {
    const agentHeader = headers.get('signature-agent')
    const inputHeader = headers.get('signature-input')
    const signature = headers.get('signature')
    if (agentHeader === null && inputHeader === null) return { status: 'none' }
    if ([agentHeader, inputHeader, signature].some((h) => h && h.length > MAX_HEADER_CHARS)) {
      return { status: 'untrusted', reason: 'headers too long' }
    }
    if (agentHeader === null) return { status: 'untrusted', reason: 'no signer address' }

    let hosts: string[]
    try {
      hosts = parseSignatureAgentHeader(agentHeader).entries.map((entry) => signerHost(entry.uri))
    } catch {
      return { status: 'untrusted', reason: 'unreadable signer address' }
    }
    const agent = hosts.find((host) => Object.hasOwn(signers, host))
    if (!agent) return { status: 'untrusted', agent: hosts[0]?.slice(0, 100), reason: 'signer not in our list' }
    if (!signature || !inputHeader) return { status: 'failed', agent, reason: 'not signed' }

    const fields: { name: string; value: string }[] = []
    headers.forEach((value, name) => fields.push({ name, value }))
    const request: RequestDescriptor = { kind: 'request', method, targetUri: url, fields }

    let signatures
    try {
      signatures = listSignatures(request).slice(0, MAX_SIGNATURES)
    } catch {
      return { status: 'failed', agent, reason: 'unreadable signature' }
    }

    let result: SignatureCheck = { status: 'failed', agent, reason: 'no web-bot-auth signature' }
    for (const { label, keyid } of signatures) {
      let problem: SignatureCheck | undefined
      try {
        const verified = await verify(request, {
          label,
          now: receivedAt,
          clockSkew: CLOCK_SKEW_SECONDS,
          resolver: async (candidate) => {
            // The signature must name the signer whose keys we use, otherwise anyone with a key could claim any name
            const host = candidate.signatureAgent ? signerHost(candidate.signatureAgent.uri) : ''
            if (!Object.hasOwn(signers, host)) {
              problem = { status: 'untrusted', agent: host.slice(0, 100) || undefined, reason: 'signer not in our list' }
              return undefined
            }
            try {
              const key = await findKey(host, candidate.keyid)
              if (key) return key
              problem =
                key === null
                  ? { status: 'error', agent: host, reason: 'unsupported key type' }
                  : { status: 'failed', agent: host, reason: 'unknown key' }
            } catch (error) {
              problem = { status: 'error', agent: host, reason: (error as Error).message.slice(0, 100) }
            }
            return undefined
          },
        })
        return { status: 'verified', agent: signerHost(verified.signatureAgent!.uri), keyid: verified.keyid }
      } catch (error) {
        problem ??= { status: 'failed', agent, reason: shortReason(error) }
      }
      // Several signatures, none valid: keep "error" over "failed", as it leaves the question open
      if (result.status !== 'error') result = { ...problem, keyid: keyid?.slice(0, 100) }
    }
    return result
  }
}

export const checkSignature = createSignatureChecker()

/** Host of an https address without port or path, '' for anything else (it then matches no signer) */
function signerHost(uri: string): string {
  const url = new URL(uri)
  return url.protocol === 'https:' && !url.port && !url.username && url.pathname === '/' && !url.search ? url.hostname : ''
}

function shortReason(error: unknown): string {
  // Errors raised while looking up the key are wrapped: the cause says what happened
  const { code, message, cause } = error as { code?: string; message?: string; cause?: unknown }
  if (code === 'ResolverFailed' && cause) return shortReason(cause)
  if (code === 'VerificationFailed') return 'bad signature'
  if (message === 'Signature has expired' || message === 'Signature is too old') return 'expired'
  if (message === 'Signature was created in the future') return 'dated in the future'
  return (message ?? 'unreadable signature').slice(0, 100)
}
