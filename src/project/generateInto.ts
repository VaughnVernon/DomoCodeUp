import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { GenerationError, type GeneratedFile } from '../generator/GeneratedFile'
import { generateContext, generateDocuments } from '../generator/generate'
import { DEPENDENCIES, LOCK } from '../generator/typescript/project'
import { skillFile } from '../generator/typescript/skill'
import { pascal } from '../generator/typescript/names'
import type { ContextSpecification, ContractSpec, DomainDocuments, LogicalId } from '../specification/ContextSpecification'
import { MANIFEST, emptyManifest, hashOf, isInside, parseManifest, written, type ContextRecord, type FileRecord, type Manifest } from './manifest'

export interface Input {
  readonly domain?: NonNullable<Manifest['domain']>
  readonly specifications: readonly ContextSpecification[]
  readonly documents?: DomainDocuments
}

export interface Outcome {
  readonly created: readonly string[]
  readonly updated: readonly string[]
  readonly removed: readonly string[]
  /** What the person should know, each a sentence or two. */
  readonly notes: readonly string[]
}

/** Generated files that were changed, or files of someone else's where one would go. Nothing was written. */
export class NotOverwritten extends Error {
  override readonly name = 'NotOverwritten'
  constructor(
    readonly changed: readonly string[],
    readonly unknown: readonly string[],
  ) {
    super(
      [
        changed.length ? `Someone changed ${files(changed)} that CodeUp! generates. Move the change to \`handlers\` or to the models, then restore the generated file:\n${listed(changed)}` : '',
        unknown.length ? `CodeUp! would write where there is already a file that it did not generate. Move or rename yours:\n${listed(unknown)}` : '',
        'Nothing was written.',
      ]
        .filter(Boolean)
        .join('\n\n'),
    )
  }
}

/**
 * Generates into a project. All of it is worked out first, so that a problem leaves the project as it was. What is the
 * user's is created when missing, and otherwise never opened.
 */
