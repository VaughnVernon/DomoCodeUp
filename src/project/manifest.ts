import { createHash } from 'node:crypto'
import type { ContractRef, LogicalId, ModelSource, Settings } from '../specification/ContextSpecification'

export const MANIFEST = 'codeup.json'
const FORMAT = 'domo-codeup/manifest'

/** What CodeUp! wrote and from what, committed with the code. It names the models' elements, and holds nothing else of them. */
export interface Manifest {
  readonly format: typeof FORMAT
  readonly formatVersion: string
  /** Where it was generated from, so that the next run needn't be told. */
  readonly domain?: { readonly id: string; readonly name: string }
  /** By the context's `logicalId`. */
  readonly contexts: { readonly [logicalId: LogicalId]: ContextRecord }
  readonly files: { readonly [path: string]: FileRecord }
}

export interface ContextRecord {
  readonly name: string
  readonly specification: string
  readonly settings: Settings
  readonly models: readonly ModelSource[]
  readonly contracts: readonly ContractRecord[]
  /** Threads that code was generated for, so that one that is no longer ready is noticed (D50). */
  readonly threads: { readonly [id: string]: string }
  readonly elements: { readonly [logicalId: LogicalId]: string }
}

export interface ContractRecord extends ContractRef {
  readonly status: string
  readonly hash: string
}

export interface FileRecord {
  readonly owner: 'codeup' | 'user'
  /** The context it is from. Missing for what the whole project shares. */
  readonly context?: LogicalId
  readonly elements?: readonly LogicalId[]
  /** Of a file that is CodeUp!'s, to tell whether anyone changed it. */
  readonly hash?: string
}

export const emptyManifest: Manifest = { format: FORMAT, formatVersion: '1.0', contexts: {}, files: {} }

/** The same for a file that Git checked out with Windows line endings. */
export const hashOf = (content: string): string => createHash('sha256').update(content.replace(/\r\n/g, '\n')).digest('hex')

export class ManifestError extends Error {
  override readonly name = 'ManifestError'
}

export function parseManifest(text: string): Manifest {
  let parsed: Partial<Manifest> | null
  try {
    parsed = JSON.parse(text) as Partial<Manifest> | null
  } catch {
    throw new ManifestError(`${MANIFEST} can't be read. If a merge left conflict markers in it, restore either side's and generate again.`)
  }
  if (parsed?.format !== FORMAT || typeof parsed.files !== 'object' || typeof parsed.contexts !== 'object') throw new ManifestError(`${MANIFEST} is not CodeUp!'s.`)
  if (parsed.formatVersion?.split('.')[0] !== '1') throw new ManifestError(`${MANIFEST} was written by a newer domo-codeup. Update this one.`)
  for (const path of Object.keys(parsed.files)) if (!isInside(path)) throw new ManifestError(`${MANIFEST} names ${path}, which is outside the project.`)
  return parsed as Manifest
}

/** A path that can't lead out of the project. The manifest is only a file, and a run removes files that it names. */
export const isInside = (path: string): boolean => !/^([/\\]|[A-Za-z]:)/.test(path) && !path.split(/[/\\]/).includes('..')

/** In a fixed order, so that a change shows only what changed. */
export const written = (manifest: Manifest): string => `${JSON.stringify(manifest, (_key, value: unknown) => (isRecord(value) ? sorted(value) : value), 2)}\n`

const isRecord = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
const FIRST = ['format', 'formatVersion', 'name', 'owner']
const sorted = (value: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(value).sort(([a], [b]) => rank(a) - rank(b) || (a < b ? -1 : a > b ? 1 : 0)))
const rank = (key: string) => (FIRST.includes(key) ? FIRST.indexOf(key) : FIRST.length)
