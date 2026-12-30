import type { ContractRef, ContractSpec, EventSpec, FieldSpec, Primitive, TypeRef } from '../../specification/ContextSpecification'
import { GenerationError } from '../GeneratedFile'
import { canBeMissing, isOptional, type Model } from './Model'
import { about, union, unique } from './domain'
import { answered, comment, entry, line, object, oneLine, quoted, type Code } from './layout'
import type { Module } from './modules'
import { camel, pascal, singular } from './names'

const ENVELOPE = ['id', 'namespace', 'occurredOn']
const PRIMITIVES: Record<string, string> = { boolean: 'boolean', byte: 'number', double: 'number', float: 'number', int: 'number', long: 'number', short: 'number' }

/** What a contract may say for each type of the models: the same, or one that holds every value of it. */
const HOLDS: Record<Primitive, readonly string[]> = {
  Id: ['string'],
  boolean: ['boolean'],
  byte: ['byte', 'short', 'int', 'long', 'float', 'double'],
  char: ['char', 'string'],
  double: ['double'],
  float: ['float', 'double'],
  int: ['int', 'long', 'double'],
  long: ['long'],
  short: ['short', 'int', 'long', 'float', 'double'],
  string: ['string'],
  timestamp: ['timestamp', 'string'],
  type: ['type', 'string'],
  version: ['version', 'string'],
}

type ContractField = ContractSpec['fields'][number]
/** The Event or the type that a contract is written from. */
interface Owner {
  readonly name: string
  readonly fields: readonly FieldSpec[]
  /** The Field as code has it. */
  readonly member: (field: FieldSpec) => string
}

export const publishedEvents = (model: Model): (EventSpec & { contract: NonNullable<EventSpec['contract']> })[] =>
  model.events.filter((event): event is EventSpec & { contract: NonNullable<EventSpec['contract']> } => event.contract !== undefined)

