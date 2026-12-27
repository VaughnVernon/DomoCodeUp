import type { ContractSpec, EventSpec, FieldSpec, TypeRef } from '../../specification/ContextSpecification'
import { GenerationError } from '../GeneratedFile'
import { canBeMissing, isOptional, type Model } from './Model'
import { about, union, unique } from './domain'
import { member } from './expressions'
import { answered, comment, line, object, oneLine, quoted, type Code } from './layout'
import type { Module } from './modules'
import { camel, pascal, singular } from './names'

const ENVELOPE = ['id', 'namespace', 'occurredOn']
const PRIMITIVES: Record<string, string> = { boolean: 'boolean', byte: 'number', double: 'number', float: 'number', int: 'number', long: 'number', short: 'number' }

type ContractField = ContractSpec['fields'][number]

export const publishedEvents = (model: Model): (EventSpec & { contract: NonNullable<EventSpec['contract']> })[] =>
  model.events.filter((event): event is EventSpec & { contract: NonNullable<EventSpec['contract']> } => event.contract !== undefined)

export function contracts(model: Model, headers: { generated: string }): Module[] {
  const { spec } = model
  const path = (name: string) => `src/${model.module}/${name}`
  const published = publishedEvents(model)
  const modules: Module[] = []
  const contractOf = ({ name, version }: { name: string; version: string }) => {
    const found = spec.contracts.find((contract) => contract.name === name && contract.version === version)
    if (!found) throw new GenerationError(`The contract ${name} ${version} is not in the specification.`)
    return found
  }
  const typeOf = ({ type, many }: ContractField): string => {
    const one = 'primitive' in type ? (PRIMITIVES[type.primitive] ?? 'string') : pascal(type.contract.name)
    return many ? `readonly ${one}[]` : one
  }
  const about_ = (contract: ContractSpec) => comment(0, `${oneLine(contract.name)} ${contract.version}.${contract.status === 'Draft' ? ' Draft: it can still change until it is published.' : ''}`)
  const fieldFor = (event: EventSpec, name: string): FieldSpec => {
    const field = event.fields.find((candidate) => candidate.name === name)
    if (!field) throw new GenerationError(`${event.name}'s contract has ${name}, and the Event does not.`)
    return field
  }

  if (published.length) {
    const events = published.map((event) => ({ event, contract: contractOf(event.contract) }))
    const envelope = ENVELOPE.filter((name) => events.every(({ contract }) => contract.fields.some((field) => field.name === name && 'primitive' in field.type && !field.many)))
    // What a contract uses comes before it.
    const data: ContractSpec[] = []
    const add = (contract: ContractSpec, within: readonly ContractSpec[]) => {
      if (within.includes(contract)) throw new GenerationError(`The contract ${contract.name} is made from itself.`)
      for (const { type } of contract.fields) if ('contract' in type) add(contractOf(type.contract), [...within, contract])
      if (!data.includes(contract) && contract.category !== 'event') data.push(contract)
    }
    for (const { contract } of events) add(contract, [])
    unique('The Published Language', [...data, ...events.map(({ contract }) => contract)].map(({ name }) => pascal(name)))
    const fields = (contract: ContractSpec, except: readonly string[], event?: EventSpec) =>
      contract.fields
        .filter(({ name }) => !except.includes(name))
        .map((field) => `  readonly ${camel(field.name)}${event && canBeMissing(fieldFor(event, field.name)) ? '?' : ''}: ${typeOf(field)}\n`)
        .join('')
    for (const { event, contract } of events) {
      const clash = contract.fields.find(({ name }) => name === 'type' || name === 'version')
      if (clash) throw new GenerationError(`${event.name}'s contract has a field named ${clash.name}, which every published Event already has.`)
    }
    modules.push({
      path: path('contracts/published-language'),
      header: `${headers.generated}\n// ${oneLine(events[0]!.contract.namespace)}.`,
      uses: [],
      elements: published.map(({ logicalId }) => logicalId),
      body: [
        ...data.map((contract) => `${about_(contract)}export interface ${pascal(contract.name)} {\n${fields(contract, [])}}`),
        `interface Envelope<NAME extends string, VERSION extends string> {\n  readonly type: NAME\n  readonly version: VERSION\n${envelope.map((name) => `  readonly ${name}: string\n`).join('')}}`,
        ...events.map(
          ({ event, contract }) =>
            `${about_(contract)}export interface ${pascal(contract.name)} extends Envelope<${quoted(contract.name)}, ${quoted(contract.version)}> {\n${fields(contract, envelope, event)}}`,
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

    /** The value as its contract has it, field by field. */
    const translated = (code: string, type: TypeRef, field: ContractField, at: string): Code => {
      if ('primitive' in field.type) {
        if (type.kind !== 'primitive' && model.typeOf(type)?.kind !== 'enum') throw new GenerationError(`${at} is ${model.nameOf(type)}, and its contract has ${field.type.primitive}. An Event is flat (D35).`)
        return code
      }
      const contract = contractOf(field.type.contract)
      const item = field.many ? singular(camel(field.name)) : code
      const given = model.fieldsOf(type)
      const made = object(
        contract.fields.map((inner) => {
          const own = given.find(({ name }) => name === inner.name)
          if (!own) throw new GenerationError(`${at}'s contract, ${contract.name}, has ${inner.name}, and ${model.nameOf(type)} does not.`)
          return [`${camel(inner.name)}: `, translated(`${item}.${camel(own.name)}`, own.type, inner, `${at}.${inner.name}`)]
        }),
      )
      return field.many ? [`${code}.map((${item}) => `, answered(made), ')'] : made
    }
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
    const entries = contract.fields.map((field) => {
      const own = fieldFor(event, field.name)
      if ((own.holds !== 'one') !== field.many) throw new GenerationError(`${event.name}.${own.name} and its contract disagree about whether there are several.`)
      const code = translated(`event.${model.sourced(own, 'event')}`, own.type, field, `${event.name}.${own.name}`)
      return canBeMissing(own) && isOptional(own) ? member(camel(field.name), { code, missing: true }) : [`${camel(field.name)}: `, code]
    })
    const lines = [`type: ${quoted(contract.name)}`, `version: ${quoted(contract.version)}`, ...entries].map((each) => `${line(8, each)},\n`)
    return `    case '${pascal(event.name)}':\n      return {\n${lines.join('')}      }\n`
  })
  .join('')}${kept.map(({ name }) => `    case '${pascal(name)}':\n`).join('')}${kept.length ? '      return undefined\n' : ''}  }
}`,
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

export const allEvents = (model: Model): string => model.spec.aggregates.map((aggregate) => model.names(aggregate).event).join(' | ')

export const listed = (names: readonly string[]): string =>
  names.length < 3 ? names.join(' and ') : `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`
