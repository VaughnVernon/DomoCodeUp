import type { AssembledContext, ContextRef, DomainDocuments, ReadinessReport } from '../specification/ContextSpecification'
import { FORMAT_VERSION } from '../specification/ContextSpecification'

export const API_VARIABLE = 'DOMOMODELER_API_URL'
export const KEY_VARIABLE = 'DOMOMODELER_TOKEN'
const DEFAULT_API = 'https://api-modeler.domo.tools'
const TIMEOUT = 60_000

interface NotRead {
  readonly problem: { readonly code: string; readonly message: string }
}
export type ContextAnswer = { readonly context: ContextRef } & (NotRead | { readonly specification: AssembledContext['specification'] | null; readonly readiness: ReadinessReport })

/** What Domo Modeler answers for a Domain (`handlers/codeup-cli.ts` there). It is held in memory, and never written (D10). */
export interface DomainAnswer {
  readonly formatVersion: string
  readonly domain: { readonly id: string; readonly name: string }
  readonly contexts: readonly ContextAnswer[]
  readonly documents: DomainDocuments | NotRead
}

export const isNotRead = (answer: object): answer is NotRead => 'problem' in answer

/** Why nothing was read, for the person to read. It never has the key in it, or anything of the models. */
export class NotReadable extends Error {
  override readonly name = 'NotReadable'
}

/** Why this can't be a CodeUp! key. It never repeats what was given, which may be a credential for something else. */
export function keyProblem(key: string): string | undefined {
  if (key.startsWith('dcd_')) return 'That is a CodeDig! key. CodeUp! needs one of its own, which begins with dcu_.'
  return /^dcu_[A-Za-z0-9_-]+$/.test(key) ? undefined : 'That is not a CodeUp! key, which begins with dcu_ and has no spaces. If you pasted it, it may not be what you copied.'
}

/** A Domain's id, or the address of its CodeUp! page. */
export function domainIdIn(given: string): string | undefined {
  const id = URL.canParse(given) ? new URL(given).searchParams.get('domainId') : given
  return id && /^[A-Za-z0-9_-]+$/.test(id) ? id : undefined
}

/** ⚠️ The key goes with the request, so only to an address that keeps it private, and never on to where that one redirects. */
export async function readDomain(domainId: string, key: string, env: NodeJS.ProcessEnv, get: typeof fetch): Promise<DomainAnswer> {
  const base = env[API_VARIABLE]?.trim() || DEFAULT_API
  const address = URL.canParse(base) ? new URL(base) : undefined
  if (!address || (address.protocol !== 'https:' && !(address.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(address.hostname))))
    throw new NotReadable(`${API_VARIABLE} must be an https address.`)

  let status: number
  let body: (Partial<DomainAnswer> & { error?: unknown; code?: unknown }) | null
  try {
    const response = await get(`${address.origin}/api/v1/codeup/domains/${domainId}?format=${FORMAT_VERSION.split('.')[0]}`, {
      headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(TIMEOUT),
    })
    status = response.status
    body = await response.json().then((json: unknown) => (json && typeof json === 'object' ? json : null), () => null)
  } catch {
    throw new NotReadable(`Domo Modeler could not be reached at ${address.origin}. Check your connection, then try again.`)
  }
  if (status !== 200) {
    const said = typeof body?.error === 'string' ? body.error : `Domo Modeler answered with an error (${status}). Try again in a moment.`
    // A key works only where it was made, so the most likely cause is said.
    throw new NotReadable(body?.code === 'TOKEN_UNKNOWN' ? `${said}\nIt was looked for at ${address.origin}. For a key from somewhere else, set ${API_VARIABLE}.` : said)
  }
  if (!body || !Array.isArray(body.contexts) || !body.domain || !body.documents) throw new NotReadable(`What answered at ${address.origin} is not what this version of domo-codeup reads.`)
  return body as DomainAnswer
}
