import { readFileSync } from 'node:fs'
import type { ContextSpecification, FieldSpec, TypeRef } from '../../src/specification/ContextSpecification'

type Fields = Readonly<Record<string, string>>
export interface ContractCase {
  readonly name: string
  /** By name. An Enum is its values. A Field is `string`, `Optional string`, `List of Part`, or `Part`. */
  readonly types?: Readonly<Record<string, Fields | readonly string[]>>
  readonly events: Readonly<Record<string, Fields>>
  /** By category, name, and version, with types as a Published Language has them: `string[]`, `data.Part:1.0.0`. */
  readonly contracts: Readonly<Record<string, Fields>>
  /** Or the words that have to be in what is needed. */
  readonly expect: 'ready' | readonly string[]
}

export const contractCases = (): readonly ContractCase[] => JSON.parse(readFileSync('samples/contract-cases.json', 'utf8')).cases

/** A small context with these Events: one Command makes an Account, and all of them follow. */
export function contextOf({ types = {}, events, contracts }: ContractCase, name: string): ContextSpecification {
  const typeOf = (text: string): TypeRef => (Object.hasOwn(types, text) ? { kind: 'element', logicalId: text } : ({ kind: 'primitive', name: text } as TypeRef))
  const fieldsOf = (of: string, fields: Fields): FieldSpec[] =>
    Object.entries(fields).map(([name, text]) => {
      const [, optional, list, type] = /^(Optional )?(List of )?(.+)$/.exec(text)!
      return { id: `${of}.${name}`, name, type: typeOf(type!), holds: list ? 'list' : 'one', traits: optional ? ['optional'] : [] }
    })
  const id: FieldSpec = { id: 'account.id', name: 'accountId', type: typeOf('Id'), holds: 'one', traits: ['id', 'readOnly'] }
  return {
    format: 'domo-codeup/context',
    formatVersion: '1.0',
    context: { logicalId: name, name },
    settings: { language: 'typescript', deployment: 'monolith', persistence: 'stored-state' },
    sources: [],
    otherContexts: [],
    types: Object.entries(types).map(([name, of]) =>
      Array.isArray(of)
        ? { logicalId: name, name, kind: 'enum' as const, values: of.map((value) => ({ id: value, name: value })) }
        : { logicalId: name, name, kind: 'valueObject' as const, fields: fieldsOf(name, of as Fields), functions: [] },
    ),
    aggregates: [{ logicalId: 'account', name: 'Account', identity: id.id, fields: [id], functions: [] }],
    streams: [],
    services: [],
    commands: [{ logicalId: 'open', name: 'OpenAccount', aggregate: 'account', emits: Object.keys(events), fields: [] }],
    events: Object.entries(events).map(([name, fields]) => {
      const version = Object.keys(contracts).find((key) => key.startsWith(`event ${name} `))?.split(' ')[2]
      return { logicalId: name, name, aggregate: 'account', receivedBy: [], fields: fieldsOf(name, fields), ...(version && { contract: { name, version } }) }
    }),
    consumedEvents: [],
    views: [],
    screens: [],
    automations: [],
    policies: [],
    contracts: Object.entries(contracts).map(([key, fields]) => {
      const [category, name, version] = key.split(' ') as ['data' | 'event', string, string]
      return {
        name,
        version,
        category,
        status: 'Published' as const,
        namespace: 'cases',
        fields: Object.entries(fields).map(([name, text]) => {
          const [, reference, used, type] = /^(?:\w+\.((\w+):[\d.]+)|(\w+))(?:\[\])?$/.exec(text)!
          return { name, many: text.endsWith('[]'), type: reference ? { contract: { name: used!, version: reference.split(':')[1]! } } : { primitive: type! } }
        }),
      }
    }),
    threads: [{ id: `${name}.t`, name: 'Open an Account', modelId: 'm', elements: ['open', 'account', ...Object.keys(events)], scenarios: [] }],
    leftOut: [],
  }
}