export function generateInto(project: string, { domain, specifications, documents }: Input): Outcome {
  const before = readManifest(project) ?? emptyManifest
  const notes: string[] = []
  const contexts: Record<LogicalId, ContextRecord> = { ...before.contexts }
  const wanted = new Map<string, { file: GeneratedFile; record: FileRecord }>()
  /** Contexts whose files stay as they are: not in this run, or with a Thread that is no longer ready. */
  const kept = new Set(Object.keys(before.contexts))

  for (const spec of specifications) {
    const id = spec.context.logicalId
    const record = before.contexts[id]
    const unready = spec.leftOut.filter((thread) => record?.threads[thread.id] !== undefined)
    if (unready.length) {
      notes.push(
        `${spec.context.name} is as it was. ${sentence(unready.map(({ name }) => name))} ${unready.length === 1 ? 'was' : 'were'} generated before, and ${unready.length === 1 ? 'is' : 'are'} not ready now. The readiness report says what to do.`,
      )
      continue
    }
    kept.delete(id)
    if (spec.leftOut.length) notes.push(`Not ready yet, so not generated: ${sentence(spec.leftOut.map(({ name }) => name))}. The readiness report says what to do.`)
    contexts[id] = recordOf(spec)
    for (const file of generateContext(spec)) {
      const shared = !file.path.includes(`/`) || file.path.startsWith('src/stored-state/') || file.path === skillFile.path
      const known = wanted.get(file.path)
      if (known && !shared) throw new GenerationError(`Two contexts would both have ${file.path}. Rename one of them.`)
      if (!known) wanted.set(file.path, { file, record: fileRecord(file, shared ? undefined : id) })
    }
    notes.push(...renamed(record, contexts[id]!), ...contractNotes(spec, record))
  }
  if (documents) for (const file of generateDocuments(documents)) wanted.set(file.path, { file, record: fileRecord(file, undefined) })

  // A lock file fits only the `package.json` that it is made with. One that was deleted, such as for another package manager, stays so.
  if (read(project, 'package.json') !== undefined && read(project, LOCK) === undefined) wanted.delete(LOCK)

  const files: Record<string, FileRecord> = {}
  const [created, updated, removed, changed, unknown]: string[][] = [[], [], [], [], []]
  const writes: GeneratedFile[] = []

  for (const [path, { file, record }] of wanted) {
    const there = read(project, path)
    if (file.owner === 'user') {
      if (there === undefined) {
        writes.push(file)
        created!.push(path)
      }
      files[path] = record
      continue
    }
    files[path] = record
    if (there === undefined) {
      writes.push(file)
      created!.push(path)
    } else if (hashOf(there) !== record.hash) {
      const known = before.files[path]
      if (known?.owner !== 'codeup') unknown!.push(path)
      else if (hashOf(there) !== known.hash) changed!.push(path)
      else {
        writes.push(file)
        updated!.push(path)
      }
    }
  }

  const orphans: string[] = []
  for (const [path, record] of Object.entries(before.files)) {
    if (wanted.has(path)) continue
    const isKept = record.context !== undefined ? kept.has(record.context) : !(documents && path.startsWith('docs/'))
    const there = read(project, path)
    if (isKept) files[path] = record
    else if (there === undefined) continue
    else if (record.owner === 'user') {
      files[path] = record
      orphans.push(path)
    } else if (hashOf(there) !== record.hash) changed!.push(path)
    else removed!.push(path)
  }
  if (changed!.length || unknown!.length) throw new NotOverwritten(changed!.sort(), unknown!.sort())

  for (const path of orphans) {
    const elements = files[path]!.elements ?? []
    const next = [...wanted.values()].find(({ file, record }) => file.owner === 'user' && created!.includes(file.path) && dirname(file.path) === dirname(path) && record.elements?.some((id) => elements.includes(id)))
    notes.push(
      next && elements.some((id) => wasRenamed(before, contexts, id))
        ? `${path} is for an element that has a new name. Move what you wrote there to ${next.file.path}, then delete it.`
        : `${path} is no longer used. It is yours, so it was kept: delete it when you don't need it.`,
    )
  }

  for (const { path, content } of writes) {
    const target = join(project, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, content)
  }
  for (const path of removed!) rmSync(join(project, path))
  notes.push(...dependencyNotes(project))
  const manifest = written({ ...emptyManifest, ...((domain ?? before.domain) && { domain: domain ?? before.domain! }), contexts, files })
  if (read(project, MANIFEST) !== manifest) writeFileSync(join(project, MANIFEST), manifest)
  return { created: created!.sort(), updated: updated!.sort(), removed: removed!.sort(), notes: [...notes, ...drafts(specifications.filter(({ context }) => !kept.has(context.logicalId)))] }
}

/** The Domain that a project was generated from. */
export const domainOf = (project: string): Manifest['domain'] => readManifest(project)?.domain

/** Generated files that are missing or were changed. It needs no key and no network. */
export function verify(project: string): { readonly checked: number; readonly changed: readonly string[]; readonly missing: readonly string[] } | undefined {
  const manifest = readManifest(project)
  if (!manifest) return undefined
  const generated = Object.entries(manifest.files).filter(([, { owner }]) => owner === 'codeup')
  const found = generated.map(([path, { hash }]) => ({ path, hash, there: read(project, path) }))
  return {
    checked: generated.length,
    changed: found.filter(({ there, hash }) => there !== undefined && hashOf(there) !== hash).map(({ path }) => path),
    missing: found.filter(({ there }) => there === undefined).map(({ path }) => path),
  }
}

function readManifest(project: string): Manifest | undefined {
  const text = read(project, MANIFEST)
  return text === undefined ? undefined : parseManifest(text)
}

function read(project: string, path: string): string | undefined {
  if (!isInside(path)) throw new Error(`${path} is outside the project.`)
  const at = join(project, path)
  return existsSync(at) ? readFileSync(at, 'utf8') : undefined
}

