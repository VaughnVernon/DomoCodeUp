import type { AggregateSpec, EventSpec, TypeRef, ViewSpec } from '../../specification/ContextSpecification'
import { GenerationError } from '../GeneratedFile'
import { canBeMissing, type Model } from './Model'
import { ports, reactions } from './application'
import { publishedEvents, allEvents } from './contracts'
import { NOT_WRITTEN, asked, isDefined, rules } from './domain'
import { Expressions } from './expressions'
import { call, comment, flat, line, type Code } from './layout'
import type { Module } from './modules'
import { camel, pascal, spoken } from './names'
import { eventRoot, feeding } from './views'

export function infrastructure(model: Model, headers: { generated: string; user: string }): Module[] {
  const { spec } = model
  const path = (name: string) => `src/${model.module}/${name}`
  const expressions = new Expressions(model)
  const modules: Module[] = []

  for (const service of spec.services) {
    const name = pascal(service.name)
    modules.push({
      path: path(`infrastructure/handlers/${name}Handler`),
      header: headers.user,
      owner: 'user',
      uses: ['model/services', 'model/values'].map(path),
      elements: [service.logicalId],
      body: `${comment(0, service.definition ?? service.purpose, rules(service.specification))}export class ${name}Handler implements ${name} {\n${service.functions
        .map((each) => `${comment(2, each.description)}${line(2, 'async ', asked(model, each, '_'), ' {')}\n${NOT_WRITTEN(`${name}Handler`)}  }\n`)
        .join('\n')}}`,
    })
  }

  for (const aggregate of spec.aggregates) {
    const names = model.names(aggregate)
    const services = model.servicesOf(aggregate)
    const identity = model.identityOf(aggregate)
    const variable = camel(aggregate.name)
    const type = model.nameOf(identity.type)
    const key = model.keyOf(identity.type, names.identity)
    const makes = model.commandsOf(aggregate).some(({ identifiedBy }) => !identifiedBy)
    const next = makes ? `\n  async ${names.next}(): Promise<${type}> {\n${line(4, 'return ', newIdentity(model, expressions, identity.type, aggregate))}\n  }\n` : ''
    modules.push({
      path: path(`infrastructure/${names.stored}`),
      header: headers.generated,
      uses: ['model/services', 'model/values', `model/${names.name}`, `model/${names.actor}`, `model/${names.repository}`].map(path),
      elements: [aggregate.logicalId],
      body: `/** ${spoken(names.service)} in a document store: in memory for the tests, PostgreSQL otherwise. */
export class ${names.stored} implements ${names.repository} {
  // One actor for each ${spoken(aggregate.name)} in this process, so that its Commands queue behind one another.
  private readonly active = new Map<string, ${names.name}>()

${line(2, call('constructor', ['private readonly store: DocumentStore', ...services.map(({ name }) => `private readonly ${camel(name)}: ${pascal(name)}`)]), ' {}')}
${next}
  async ${variable}Of(${names.identity}: ${type}): Promise<${names.name}> {
    const known = this.active.get(${key})
    if (known) return known
    const ${variable} = stage().actorFor<${names.name}>({
      type: () => '${names.name}',
      instantiator: () => ({ instantiate: () => new ${names.actor}(${[names.identity, 'this.store', ...services.map(({ name }) => `this.${camel(name)}`)].join(', ')}) }),
    })
    this.active.set(${key}, ${variable})
    return ${variable}
  }
}`,
    })
  }

  for (const view of spec.views) {
    const names = model.viewNames(view)
    const { events, type } = feeding(model, view)
    const identity = model.viewIdentity(view)
    const parameter = camel(identity.name)
    const keys = events.map((event) => ({ event, key: keyIn(model, expressions, view, event) }))
    const same = keys.every(({ key }) => key === keys[0]!.key)
    const keyFrom = `/** Which ${spoken(view.name)} an Event is about. */
function keyFrom(event: ${type}): string {
  switch (event.type) {
${keys.map(({ event, key }) => `    case '${pascal(event.name)}':\n      return ${key}\n`).join('')}  }
}

`
    modules.push({
      path: path(`infrastructure/${names.actor}`),
      header: headers.generated,
      uses: ['src/stored-state/DataOf', ...['model/events', 'model/revive', 'model/values', 'model/views'].map(path)],
      elements: [view.logicalId],
      body: `const TYPE = '${names.name}'

export interface ${names.projection} extends ActorProtocol, ${names.views} {
  when(event: ${type}): Promise<void>
}

${same ? '' : keyFrom}/** Keeps the ${spoken(view.name)}. As an actor it applies one Event at a time. */
export class ${names.actor} extends Actor implements ${names.projection} {
  constructor(private readonly store: DocumentStore) {
    super()
  }

  static start(store: DocumentStore): ${names.projection} {
    return stage().actorFor<${names.projection}>({
      type: () => '${names.projection}',
      instantiator: () => ({ instantiate: () => new ${names.actor}(store) }),
    })
  }

  async when(event: ${type}): Promise<void> {
    const key = ${same ? keys[0]!.key : 'keyFrom(event)'}
    const read = await this.store.read<DataOf<${names.name}>>(key, TYPE)
    const next = ${names.after}(read.state ? ${names.from}(read.state) : undefined, event)
    if (!next) throw new Error(\`\${event.type} arrived before anything that starts its ${spoken(view.name)}.\`)
    const written = await this.store.write(key, TYPE, next, Math.max(read.stateVersion, 0) + 1)
    if (!written.outcome.success) throw written.outcome.error
  }

  async viewOf(${parameter}: ${model.nameOf(identity.type)}): Promise<${names.name} | undefined> {
    const { state } = await this.store.read<DataOf<${names.name}>>(${model.keyOf(identity.type, parameter)}, TYPE)
    return state ? ${names.from}(state) : undefined
  }
}`,
    })
  }
  return [...modules, wiring(model, headers)]
}

