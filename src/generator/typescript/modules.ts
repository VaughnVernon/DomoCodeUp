import type { LogicalId } from '../../specification/ContextSpecification'
import { GenerationError, type GeneratedFile } from '../GeneratedFile'

/** A file before its imports are known. They are worked out from what it uses, so none is ever missing or left over. */
export interface Module {
  /** Without `.ts`. */
  readonly path: string
  readonly header: string
  readonly body: string
  /** The modules it may import from. This is where the boundaries between the layers are kept. */
  readonly uses: readonly string[]
  readonly owner?: GeneratedFile['owner']
  readonly elements?: readonly LogicalId[]
}

const LIBRARIES: Record<string, readonly string[]> = {
  'node:crypto': ['randomUUID'],
  'node:fs': ['readdirSync', 'readFileSync'],
  'node:path': ['dirname', 'join', 'relative'],
  'domo-actors': ['Actor', 'ActorProtocol', 'stage'],
  'domo-tactical': ['Command', 'DocumentStore', 'DomainEvent', 'EntityActor', 'InMemoryDocumentStore', 'Outcome', 'StorageException'],
  vitest: ['afterAll', 'beforeEach', 'describe', 'expect', 'it'],
}
const TYPES_IN_LIBRARIES = new Set(['ActorProtocol', 'DocumentStore'])
/** Where a library may be used. Elsewhere, a member of the same name is the model's own. */
const MAY_USE: Record<string, RegExp> = {
  'node:crypto': /\/(model\/events|application\/\w+|infrastructure\/\w+)$/,
  'node:fs': /^tests\//,
  'node:path': /^tests\//,
  'domo-actors': /\/infrastructure\/|^tests\//,
  'domo-tactical': /./,
  vitest: /^tests\//,
}
const LIBRARY_NAMES = new Set(Object.values(LIBRARIES).flat())
/** Names that generated code already uses, so an element can't have one. */
export const isReserved = (name: string): boolean => LIBRARY_NAMES.has(name) || OWN_NAMES.has(name) || GLOBAL_NAMES.has(name)
const OWN_NAMES = new Set(['DataOf', 'Decision', 'Envelope', 'Id', 'Publisher', 'PublishedEvent', 'Rejection', 'Result', 'StoredStateEntity', 'Timestamp'])
const GLOBAL_NAMES = new Set(['Array', 'Boolean', 'Date', 'Error', 'Function', 'Map', 'Math', 'Number', 'Object', 'Omit', 'Partial', 'Pick', 'Promise', 'Set', 'String', 'Symbol'])

const exportsOf = (body: string): string[] =>
  [...body.matchAll(/^export (?:declare |abstract |async )*(?:class|interface|type|const|function) ([\p{L}\p{Nd}_$]+)/gmu)].map(([, name]) => name!)

/** The code alone, without the words in its comments and strings. */
const codeOf = (body: string): string =>
  body
    .replace(/'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (found) => (found.startsWith('/') ? ' ' : "''"))
    .replace(/`[^`]*`/g, (template) => [...template.matchAll(/\$\{([^}]*)\}/g)].map(([, code]) => ` ${code} `).join(';'))

export function withImports(modules: readonly Module[]): GeneratedFile[] {
  const exported = new Map(modules.map(({ path, body }) => [path, exportsOf(body)]))
  return modules.map(({ path, header, body, uses, owner = 'codeup', elements = [] }) => {
    const code = codeOf(body)
    const own = new Set(exported.get(path))
    const used = new Map<string, string[]>()
    const from = new Map<string, string>()
    const consider = (name: string, source: string, typeOnly: boolean) => {
      if (own.has(name) || !new RegExp(`(?<![\\p{L}\\p{Nd}_$]|(?<!\\.\\.)\\.)${name}(?![\\p{L}\\p{Nd}_$]|\\??:)`, 'u').test(code)) return
      if (from.has(name)) throw new GenerationError(`${path} needs a ${name}, and there are two: rename one of them.`)
      from.set(name, source)
      used.set(source, [...(used.get(source) ?? []), typeOnly ? `type ${name}` : name])
    }
    for (const [library, names] of Object.entries(LIBRARIES).filter(([name]) => MAY_USE[name]!.test(path)))
      for (const name of names) if (!uses.some((use) => exported.get(use)?.includes(name))) consider(name, library, TYPES_IN_LIBRARIES.has(name) || onlyTyped(name, code))
    for (const use of uses) {
      const names = exported.get(use)
      if (names) for (const name of names) consider(name, relativeTo(path, use), onlyTyped(name, code))
    }
    const imports = [...used]
      .sort(([a], [b]) => rank(a) - rank(b) || compare(a, b))
      .map(([source, names]) => {
        const sorted = names.sort((a, b) => compare(a.replace('type ', ''), b.replace('type ', '')))
        const allTypes = sorted.every((name) => name.startsWith('type '))
        const listed = allTypes ? sorted.map((name) => name.slice(5)) : sorted
        const start = allTypes ? 'import type' : 'import'
        const oneLine = `${start} { ${listed.join(', ')} } from '${source}'`
        return oneLine.length <= 140 ? oneLine : `${start} {\n${listed.map((name) => `  ${name},\n`).join('')}} from '${source}'`
      })
    const parts = [header, imports.join('\n'), body.trim()].filter(Boolean)
    return { path: `${path}.ts`, content: `${parts.join('\n\n')}\n`, owner, elements }
  })
}

const compare = (a: string, b: string) => {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()]
  return x < y ? -1 : x > y ? 1 : a < b ? -1 : a > b ? 1 : 0
}
const rank = (source: string) => (source.startsWith('node:') ? 0 : !source.startsWith('.') ? 1 : source.startsWith('..') ? 2 : 3)

/** Whether every use is as a type. A name that starts small is a value. */
function onlyTyped(name: string, code: string): boolean {
  if (!/^\p{Lu}/u.test(name)) return false
  const withoutInterfaces = code.replace(/interface [^{]*\{/g, '{')
  return !new RegExp(`(?:new|extends|instanceof) ${name}(?![\\p{L}\\p{Nd}_$])|(?<![.\\p{L}\\p{Nd}_$])${name}[.(]`, 'u').test(withoutInterfaces)
}

function relativeTo(from: string, to: string): string {
  const here = from.split('/').slice(0, -1)
  const there = to.split('/')
  while (here.length && here[0] === there[0]) {
    here.shift()
    there.shift()
  }
  return (here.length ? '../'.repeat(here.length) : './') + there.join('/')
}