export function contracts(model: Model, headers: { generated: string }): Module[] {
  const { spec } = model
  const path = (name: string) => `src/${model.module}/${name}`
  const published = publishedEvents(model)
  const modules: Module[] = []
  const contractOf = ({ name, version }: ContractRef) => {
    const found = spec.contracts.find((contract) => contract.name === name && contract.version === version)
    if (!found) throw new GenerationError(`The contract ${name} ${version} is not in the specification.`)
    return found
  }
  const about_ = (contract: ContractSpec) => comment(0, `${oneLine(contract.name)} ${contract.version}.${contract.status === 'Draft' ? ' Draft: it can still change until it is published.' : ''}`)

  if (published.length) {
    const events = published.map((event) => ({ event, contract: contractOf(event.contract) }))
    const envelope = ENVELOPE.filter((name) => events.every(({ contract }) => contract.fields.some((field) => field.name === name && 'primitive' in field.type && !field.many)))
    // What a contract uses comes before it.
    const data: ContractSpec[] = []
    const add = (contract: ContractSpec, within: readonly ContractSpec[]) => {
      if (within.includes(contract)) return
      for (const { type } of contract.fields) if ('contract' in type) add(contractOf(type.contract), [...within, contract])
      if (!data.includes(contract) && contract.category !== 'event') data.push(contract)
    }
    for (const { contract } of events) add(contract, [])
    /** With its version where the Events use more than one of it. */
    const typeName = (contract: ContractSpec) =>
      pascal(contract.name) + (data.some((other) => other !== contract && other.name === contract.name) ? `_${contract.version.replace(/[^\p{L}\p{Nd}]+/gu, '_')}` : '')
    unique('The Published Language', [...data.map(typeName), ...events.map(({ contract }) => pascal(contract.name))])

    const { absent, repeated } = surveyed(model, events, contractOf)
    const typeOf = ({ type, many }: ContractField): string => {
      const one = 'primitive' in type ? (PRIMITIVES[type.primitive] ?? 'string') : typeName(contractOf(type.contract))
      return many ? `readonly ${one}[]` : one
    }
    const fields = (contract: ContractSpec, except: readonly string[]) =>
      contract.fields
        .filter(({ name }) => !except.includes(name))
        .map((field) => `  readonly ${camel(field.name)}${absent.has(fieldKey(contract, field.name)) ? '?' : ''}: ${typeOf(field)}\n`)
        .join('')
    modules.push({
      path: path('contracts/published-language'),
      header: `${headers.generated}\n// ${oneLine(events[0]!.contract.namespace)}.`,
      uses: [],
      elements: published.map(({ logicalId }) => logicalId),
      body: [
        ...data.map((contract) => `${about_(contract)}export interface ${typeName(contract)} {\n${fields(contract, [])}}`),
        `interface Envelope<NAME extends string, VERSION extends string> {\n  readonly type: NAME\n  readonly version: VERSION\n${envelope.map((name) => `  readonly ${name}: string\n`).join('')}}`,
        ...events.map(
          ({ contract }) =>
            `${about_(contract)}export interface ${pascal(contract.name)} extends Envelope<${quoted(contract.name)}, ${quoted(contract.version)}> {\n${fields(contract, envelope)}}`,
        ),
        union('PublishedEvent', events.map(({ contract }) => pascal(contract.name))),
      ].join('\n\n'),
    })
    modules.push({
      path: path('contracts/Publisher'),
      header: headers.generated,
      uses: [path('contracts/published-language')],
      body: `/** Where ${model.title}'s Published Language goes out. */\nexport interface Publisher {\n  publish(event: PublishedEvent): Promise<void>\n}`,
    })

    const makerOf = (contract: ContractSpec, type: TypeRef) => {
      const alike = [...repeated.values()].filter((each) => each.contract === contract)
      return `as${typeName(contract)}${alike.length > 1 ? `From${model.nameOf(type)}` : ''}`
    }
    /** The value as its contract has it, field by field. */
    const translated = (code: string, type: TypeRef, field: ContractField): Code => {
      if ('primitive' in field.type) return code
      const contract = contractOf(field.type.contract)
      const item = field.many ? singular(camel(field.name)) : code
      const made = repeated.has(pairKey(contract, type)) ? `${makerOf(contract, type)}(${item})` : object(entriesOf(contract, ownerOf(model, type), item))
      return field.many ? [`${code}.map((${item}) => `, answered(made), ')'] : made
    }
    const entriesOf = (contract: ContractSpec, owner: Owner, code: string): Code[] =>
      contract.fields.map((field) => {
        const own = owner.fields.find(({ name }) => name === field.name)!
        const from = `${code}.${owner.member(own)}`
        const value: Code = entry(camel(field.name), translated(from, own.type, field))
        return canBeMissing(own) ? [`...(${from} !== undefined && `, object([value]), ')'] : value
      })
    const makers = [...repeated.values()].map(({ contract, type, given }) => {
      const item = camel(contract.name)
      return `\n\nfunction ${makerOf(contract, type)}(${item}: ${given}): ${typeName(contract)} {\n${line(2, 'return ', object(entriesOf(contract, ownerOf(model, type), item)))}\n}`
    })
    const kept = model.events.filter((event) => !event.contract)
    modules.push({
      path: path('infrastructure/published-language'),
      header: headers.generated,
      uses: [path('contracts/published-language'), path('model/events')],
      elements: published.map(({ logicalId }) => logicalId),
      body: `/**
 * An Event as the Published Language states it; undefined for one that ${model.title} keeps to itself. Every field is named,
 * so that a Field added to the model is never published by accident.
 */
export function toPublished(event: ${allEvents(model)}): PublishedEvent | undefined {
  switch (event.type) {
${events
  .map(({ event, contract }) => {
    const entries = entriesOf(contract, eventOwner(model, event), 'event')
    const lines = [`type: ${quoted(contract.name)}`, `version: ${quoted(contract.version)}`, ...entries].map((each) => `${line(8, each)},\n`)
    return `    case '${pascal(event.name)}':\n      return {\n${lines.join('')}      }\n`
  })
  .join('')}${kept.map(({ name }) => `    case '${pascal(name)}':\n`).join('')}${kept.length ? '      return undefined\n' : ''}  }
}${makers.join('')}`,
    })
  }

  if (model.consumed.length) {
    const contexts = new Map(spec.otherContexts.map((context) => [context.logicalId, oneLine(context.name)]))
    const provisional = model.consumed.filter((event) => !event.contract).map(({ from }) => contexts.get(from)!)
    const names = [...new Set(provisional)].sort()
    unique('What this context receives', model.consumed.map(({ name }) => pascal(name)))
    modules.push({
      path: path('contracts/consumed-events'),
      header: headers.generated + (names.length ? `\n//\n// PROVISIONAL: ${listed(names)} ${names.length === 1 ? 'has' : 'have'} not published these contracts yet, so their shapes come from the models' Fields.` : ''),
      uses: [path('model/values')],
      elements: model.consumed.map(({ logicalId }) => logicalId),
      body: model.consumed
        .map((event) => {
          unique(event.name, event.fields.map((field) => camel(field.name)))
          return `${comment(0, ...about(event))}export interface ${pascal(event.name)} {\n${event.fields
            .map((field) => `${comment(2, field.description)}  readonly ${camel(field.name)}${isOptional(field) ? '?' : ''}: ${model.coded(field)}\n`)
            .join('')}}`
        })
        .join('\n\n'),
    })
  }
  return modules
}

