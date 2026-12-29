import type { AggregateSpec, ElementSpec, FieldSpec, FunctionSpec, LogicalId, ScenarioSpec, TypeSpec } from '../../specification/ContextSpecification'
import { GenerationError } from '../GeneratedFile'
import { canBeMissing, envelopeOf, isOptional, type Model } from './Model'
import { Expressions } from './expressions'
import { answered, call, comment, firstParagraph, flat, line, literal, object, oneLine, quoted, type Code } from './layout'
import type { Module } from './modules'
import { camel, pascal, spoken } from './names'

export const NOT_WRITTEN = (what: string) => `    throw new Error(${quoted(`${what} is not written yet.`)})\n`

/** What an element is for. The rest of its words are for whoever writes a handler. */
export const about = (element: ElementSpec): (string | undefined)[] => [firstParagraph(element.purpose), rules(element.specification)]

/** A Specification without its `domo` blocks, which list the Fields that the code below it has. */
export const rules = (specification: string | undefined): string | undefined => specification?.replace(/^```domo\b[\s\S]*?^```[ \t]*$/gm, '').replace(/\n{3,}/g, '\n\n').trim()

/** Every module of `model`, and where each is. */
export function domain(model: Model, headers: { generated: string; user: string }): Module[] {
  const at = (name: string) => `src/${model.module}/model/${name}`
  const { spec } = model
  const expressions = new Expressions(model)
  const modules: Module[] = []
  const generated = (name: string, body: string, uses: string[], elements: LogicalId[]) => modules.push({ path: at(name), header: headers.generated, body, uses: ['src/stored-state/StoredStateEntity', 'src/stored-state/DataOf', ...uses.map(at)], elements })
  const handler = (name: string, body: string, uses: string[], elements: LogicalId[]) =>
    modules.push({ path: at(`handlers/${name}`), header: headers.user, body, uses: uses.map(at), elements, owner: 'user' })

  /* values */

  const functions = (owner: string, self: string, list: readonly FunctionSpec[], elements: LogicalId[]) =>
    list
      .map((each) => {
        const parameters = each.parameters.map((parameter) => `${camel(parameter.name)}: ${model.coded(parameter)}`)
        const returns = each.returns ? model.coded(each.returns) : 'void'
        const name = `${owner}${pascal(each.name)}Handler`
        handler(
          name,
          comment(0, each.description) +
            `export class ${name} {\n${line(2, call('static handle', [`_${camel(owner)}: ${self}`, ...parameters.map((parameter) => `_${parameter}`)]), `: ${returns} {`)}\n${NOT_WRITTEN(name)}  }\n}`,
          ['values'],
          elements,
        )
        const handled = call(`${name}.handle`, ['this', ...each.parameters.map((parameter) => camel(parameter.name))])
        return `\n${comment(2, each.description)}${line(2, call(camel(each.name), parameters), `: ${returns} {`)}\n${line(4, each.returns ? 'return ' : '', handled)}\n  }\n`
      })
      .join('')

  const structure = (name: string, element: ElementSpec, fields: readonly FieldSpec[], list: readonly FunctionSpec[], handlerName: string) => {
    const changes = fields.filter(({ traits }) => !traits.includes('readOnly'))
    const words = (field: FieldSpec) => field.description ?? (changes.length === 1 && fields.length > 1 && changes[0] === field ? 'The only Field that can change.' : undefined)
    unique(element.name, fields.map((field) => camel(field.name)))
    if (!list.length)
      return `${comment(0, ...about(element))}export interface ${name} {\n${fields
        .map((field) => `${comment(2, words(field))}  ${field.traits.includes('readOnly') ? 'readonly ' : ''}${camel(field.name)}${canBeMissing(field) ? '?' : ''}: ${model.coded(field)}\n`)
        .join('')}}`
    unique(element.name, [...fields, ...list].map((member) => camel(member.name)))
    return `${comment(0, ...about(element))}export class ${name} {\n${constructor(fields, (field) => camel(field.name), (field) => (field.traits.includes('readOnly') ? 'readonly' : 'public'), words)} {}\n${functions(handlerName, name, list, [element.logicalId])}}`
  }

  /** Parameters that are also members, each on a line of its own. */
  const constructor = (fields: readonly FieldSpec[], nameOf: (field: FieldSpec) => string, access: (field: FieldSpec) => string, words: (field: FieldSpec) => string | undefined) =>
    fields.length
      ? `  constructor(\n${fields
          .map((field, position) => {
            const last = fields.slice(position + 1).every((later) => isOptional(later) || later.defaultValue !== undefined)
            const value = field.defaultValue !== undefined ? expressions.literal(field.defaultValue, field) : isOptional(field) && field.holds !== 'one' && last ? '[]' : undefined
            const type = `${canBeMissing(field) && last && value === undefined ? '?' : ''}: ${model.coded(field)}${canBeMissing(field) && !last ? ' | undefined' : ''}`
            return `${comment(4, words(field))}${line(4, `${access(field)} ${nameOf(field)}${type}`, value === undefined ? '' : [' = ', value], ',')}\n`
          })
          .join('')}  )`
      : '  constructor()'

  const typed = (type: TypeSpec): string => {
    if (type.kind !== 'enum') return structure(pascal(type.name), type, type.fields, type.functions, pascal(type.name))
    if (!type.values.length) throw new GenerationError(`${type.name} has no values.`)
    unique(type.name, type.values.map(({ name }) => name))
    const values = type.values.map(({ name }) => quoted(name))
    const joined = `export type ${pascal(type.name)} = ${values.join(' | ')}`
    return `${comment(0, ...about(type))}${joined.length <= 140 ? joined : `export type ${pascal(type.name)} =\n${values.map((value) => `  | ${value}`).join('\n')}`}`
  }
  generated(
    'values',
    [
      '/** An identity. A Published Language publishes it as `string` too. */\nexport type Id = string\n/** ISO 8601, in UTC. */\nexport type Timestamp = string',
      ...spec.types.map(typed),
      ...spec.aggregates.map((aggregate) => structure(model.names(aggregate).state, aggregate, aggregate.fields, aggregate.functions, pascal(aggregate.name))),
    ].join('\n\n'),
    spec.types.concat(spec.aggregates as never[]).flatMap((type) => ('functions' in type ? type.functions.map((each) => `handlers/${pascal(type.name)}${pascal(each.name)}Handler`) : [])),
    [...spec.types, ...spec.aggregates].map(({ logicalId }) => logicalId),
  )

  /* commands */

  generated(
    'commands',
    model.commands
      .map((command) => {
        unique(command.name, command.fields.map((field) => model.sourced(field, 'command')))
        return `${comment(0, ...about(command))}export class ${pascal(command.name)} extends Command {\n${constructor(command.fields, (field) => model.sourced(field, 'command'), () => 'readonly', ({ description }) => description)} {\n    super()\n  }\n}`
      })
      .join('\n\n'),
    ['values'],
    model.commands.map(({ logicalId }) => logicalId),
  )

  /* events */

  const namespace = spec.contracts.find(({ category }) => category === 'event')?.namespace
  const base = `${model.context}Event`
  const parts: string[] = []
  if (namespace) parts.push(`/** The Published Language's namespace for what ${model.title} emits. */\nexport const NAMESPACE = ${quoted(namespace)}`)
  parts.push(`abstract class ${base} extends DomainEvent {
  // The model's \`id\`. \`Source\` already has a method of that name, which returns it.
  readonly eventId: Id = uuidv7()
  readonly occurredOn: Timestamp = new Date(this.dateTimeSourced).toISOString()

  protected constructor() {
    super()
  }

  override id(): string {
    return this.eventId
  }
}`)
  for (const event of model.events) {
    const name = pascal(event.name)
    const own = event.fields.filter((field) => {
      const envelope = envelopeOf(field)
      if (envelope === 'namespace' && !namespace) throw new GenerationError(`${event.name} has a namespace, and no contract to take it from.`)
      return envelope === undefined
    })
    const filled = event.fields.flatMap((field) => {
      const [envelope, member] = [envelopeOf(field), camel(field.name)]
      if (envelope === 'namespace') return [`  readonly ${member} = NAMESPACE\n`]
      if (envelope === 'version') return event.contract ? [`  readonly ${member} = ${quoted(event.contract.version)}\n`] : []
      return envelope === 'clock' && member !== 'occurredOn' ? [`  readonly ${member}: Timestamp = this.occurredOn\n`] : []
    })
    unique(event.name, ['occurredOn', 'eventId', ...event.fields.filter((field) => !(envelopeOf(field) === 'clock' && field.name === 'occurredOn') && !(envelopeOf(field) === 'identity')).map((field) => model.sourced(field, 'event'))])
    parts.push(
      `${comment(0, ...about(event))}export class ${name} extends ${base} {\n  readonly type = '${name}'\n${filled.join('')}\n${constructor(own, (field) => model.sourced(field, 'event'), () => 'readonly', ({ description }) => description)} {\n    super()\n  }\n}`,
    )
  }
  for (const aggregate of spec.aggregates) parts.push(union(model.names(aggregate).event, model.eventsOf(aggregate).map(({ name }) => pascal(name))))
  generated('events', parts.join('\n\n'), ['values'], model.events.map(({ logicalId }) => logicalId))

  /* result */

  generated(
    'result',
    `/** Why a Command was refused. An answer, not a fault: nothing changed. */
export class Rejection {
  constructor(readonly reason: string) {}
}

/** The Events a Command led to. None means it was ignored: what it asks for had already happened. */
export type Decision<EVENT> = Outcome<Rejection, readonly EVENT[]>

/** What a handler decided about a Command. */
export type Result<STATE, EVENT> =
  | { readonly outcome: 'accepted'; readonly state: STATE; readonly events: readonly EVENT[] }
  | { readonly outcome: 'ignored' }
  | { readonly outcome: 'refused'; readonly reason: string }

/** The next state, and the Events that explain it. */
export const accepted = <STATE, EVENT>(state: STATE, ...events: EVENT[]): Result<STATE, EVENT> => ({ outcome: 'accepted', state, events })

/** What the Command asks for had already happened: no change, no Events, and no error. */
export const ignored = (): Result<never, never> => ({ outcome: 'ignored' })

/** An answer, not a fault: nothing changed. */
export const refused = (reason: string): Result<never, never> => ({ outcome: 'refused', reason })`,
    [],
    [],
  )

  /* each Aggregate */

  for (const aggregate of spec.aggregates) {
    const names = model.names(aggregate)
    const commands = model.commandsOf(aggregate)
    const identity = model.identityOf(aggregate)
    const variable = camel(aggregate.name)
    const ids = [aggregate.logicalId, ...commands.map(({ logicalId }) => logicalId)]
    unique(aggregate.name, commands.map((command) => model.methodOf(command)))
    generated(
      names.name,
      `/** The Events a Command to the ${spoken(aggregate.name)} led to, or why it was refused. */
export type ${names.decision} = Decision<${names.event}>

/** What a handler decided: the ${spoken(aggregate.name)}'s next state and Events, or that the Command is ignored or refused. */
export type ${names.result} = Result<${names.state}, ${names.event}>

${comment(0, ...about(aggregate))}export interface ${names.name} {
${commands.map((command) => `  ${model.methodOf(command)}(command: ${pascal(command.name)}): Promise<${names.decision}>\n`).join('')}}`,
      ['commands', 'events', 'result', 'values'],
      ids,
    )
    const services = model.servicesOf(aggregate)

    generated(
      names.actor,
      `/** The ${spoken(aggregate.name)}. As an actor it handles one Command at a time, and a handler decides each one. */
export class ${names.actor} extends StoredStateEntity<${names.state}> implements ${names.name} {
  constructor(
    ${commands.some(({ identifiedBy }) => !identifiedBy) ? 'private readonly ' : ''}${names.identity}: ${model.nameOf(identity.type)},
    store: DocumentStore,
${services.map(({ name }) => `    private readonly ${camel(name)}: ${pascal(name)},\n`).join('')}  ) {
    super(store, '${names.name}', ${model.keyOf(identity.type, names.identity)})
  }
${commands
  .map((command) => {
    const asks = model.servicesOf(command).map(({ name }) => `this.${camel(name)}`)
    const given = ['this.state()', ...(command.identifiedBy ? [] : [`this.${names.identity}`]), 'command', ...asks]
    return `\n  async ${model.methodOf(command)}(command: ${pascal(command.name)}): Promise<${names.decision}> {\n${line(4, `return this.apply(${asks.length ? 'await ' : ''}`, call(`${pascal(command.name)}Handler.handle`, given), ')')}\n  }\n`
  })
  .join('')}
  protected override revive(data: DataOf<${names.state}>): ${names.state} {
    return ${variable}From(data)
  }

  /** Saves before anything counts as changed. */
  private async apply(result: ${names.result}): Promise<${names.decision}> {
    if (result.outcome === 'refused') return Outcome.failure(new Rejection(result.reason))
    if (result.outcome === 'ignored') return Outcome.success([])
    await this.save(result.state, [...result.events])
    return Outcome.success(result.events)
  }
}`,
      ['commands', 'result', 'revive', 'services', 'values', names.name, ...commands.map(({ name }) => `handlers/${pascal(name)}Handler`)],
      ids,
    )

    const makes = commands.some(({ identifiedBy }) => !identifiedBy)
    generated(
      names.repository,
      `${comment(0, aggregate.repository ? (firstParagraph(aggregate.repository.definition) || firstParagraph(aggregate.repository.purpose)) : `Stores and loads whole ${spoken(names.service)} by identity.`)}export interface ${names.repository} {
${makes ? `  ${names.next}(): Promise<${model.nameOf(identity.type)}>\n` : ''}  ${variable}Of(${names.identity}: ${model.nameOf(identity.type)}): Promise<${names.name}>
}`,
      ['values', names.name],
      [aggregate.logicalId, ...(aggregate.repository ? [aggregate.repository.logicalId] : [])],
    )

    for (const command of commands) {
      const name = `${pascal(command.name)}Handler`
      const threads = spec.threads.filter(({ elements }) => elements.includes(command.logicalId))
      const scenarios = threads.flatMap((thread) => thread.scenarios).filter((scenario) => scenario.kind === 'command' && scenario.when.element === command.logicalId)
      const ruled = spec.policies.filter((policy) => policy.kind === 'rule' && policy.commands.includes(command.logicalId))
      const parameters = [`_${variable}: ${names.state} | undefined`, ...(command.identifiedBy ? [] : [`_${names.identity}: ${model.nameOf(identity.type)}`]), `_command: ${pascal(command.name)}`, ...model.servicesOf(command).map((service) => `_${camel(service.name)}: ${pascal(service.name)}`)]
      const asks = model.servicesOf(command).length > 0
      handler(
        name,
        comment(0, command.definition, rules(command.specification), ...ruled.map((rule) => `Rule: ${oneLine(rule.name)}. ${rule.definition ?? rule.purpose ?? ''}`), scenarios.map((scenario) => told(model, scenario)).join('\n')) +
          `export class ${name} {\n${line(2, call(`static ${asks ? 'async ' : ''}handle`, parameters), `: ${asks ? `Promise<${names.result}>` : names.result} {`)}\n${NOT_WRITTEN(name)}  }\n}`,
        ['commands', 'services', 'values', names.name],
        [command.logicalId],
      )
    }
  }

  /* services (D54) */

  const services = model.inOrder(spec.services)
  if (services.length)
    generated(
      'services',
      `/** What the domain asks for while it decides. Each is carried out in \`infrastructure/handlers\`. */\n\n${services
        .map((service) => {
          if (!service.functions.length) throw new GenerationError(`${service.name} has no functions, so nothing can be asked of it.`)
          unique(service.name, service.functions.map((each) => camel(each.name)))
          return `${comment(0, ...about(service))}export interface ${pascal(service.name)} {\n${service.functions.map((each) => `${comment(2, each.description)}${line(2, asked(model, each))}\n`).join('\n')}}`
        })
        .join('\n\n')}`,
      ['values'],
      services.map(({ logicalId }) => logicalId),
    )

  /* rules (D48) */

  const classes = spec.policies.filter((policy) => policy.kind === 'rule' && policy.functions.length > 0)
  if (classes.length)
    generated(
      'rules',
      classes
        .map((rule) => {
          const name = pascal(rule.name)
          if (rule.kind !== 'rule') return ''
          const members = rule.functions.map((each) => {
            if (!each.returns) throw new GenerationError(`${rule.name}'s ${each.name} answers nothing, so it needs a return type.`)
            const parameters = each.parameters.map((parameter) => `${camel(parameter.name)}: ${model.coded(parameter)}`)
            const made = `${name}${pascal(each.name)}Handler`
            handler(
              made,
              comment(0, rule.definition ?? rule.purpose, rules(rule.specification), each.description) +
                `export class ${made} {\n${line(2, call('static handle', parameters.map((parameter) => `_${parameter}`)), `: ${model.coded(each.returns)} {`)}\n${NOT_WRITTEN(made)}  }\n}`,
              ['values'],
              [rule.logicalId],
            )
            return `${comment(2, each.description)}${line(2, call(`static ${camel(each.name)}`, parameters), `: ${model.coded(each.returns)} {`)}\n${line(4, 'return ', call(`${made}.handle`, each.parameters.map((parameter) => camel(parameter.name))))}\n  }\n`
          })
          return `${comment(0, ...about(rule))}export class ${name} {\n${members.join('\n')}}`
        })
        .join('\n\n'),
      ['values', ...classes.flatMap((rule) => (rule.kind === 'rule' ? rule.functions.map((each) => `handlers/${pascal(rule.name)}${pascal(each.name)}Handler`) : []))],
      classes.map(({ logicalId }) => logicalId),
    )

  return modules
}

/** A Domain Service's function. What it needs may be in another context, so its answer is always waited for. */
export function asked(model: Model, each: FunctionSpec, own = ''): Code {
  const parameters = each.parameters.map((parameter) => `${own}${camel(parameter.name)}: ${model.coded(parameter)}`)
  return [call(camel(each.name), parameters), `: Promise<${each.returns ? model.coded(each.returns) : 'void'}>`]
}

export function union(name: string, members: readonly string[]): string {
  if (!members.length) return `export type ${name} = never`
  const joined = `export type ${name} = ${members.join(' | ')}`
  return members.length <= 3 && joined.length <= 140 ? joined : `export type ${name} =\n${members.map((member) => `  | ${member}`).join('\n')}`
}

export function unique(owner: string, names: readonly string[]): void {
  const twice = names.find((name, at) => names.indexOf(name) !== at)
  if (twice) throw new GenerationError(`${owner} would have two members named ${twice}. Rename one of them.`)
}

/** A scenario as a sentence, for whoever writes the handler. */
export function told(model: Model, scenario: ScenarioSpec, field?: FieldSpec): string {
  const { spec } = model
  const names = new Map([...spec.events, ...spec.commands, ...spec.views].map((element) => [element.logicalId, spoken(element.name)]))
  const said = (items: readonly { element: LogicalId }[]) => items.map(({ element }) => names.get(element)).join(', ')
  const given = scenario.given.length ? `given ${said(scenario.given)}; then ` : 'given nothing; then '
  const shown = scenario.kind === 'view' && field ? scenario.then.values[field.id] : undefined
  const then =
    scenario.kind === 'view'
      ? `${shown === undefined ? (field && field.holds !== 'one' ? 'empty' : 'missing') : oneLine(flat(literal(shown)))}.`
      : scenario.then.outcome === 'events'
        ? `${said(scenario.then.events)}.`
        : scenario.then.outcome === 'ignored'
          ? 'ignored.'
          : `refused, "${oneLine(scenario.then.reason)}"`
  return `- ${oneLine(scenario.name) || 'A scenario'}: ${given}${then}`
}

/** Stored data as the model's types again. Only what has functions is made anew. */
export function revived(model: Model, fields: readonly FieldSpec[], self: { className?: string }): Code {
  const needs = (field: FieldSpec): boolean => {
    const type = model.typeOf(field.type)
    return !!type && type.kind !== 'enum' && (model.isClass(type) || type.fields.some(needs))
  }
  const made = (field: FieldSpec, code: string): Code => {
    if (!needs(field)) return code
    if (field.holds !== 'one') return [`${code}.map(`, each(field), ')']
    const value = one(field, code)
    return canBeMissing(field) ? [`${code} === undefined ? undefined : `, value] : value
  }
  const one = (field: FieldSpec, code: string): Code => {
    const type = model.typeOf(field.type)
    if (!type || type.kind === 'enum') return code
    if (model.isClass(type)) return call(`new ${pascal(type.name)}`, type.fields.map((inner) => made(inner, `${code}.${camel(inner.name)}`)))
    return structure(type.fields, code)
  }
  const each = (field: FieldSpec): Code => {
    const type = model.typeOf(field.type)
    if (type && type.kind !== 'enum' && model.isClass(type)) {
      const names = type.fields.map((inner) => camel(inner.name))
      return [`({ ${names.join(', ')} }) => `, call(`new ${pascal(type.name)}`, type.fields.map((inner) => made(inner, camel(inner.name))))]
    }
    return ['(item) => ', answered(one(field, 'item'))]
  }
  /** The rest is taken as it is, unless one that is made anew can be missing: then each is named, so that it is still type-checked. */
  const structure = (all: readonly FieldSpec[], code: string): Code => {
    const changed = all.filter(needs)
    const named = changed.some(canBeMissing)
    return object([
      ...(named ? [] : [`...${code}`]),
      ...(named ? all : changed).map((field) => {
        const name = camel(field.name)
        const from = `${code}.${name}`
        return canBeMissing(field) ? [`...(${from} !== undefined && `, object([[`${name}: `, one(field, from)]]), ')'] : [`${name}: `, made(field, from)]
      }),
    ])
  }
  if (self.className) return call(`new ${self.className}`, fields.map((field) => made(field, `data.${camel(field.name)}`)))
  return fields.some(needs) ? structure(fields, 'data') : 'data'
}

export const isStoredAsClass = (aggregate: AggregateSpec): boolean => aggregate.functions.length > 0

export const isDefined = <T>(value: T | undefined): value is T => value !== undefined