/** A View is stored under one simple value, so an Event has to say which. */
function keyIn(model: Model, expressions: Expressions, view: ViewSpec, event: EventSpec): string {
  const identity = model.viewIdentity(view)
  const source = identity.mappedFrom?.find(({ element }) => element === event.logicalId)
  if (!source) throw new GenerationError(`${view.name}.${identity.name} says nothing about where it comes from in ${event.name}, so the View can't be found.`)
  const root = eventRoot(model, event)
  if ('path' in source) {
    const { code, missing } = expressions.mapped(identity, source, root)
    if (missing) throw new GenerationError(`${event.name} may come without its ${identity.name}, so ${view.name} can't be found.`)
    return model.keyOf(identity.type, flat(code))
  }
  const from = source.parts[0]!.from
  const field = root.fields.find(({ id }) => id === from[0])!
  const inner = from.length === 1 ? field : undefined
  const { code, missing } = expressions.mapped(field, { element: source.element, path: from }, root)
  if (missing || (inner && canBeMissing(inner))) throw new GenerationError(`${event.name} may come without its ${identity.name}, so ${view.name} can't be found.`)
  // The type at the end of the path decides whether it is text already.
  let type: TypeRef = field.type
  for (const step of from.slice(1)) type = model.fieldsOf(type).find(({ id }) => id === step)!.type
  return model.keyOf(type, flat(code))
}

function newIdentity(model: Model, expressions: Expressions, type: TypeRef, aggregate: AggregateSpec): Code {
  if (type.kind === 'element') return expressions.structure(type, (field) => ({ code: newIdentity(model, expressions, field.type, aggregate), missing: false }))
  if (!['Id', 'string'].includes(type.name)) throw new GenerationError(`${aggregate.name}'s identity is ${type.name}. A new one can only be made when it is an Id or a string.`)
  return 'randomUUID()'
}