const fieldKey = (contract: ContractSpec, field: string) => `${contract.name} ${contract.version} ${field}`
const pairKey = (contract: ContractSpec, type: TypeRef) => `${contract.name} ${contract.version} ${type.kind === 'element' ? type.logicalId : type.name}`
const ownerOf = (model: Model, type: TypeRef): Owner => ({ name: model.nameOf(type), fields: model.fieldsOf(type), member: ({ name }) => camel(name) })
const eventOwner = (model: Model, event: EventSpec): Owner => ({ name: event.name, fields: event.fields, member: (field) => model.sourced(field, 'event') })

/**
 * Whether each contract can be written from its Event, and all that is in the way when one can't. The readiness report compares
 * them by the same rules, which `samples/contract-cases.json` holds both to.
 *
 * `absent` has the fields that can be missing, by `fieldKey`: a contract can't say so, and its type here has to. `repeated` has
 * what is inside itself, by `pairKey`, with where its type is found.
 */
function surveyed(model: Model, events: readonly { event: EventSpec; contract: ContractSpec }[], contractOf: (ref: ContractRef) => ContractSpec) {
  const absent = new Set<string>()
  const repeated = new Map<string, { contract: ContractSpec; type: TypeRef; given: string }>()
  const problems: string[] = []
  const seen = new Set<string>()
  const several = (is: boolean) => (is ? 'several' : 'one')

  const survey = (contract: ContractSpec, owner: Owner, given: string) => {
    const label = `${contract.name} ${contract.version}`
    for (const field of contract.fields) {
      const own = owner.fields.find(({ name }) => name === field.name)
      if (!own) {
        problems.push(`The contract ${label} has ${field.name}, and ${owner.name} doesn't.`)
        continue
      }
      const here = model.typeOf(own.type)
      const structured = !!here && here.kind !== 'enum'
      const name = here?.name ?? (own.type.kind === 'primitive' ? own.type.name : '')
      const differs = (there: string, is: string) => problems.push(`The contract ${label} has ${field.name} as ${there}, and in ${owner.name} it is ${is}.`)
      if (field.many !== (own.holds !== 'one')) {
        differs(several(field.many), several(own.holds !== 'one'))
        continue
      }
      if (canBeMissing(own)) absent.add(fieldKey(contract, field.name))
      if ('primitive' in field.type) {
        const fits = own.type.kind === 'primitive' ? HOLDS[own.type.name] : structured ? [] : ['string']
        if (!fits.includes(field.type.primitive)) differs(field.type.primitive, name)
        continue
      }
      const used = contractOf(field.type.contract)
      if (!structured) {
        differs(`${used.name} ${used.version}`, name)
        continue
      }
      const key = pairKey(used, own.type)
      const member = `${given}['${owner.member(own)}']`
      const inside = own.holds !== 'one' ? `${member}[number]` : canBeMissing(own) ? `NonNullable<${member}>` : member
      if (within.has(key)) repeated.set(key, { contract: used, type: own.type, given: within.get(key)! })
      if (seen.has(key)) continue
      seen.add(key)
      within.set(key, inside)
      survey(used, ownerOf(model, own.type), inside)
      within.delete(key)
    }
  }
  const within = new Map<string, string>()
  for (const { event, contract } of events) {
    for (const { name } of contract.fields) if (name === 'type' || name === 'version') problems.push(`The contract ${contract.name} ${contract.version} has ${name}, which every published Event already has.`)
    survey({ ...contract, fields: contract.fields.filter(({ name }) => name !== 'type' && name !== 'version') }, eventOwner(model, event), `Extract<${allEvents(model)}, { type: '${pascal(event.name)}' }>`)
  }
  if (problems.length) throw new GenerationError(problems.join('\n'))
  return { absent, repeated }
}

export const allEvents = (model: Model): string => model.spec.aggregates.map((aggregate) => model.names(aggregate).event).join(' | ')

export const listed = (names: readonly string[]): string =>
  names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`