const fileRecord = (file: GeneratedFile, context: LogicalId | undefined): FileRecord => ({
  owner: file.owner,
  ...(context !== undefined && { context }),
  ...(file.elements.length && { elements: file.elements }),
  ...(file.owner === 'codeup' && { hash: hashOf(file.content) }),
})

const elementsOf = (spec: ContextSpecification) =>
  [spec.types, spec.aggregates, spec.commands, spec.events, spec.consumedEvents, spec.views, spec.automations, spec.policies].flat()

const recordOf = (spec: ContextSpecification): ContextRecord => ({
  name: spec.context.name,
  specification: hashOf(JSON.stringify(spec)),
  settings: spec.settings,
  models: spec.sources,
  contracts: spec.contracts.map((contract) => ({ name: contract.name, version: contract.version, status: contract.status, hash: contentOf(contract) })),
  threads: Object.fromEntries(spec.threads.map(({ id, name }) => [id, name])),
  elements: Object.fromEntries(elementsOf(spec).map(({ logicalId, name }) => [logicalId, name])),
})

/** What a contract says, whatever its status. */
const contentOf = ({ category, namespace, fields }: ContractSpec): string => hashOf(JSON.stringify({ category, namespace, fields }))

function renamed(before: ContextRecord | undefined, after: ContextRecord): string[] {
  return Object.entries(after.elements).flatMap(([id, name]) => {
    const old = before?.elements[id]
    return old !== undefined && pascal(old) !== pascal(name) ? [`${old} is now ${name}.`] : []
  })
}

const wasRenamed = (before: Manifest, contexts: Record<LogicalId, ContextRecord>, id: LogicalId): boolean =>
  Object.entries(contexts).some(([context, { elements }]) => {
    const old = before.contexts[context]?.elements[id]
    return old !== undefined && elements[id] !== undefined && elements[id] !== old
  })

/** A Draft that changed or was published since the last run (D49). */
function contractNotes(spec: ContextSpecification, before: ContextRecord | undefined): string[] {
  return spec.contracts.flatMap((contract) => {
    const old = before?.contracts.find(({ name, version }) => name === contract.name && version === contract.version)
    if (old?.status !== 'Draft') return []
    const name = `${contract.name} ${contract.version}`
    if (contract.status === 'Published') return [`${name} has been published since the last run.`]
    return old.hash === contentOf(contract) ? [] : [`${name} is a Draft, and has changed since the last run.`]
  })
}

/** `package.json` is the user's, so what it lacks is only said. */
function dependencyNotes(project: string): string[] {
  let own: Record<string, unknown>
  try {
    const { dependencies, devDependencies } = JSON.parse(read(project, 'package.json') ?? '{}') as Record<string, object | undefined>
    own = { ...dependencies, ...devDependencies }
  } catch {
    return ["package.json can't be read, so what it depends on was not checked."]
  }
  const missing = Object.entries(DEPENDENCIES).filter(([name]) => !(name in own))
  return missing.length ? [`The generated code needs what package.json does not have: npm install ${missing.map(([name, version]) => `${name}@${version}`).join(' ')}`] : []
}

function drafts(specifications: readonly ContextSpecification[]): string[] {
  return specifications.flatMap(({ context, contracts }) => {
    const count = contracts.filter(({ status }) => status === 'Draft').length
    if (!count) return []
    return [`${context.name} uses ${count} Draft ${count === 1 ? 'contract' : 'contracts'}. Publish ${count === 1 ? 'it' : 'them'} when your team is ready.`]
  })
}

const files = (paths: readonly string[]) => (paths.length === 1 ? 'a file' : `${paths.length} files`)
const listed = (paths: readonly string[]) => paths.map((path) => `  ${path}`).join('\n')
const sentence = (names: readonly string[]) => (names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`)