/** The whole context, connected. */
function wiring(model: Model, headers: { generated: string }): Module {
  const { spec } = model
  const path = (name: string) => `src/${model.module}/${name}`
  const needed = ports(model)
  const services = model.inOrder(spec.services)
  const views = model.inOrder(spec.views)
  const own = model.inOrder(reactions(model))
  const publishes = publishedEvents(model).length > 0
  const event = allEvents(model)
  const only = (events: readonly EventSpec[], then: string) =>
    events.length === model.events.length
      ? `    (event) => ${then},\n`
      : `    async (event) => {\n${line(6, `if (${events.map(({ name }) => `event.type === '${pascal(name)}'`).join(' || ')}) await ${then}`)}\n    },\n`
  const handlers = [
    ...views.map((view) => only(feeding(model, view).events, `${model.viewNames(view).variable}.when(event)`)),
    publishes ? `    async (event) => {\n      const published = toPublished(event)\n      if (published) await ports.publisher.publish(published)\n    },\n` : undefined,
    ...own.flatMap((policy) =>
      model.events
        .filter(({ logicalId }) => policy.receives.includes(logicalId))
        .map((each) => only([each], `${camel(policy.name)}.when${policy.receives.length > 1 ? pascal(each.name) : ''}(event)`)),
    ),
  ].filter(isDefined)
  const servicesOf = (issues: readonly string[]) => [...new Set(issues.map((id) => camel(model.names(model.find(spec.aggregates, model.find(model.commands, id).aggregate)).service)))]
  const made = spec.aggregates.map((aggregate) => {
    const names = model.names(aggregate)
    const asks = ports(model, aggregate)
    const answers = views.filter((view) => model.isShown(view) && model.aggregateOf(view) === aggregate)
    return line(2, `const ${camel(names.service)} = `, call(`new ${names.service}`, [call(`new ${names.stored}`, ['ports.store', ...model.servicesOf(aggregate).map((service) => `ports.${camel(service.name)}`)]), ...asks.map((port) => `ports.${camel(port)}`), ...answers.map((view) => model.viewNames(view).variable), 'deliver']))
  })
  const name = camel(model.context)
  return {
    path: path(model.module),
    header: headers.generated,
    uses: [
      'contracts/Publisher',
      'infrastructure/published-language',
      'model/events',
      'model/services',
      'application/listeners',
      'application/policies',
      ...needed.map((port) => `application/handlers/${port}`),
      ...spec.aggregates.flatMap((aggregate) => [`application/${model.names(aggregate).service}`, `infrastructure/${model.names(aggregate).stored}`]),
      ...views.map((view) => `infrastructure/${model.viewNames(view).actor}`),
    ].map(path),
    elements: [spec.context.logicalId],
    body: `export interface ${model.context}Ports {
  readonly store: DocumentStore
${services.map((service) => `  readonly ${camel(service.name)}: ${pascal(service.name)}\n`).join('')}${needed.map((port) => `  readonly ${camel(port)}: ${port}\n`).join('')}${publishes ? '  readonly publisher: Publisher\n' : ''}  /** Told of an Event that was saved but that something here failed to handle. */
  readonly undelivered: (event: ${event}, error: unknown) => void
}

${comment(0, `${model.title}, connected to what it needs.`)}export function ${name}(ports: ${model.context}Ports) {
${views.map((view) => `  const ${model.viewNames(view).variable} = ${model.viewNames(view).actor}.start(ports.store)\n`).join('')}${views.length ? '\n' : ''}  const handlers: ((event: ${event}) => Promise<void>)[] = [
${handlers.join('')}  ]

  // In this process only: an Event is lost here if the process stops between the save and this. The store has it, saved
  // with the state. Delivering from there needs a reader that \`domo-tactical-storage\` does not have yet.
  const deliver = async (events: readonly ${event.includes('|') ? `(${event})` : event}[]) => {
    for (const event of events)
      for (const handle of handlers) await handle(event).catch((error: unknown) => ports.undelivered(event, error))
  }

${made.join('\n')}
${own.map((policy) => `${line(2, `const ${camel(policy.name)} = `, call(`new ${pascal(policy.name)}`, servicesOf(policy.issues)))}\n`).join('')}  return {
${spec.aggregates.map((aggregate) => `    ${camel(model.names(aggregate).service)},\n`).join('')}${
      model.automations.length
        ? `    listeners: {\n${model.automations.map((each) => `${line(6, `${camel(each.name.replace(/(?<=.)Listener$/, ''))}: `, call(`new ${pascal(each.name)}`, servicesOf(each.issues)))},\n`).join('')}    },\n`
        : ''
    }  }
}`,
  }
}
