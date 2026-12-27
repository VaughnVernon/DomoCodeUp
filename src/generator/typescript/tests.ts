import type {
  AggregateSpec,
  CommandSpec,
  EventSpec,
  Example,
  FieldPath,
  FieldSource,
  FieldSpec,
  Json,
  MemberId,
  ScenarioSpec,
  TypeRef,
  ViewSpec,
} from '../../specification/ContextSpecification'
import { GenerationError } from '../GeneratedFile'
import { type Model, canBeMissing, envelopeOf, isOptional } from './Model'
import { NOT_WRITTEN, asked, isDefined, unique } from './domain'
import { Expressions, inOrder } from './expressions'
import { array, call, entry, line, object, oneLine, quoted, type Code } from './layout'
import type { Module } from './modules'
import { camel, kebab, pascal, spoken } from './names'
import { feeding } from './views'

type CommandScenario = Extract<ScenarioSpec, { kind: 'command' }>
type ViewScenario = Extract<ScenarioSpec, { kind: 'view' }>
type Values = { readonly [fieldId: MemberId]: Json }

/** The scenarios as tests, and the check that the layers and the contexts keep to themselves. */
export function tests(model: Model, headers: { test: string; user: string }): Module[] {
  const { spec } = model
  const source = (name: string) => `src/${model.module}/${name}`
  const path = (name: string) => `tests/${model.module}/${name}`
  const expressions = new Expressions(model)
  const scenarios = spec.threads.flatMap((thread) => thread.scenarios)
  const commandScenarios = scenarios.filter((scenario): scenario is CommandScenario => scenario.kind === 'command')
  const viewScenarios = scenarios.filter((scenario): scenario is ViewScenario => scenario.kind === 'view')
  const modules: Module[] = [boundaries(model, headers)]
  if (!scenarios.length) return modules

  /* The example values that are used by name */

  const messages = new Map<string, { name: string; code: () => Code }>()
  const taken = new Set([...model.commands, ...model.events].map(({ name }) => camel(name)))
  for (const reserved of ['given', 'when', 'after', 'thenEmitted', 'thenIgnored', 'thenRefused']) taken.add(reserved)
  const shared: { name: string; key: string; code: Code; type: string | undefined }[] = []

  const keyOf = (type: TypeRef, holds: FieldSpec['holds'], value: Json) => `${JSON.stringify(type)} ${holds} ${canonical(value)}`
  const isShared = (field: FieldSpec, value: Json) => {
    const type = model.typeOf(field.type)
    return !!type && type.kind !== 'enum' && !(Array.isArray(value) && !value.length)
  }
  /** The type of a constant, where TypeScript would not work out the right one: for a list, and for an Enum's value. */
  const declared = (field: FieldSpec): string | undefined => {
    const hasEnum = ({ type }: FieldSpec): boolean => model.typeOf(type)?.kind === 'enum' || (!model.isClass(model.typeOf(type)) && model.fieldsOf(type).some(hasEnum))
    return field.holds !== 'one' || hasEnum(field) ? model.coded(field) : undefined
  }
  const share = (fields: readonly FieldSpec[], values: Values) => {
    for (const field of fields) {
      const value = values[field.id]
      if (value === undefined || !isShared(field, value)) continue
      const name = camel(field.name)
      const key = keyOf(field.type, field.holds, value)
      if (taken.has(name) || shared.some((each) => each.key === key)) continue
      taken.add(name)
      shared.push({ name, key, code: expressions.literal(value, field), type: declared(field) })
    }
  }
  const valueOf = (field: FieldSpec, value: Json): Code => (isShared(field, value) ? shared.find(({ key }) => key === keyOf(field.type, field.holds, value))?.name : undefined) ?? expressions.literal(value, field)

  const valuesFor = (field: FieldSpec, values: Values): Code | undefined => {
    const value = values[field.id]
    if (value !== undefined) return valueOf(field, value)
    return isOptional(field) || field.defaultValue !== undefined ? undefined : valueOf(field, expressions.sample(field))
  }
  const commandCode = (command: CommandSpec, values: Values): Code => {
    const usual = usualCommand(command)
    if (usual && canonical(usual) === canonical(values)) return camel(command.name)
    return newCommand(command, values)
  }
  const newCommand = (command: CommandSpec, values: Values) => call(`new ${pascal(command.name)}`, inOrder(command.fields.map((field) => valuesFor(field, values))))
  const given = (event: EventSpec) => event.fields.filter((field) => envelopeOf(field) === undefined)
  const eventCode = (event: EventSpec, values: Values): Code => {
    const usual = usualEvent(event)
    if (usual && canonical(own(event, usual)) === canonical(own(event, values))) return camel(event.name)
    return newEvent(event, values)
  }
  const newEvent = (event: EventSpec, values: Values) => call(`new ${pascal(event.name)}`, inOrder(given(event).map((field) => valuesFor(field, values))))
  /** Without what an Event's class fills in by itself, and with an Optional List that is empty as if it were left out. */
  const own = (event: EventSpec, values: Values): Values =>
    Object.fromEntries(given(event).flatMap((field) => { const value = values[field.id]; return value === undefined || (isOptional(field) && Array.isArray(value) && !value.length) ? [] : [[field.id, value]] }))

  /** A Command as its first scenario that succeeds has it, or else as its first has it. */
  const usualCommand = (command: CommandSpec): Values | undefined => {
    const of = commandScenarios.filter((scenario) => scenario.when.element === command.logicalId)
    return (of.find((scenario) => scenario.then.outcome === 'events') ?? of[0])?.when.values
  }
  const usualEvent = (event: EventSpec): Values | undefined =>
    [...commandScenarios.flatMap((scenario) => (scenario.then.outcome === 'events' ? scenario.then.events : [])), ...scenarios.flatMap((scenario) => scenario.given)].find(
      ({ element }) => element === event.logicalId,
    )?.values

  /**
   * The Command that leads to a Given Event, since an Aggregate that stores its state can't replay Events: from the
   * scenario that emits just that, or else the usual Command, with what the Event says of it.
   */
  const leading = ({ element, values }: Example): { command: CommandSpec; values: Values } => {
    const event = model.find(model.events, element)
    const emitting = commandScenarios.filter((scenario) => scenario.then.outcome === 'events' && scenario.then.events.some((each) => each.element === element))
    const same = emitting.find(
      (scenario) => scenario.then.outcome === 'events' && scenario.then.events.some((each) => each.element === element && canonical(own(event, each.values)) === canonical(own(event, values))),
    )
    if (same) return { command: model.find(model.commands, same.when.element), values: same.when.values }
    const command = model.commands.find(({ emits }) => emits.includes(element))
    if (!command) throw new GenerationError(`A scenario starts from ${event.name}, and no Command emits it.`)
    const usual = emitting.find((scenario) => scenario.when.element === command.logicalId)?.when.values ?? usualCommand(command) ?? {}
    const known: Record<string, Json> = { ...usual }
    for (const field of given(event)) {
      const from = field.mappedFrom?.find((each) => each.element === command.logicalId)
      const value = values[field.id]
      if (!from) continue
      if (value === undefined) {
        if (isOptional(field) && 'path' in from && from.path.length === 1) delete known[from.path[0]!]
      } else back(command, known, from, value)
    }
    return { command, values: known }
  }
  /** Puts a value where it was mapped from, when that is one place. */
  const back = (command: CommandSpec, known: Record<string, Json>, from: FieldSource, value: Json) => {
    if (!('path' in from)) return
    const field = command.fields.find(({ id }) => id === from.path[0])!
    const into = (type: TypeRef, holds: FieldSpec['holds'], path: FieldPath, before: Json | undefined): Json | undefined => {
      if (!path.length) return value
      const inner = model.fieldsOf(type).find(({ id }) => id === path[0])
      if (holds !== 'one' || !inner) return before
      const object = (before ?? {}) as { readonly [name: string]: Json }
      const made = into(inner.type, inner.holds, path.slice(1), object[inner.name])
      return made === undefined ? before : { ...object, [inner.name]: made }
    }
    const made = into(field.type, field.holds, from.path.slice(1), known[field.id])
    if (made !== undefined) known[field.id] = made
  }

  /* Which of them there are */

  for (const command of model.commands) {
    const values = usualCommand(command)
    if (!values) continue
    if (command.identifiedBy) share([command.fields.find(({ id }) => id === command.identifiedBy)!], values)
    share(command.fields, values)
    messages.set(command.logicalId, { name: camel(command.name), code: () => newCommand(command, values) })
  }
  const inViews = new Set(viewScenarios.flatMap((scenario) => scenario.given.map(({ element }) => element)))
  for (const event of model.events) {
    const values = usualEvent(event)
    if (!values || !inViews.has(event.logicalId)) continue
    share(event.fields, values)
    messages.set(event.logicalId, { name: camel(event.name), code: () => newEvent(event, values) })
  }
  const identities = new Map<string, Code>()
  for (const aggregate of spec.aggregates) {
    const field = model.identityOf(aggregate)
    const found = identityExample(model, aggregate, commandScenarios)
    const value = found ?? expressions.sample(field)
    const name = camel(field.name)
    const known = shared.find(({ key }) => key === keyOf(field.type, field.holds, value))
    if (known) identities.set(aggregate.logicalId, known.name)
    else if (taken.has(name)) identities.set(aggregate.logicalId, expressions.literal(value, field))
    else {
      taken.add(name)
      shared.unshift({ name, key: keyOf(field.type, field.holds, value), code: expressions.literal(value, field), type: declared(field) })
      identities.set(aggregate.logicalId, name)
    }
  }
  const constants = shared.map(({ name, code, type }) => line(0, `export const ${name}${type ? `: ${type}` : ''} = `, code))
  modules.push({
    path: path('examples'),
    header: headers.test,
    uses: ['model/commands', 'model/events', 'model/values'].map(source),
    body: [`// The example values of the Event Model.\n${constants.join('\n')}`, [...messages.values()].map(({ name, code }) => line(0, `export const ${name} = `, code())).join('\n')].filter(Boolean).join('\n\n'),
  })

  /* What stands in for each Domain Service: only whoever knows the examples can say what it answers */

  for (const service of spec.services) {
    const name = `${pascal(service.name)}StandIn`
    if (!commandScenarios.some(({ when }) => service.commands.includes(when.element))) continue
    modules.push({
      path: path(`handlers/${name}`),
      header: headers.user,
      owner: 'user',
      uses: ['model/services', 'model/values'].map(source),
      elements: [service.logicalId],
      body: `/** What ${spoken(service.name)} answers in the tests. The Event Model's scenarios don't say, so give the answers that they need. */
export class ${name} implements ${pascal(service.name)} {\n${service.functions.map((each) => `${line(2, 'async ', asked(model, each, '_'), ' {')}\n${NOT_WRITTEN(name)}  }\n`).join('\n')}}`,
    })
  }

  /* A file of steps for each Aggregate */

  for (const aggregate of spec.aggregates) {
    const commands = model.commandsOf(aggregate).filter((command) => messages.has(command.logicalId) || model.eventsOf(aggregate).some((event) => command.emits.includes(event.logicalId)))
    if (!commandScenarios.some((scenario) => commands.some((command) => command.logicalId === scenario.when.element))) continue
    modules.push(steps(model, aggregate, commands, identities.get(aggregate.logicalId)!, path, source, headers))
  }

  /* A test file for each Thread with a Command */

  const files = new Map<string, { title: string; uses: Set<string>; parts: string[]; intro?: string }>()
  const fileFor = (title: string, name: string) => {
    const file = files.get(name) ?? { title, uses: new Set<string>(), parts: [] as string[] }
    files.set(name, file)
    return file
  }
  for (const thread of spec.threads)
    for (const scenario of thread.scenarios) {
      if (scenario.kind !== 'command') continue
      const command = model.find(model.commands, scenario.when.element)
      const aggregate = model.find(spec.aggregates, command.aggregate)
      const file = fileFor(oneLine(thread.name), kebab(thread.name))
      file.uses.add(path(`${kebab(aggregate.name)}-steps`))
      if ([...file.uses].filter((use) => use.endsWith('-steps')).length > 1) throw new GenerationError(`${thread.name} has scenarios for more than one Aggregate, which can't be generated yet.`)
      const before = scenario.given.map((each) => {
        const event = model.find(model.events, each.element)
        if (event.aggregate !== aggregate.logicalId) throw new GenerationError(`"${scenario.name}" starts from ${event.name}, which is another Aggregate's, and that can't be generated yet.`)
        const from = leading(each)
        const code = commandCode(from.command, from.values)
        return code === camel(from.command.name) && usualLeads(model, from.command, event) ? quoted(pascal(event.name)) : array([quoted(pascal(event.name)), code])
      })
      const lines = [...(before.length ? [line(4, 'await ', call('given', before))] : []), line(4, 'await ', call('when', [commandCode(command, scenario.when.values)]))]
      if (scenario.then.outcome === 'ignored') lines.push('    await thenIgnored()')
      else if (scenario.then.outcome === 'refused') lines.push(line(4, 'await ', call('thenRefused', [quoted(scenario.then.reason)])))
      else
        lines.push(
          line(
            4,
            'await ',
            call(
              'thenEmitted',
              scenario.then.events.map(({ element, values }) => {
                const event = model.find(model.events, element)
                return object([
                  `type: ${quoted(pascal(event.name))}`,
                  ...given(event).flatMap((field) => {
                    const value = values[field.id] ?? (isOptional(field) && field.holds !== 'one' ? [] : undefined)
                    return value === undefined ? [] : [entry(model.sourced(field, 'event'), valueOf(field, value))]
                  }),
                ])
              }),
            ),
          ),
        )
      file.parts.push(`  it(${quoted(oneLine(scenario.name))}, async () => {\n${lines.join('\n')}\n  })`)
    }
  for (const [name, { title, uses, parts }] of files)
    modules.push({
      path: path(`${name}.test`),
      header: headers.test,
      uses: [path('examples'), ...uses, ...['model/commands', 'model/values'].map(source)],
      body: `describe(${quoted(title)}, () => {\n${parts.join('\n\n')}\n})`,
    })

  /* A test file for each View, whichever Threads show it */

  for (const view of model.inOrder(spec.views)) {
    const own = viewScenarios.filter((scenario) => scenario.then.element === view.logicalId)
    if (!own.length) continue
    const names = model.viewNames(view)
    const { type } = feeding(model, view)
    const name = kebab(names.query)
    if (files.has(name)) throw new GenerationError(`A Thread and the tests of ${view.name} would both be ${name}.test.ts. Rename the Thread.`)
    const parts = own.map((scenario) => {
      const events = scenario.given.map(({ element, values }) => eventCode(model.find(model.events, element), values))
      return `  it(${quoted(oneLine(scenario.name))}, () => {\n${line(4, 'expect(', call('after', events), ').toEqual(', expected(view, scenario), ')')}\n  })`
    })
    modules.push({
      path: path(`${name}.test`),
      header: headers.test,
      uses: [path('examples'), ...(type === names.event ? [source('model/views')] : []), ...['model/events', 'model/values', 'model/views'].map(source)].filter((use, at, all) => all.indexOf(use) === at),
      elements: [view.logicalId],
      body: `${line(0, `const after = (...events: ${type}[]) => events.reduce<${names.name} | undefined>(${names.after}, undefined)`)}

// Every Field of the View: one that an example leaves out is missing, empty, or any value of its type.
describe(${quoted(spoken(pascal(names.query)))}, () => {\n${parts.join('\n\n')}\n})`,
    })
  }
  return modules

  function expected(view: ViewSpec, scenario: ViewScenario): Code {
    return object(
      view.fields.flatMap((field) => {
        const value = scenario.then.values[field.id]
        const name = camel(field.name)
        // Such as the time, which the Event's class fills in, so no example can say what it will be.
        const filled = field.mappedFrom?.some(
          (from) =>
            'path' in from &&
            scenario.given.some(({ element }) => element === from.element) &&
            model.events.some((event) => event.logicalId === from.element && event.fields.some((each) => each.id === from.path[0] && envelopeOf(each))),
        )
        if (value !== undefined && !filled) return [entry(name, valueOf(field, value))]
        if (canBeMissing(field) && !filled) return []
        if (isOptional(field) && !filled) return [`${name}: []`]
        return [`${name}: expect.any(${field.holds !== 'one' ? 'Array' : ({ number: 'Number', boolean: 'Boolean', string: 'String', Id: 'String', Timestamp: 'String' }[model.nameOf(field.type)] ?? (model.typeOf(field.type)?.kind === 'enum' ? 'String' : 'Object'))})`]
      }),
    )
  }
}

/** Whether `given('Event')` finds this Command by itself: it is the first that leads to the Event. */
const usualLeads = (model: Model, command: CommandSpec, event: EventSpec): boolean => leader(model, event) === command
const leader = (model: Model, event: EventSpec): CommandSpec | undefined =>
  model.commands.find((command) => {
    if (!command.emits.includes(event.logicalId)) return false
    // Of the ways a Command can turn out, its usual example leads to the first that a scenario shows.
    const shown = model.spec.threads.flatMap((thread) => thread.scenarios).flatMap((scenario) => (scenario.kind === 'command' && scenario.when.element === command.logicalId && scenario.then.outcome === 'events' ? [scenario.then.events] : []))[0]
    return command.emits.length === 1 || !shown || shown.some(({ element }) => element === event.logicalId)
  })

/** The identity that the scenarios use: a Command's, or what an Event says of it. */
function identityExample(model: Model, aggregate: AggregateSpec, scenarios: readonly CommandScenario[]): Json | undefined {
  for (const { when } of scenarios) {
    const command = model.commands.find(({ logicalId }) => logicalId === when.element)
    const value = command?.aggregate === aggregate.logicalId && command.identifiedBy ? when.values[command.identifiedBy] : undefined
    if (value !== undefined) return value
  }
  for (const { then } of scenarios)
    for (const { element, values } of then.outcome === 'events' ? then.events : [])
      for (const field of model.events.find(({ logicalId }) => logicalId === element)?.fields ?? []) {
        const from = field.mappedFrom?.find((each) => each.element === aggregate.logicalId)
        const value = values[field.id]
        if (!from || !('path' in from) || from.path[0] !== aggregate.identity || value === undefined) continue
        const inner = model.fieldsOf(model.identityOf(aggregate).type).find(({ id }) => id === from.path[1])
        if (from.path.length === 1) return value
        if (from.path.length === 2 && inner) return { [inner.name]: value }
      }
  return undefined
}

const canonical = (value: Json | Values): string =>
  JSON.stringify(value, (_key, inner: unknown) =>
    inner && typeof inner === 'object' && !Array.isArray(inner) ? Object.fromEntries(Object.entries(inner).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : inner,
  )

function steps(
  model: Model,
  aggregate: AggregateSpec,
  commands: readonly CommandSpec[],
  identity: Code,
  path: (name: string) => string,
  source: (name: string) => string,
  headers: { test: string },
): Module {
  const names = model.names(aggregate)
  const variable = camel(aggregate.name)
  const examples = new Set(model.spec.threads.flatMap((thread) => thread.scenarios).filter((scenario) => scenario.kind === 'command').map(({ when }) => when.element))
  const events = model.eventsOf(aggregate).flatMap((event) => {
    const command = leader(model, event)
    return command && examples.has(command.logicalId) ? [{ event, command }] : []
  })
  unique(`The steps of ${aggregate.name}`, events.map(({ event }) => pascal(event.name)))
  const type = model.nameOf(model.identityOf(aggregate).type)
  const standIns = model.servicesOf(aggregate).map((service) => `${pascal(service.name)}StandIn`)
  const about = commands.map((command) => ({ command, field: command.identifiedBy && model.sourced(command.fields.find(({ id }) => id === command.identifiedBy)!, 'command') }))
  const fields = [...new Set(about.map(({ field }) => field).filter(isDefined))]
  const makers = about.filter(({ field }) => !field).map(({ command }) => pascal(command.name))
  const [last] = fields
  const identified =
    fields.length === 1
      ? makers.length
        ? `${makers.map((name) => `command instanceof ${name}`).join(' || ')} ? ${typeof identity === 'string' ? identity : 'made'} : command.${last}`
        : `command.${last}`
      : undefined
  if (identified === undefined && fields.length > 1) throw new GenerationError(`${aggregate.name}'s Commands name its identity differently: ${fields.join(', ')}. Give the Field one name.`)
  const made = typeof identity === 'string' ? identity : 'made'
  const members = commands.map((command) => pascal(command.name))
  const tellings = commands.map((command, at) => {
    const told = `return (await ${variable}Of(command)).${model.methodOf(command)}(command)`
    return at === commands.length - 1 ? `  ${told}\n` : `  if (command instanceof ${pascal(command.name)}) ${told}\n`
  })
  return {
    path: path(`${kebab(aggregate.name)}-steps`),
    header: headers.test,
    uses: [path('examples'), ...standIns.map((name) => path(`handlers/${name}`)), ...['model/commands', 'model/events', `model/${names.name}`, 'model/values', `infrastructure/${names.stored}`].map(source)],
    elements: [aggregate.logicalId],
    body: `${line(0, `type AnyCommand = ${members.join(' | ')}`)}
${typeof identity === 'string' ? '' : `\n${line(0, `const made: ${type} = `, identity)}\n`}
/** The Command that leads to each Given Event: an Aggregate that stores its state cannot replay Events. */
const leadingTo = {
${events.map(({ event, command }) => `  ${pascal(event.name)}: ${camel(command.name)},\n`).join('')}}

let documents: DocumentStore & { getSources(id: string): Promise<DomainEvent[]> }
let repository: ${names.stored}
let about: ${type}
let decision: ${names.decision}
let before: { state: ${names.state} | null; events: number }

beforeEach(() => {
  documents = stage().actorFor({
    type: () => 'DocumentStore',
    instantiator: () => ({ instantiate: () => new InMemoryDocumentStore() }),
  })
${line(2, 'repository = ', call(`new ${names.stored}`, ['documents', ...standIns.map((name) => `new ${name}()`)]))}
})

// Once for the file: a stage that has been closed no longer supervises.
afterAll(() => stage().close())

const identityIn = (${identified ? '' : '_'}command: AnyCommand): ${type} => ${identified ?? made}
const ${variable}Of = (command: AnyCommand): Promise<${names.name}> => repository.${variable}Of(identityIn(command))

const tell = async (command: AnyCommand): Promise<${names.decision}> => {
${tellings.join('')}}

const saved = async () => ({
  state: (await documents.read<${names.state}>(${model.keyOf(model.identityOf(aggregate).type, 'about')}, '${names.name}')).state,
  events: (await documents.getSources(${model.keyOf(model.identityOf(aggregate).type, 'about')})).length,
})

/** Each Given Event by name, or with the Command that leads to it when its values are not the usual ones. */
export async function given(...events: (keyof typeof leadingTo | [event: ${names.event}['type'], from: AnyCommand])[]): Promise<void> {
  for (const each of events) {
    const [event, from] = typeof each === 'string' ? [each, leadingTo[each]] : each
    const led = await tell(from)
    expect(led.isSuccess() && led.value.map(({ type }) => type), \`Given \${event}\`).toContain(event)
  }
}

export async function when(command: AnyCommand): Promise<void> {
  about = identityIn(command)
  before = await saved()
  decision = await tell(command)
}

/** The Events emitted, which were also saved with the state. */
export async function thenEmitted(...expected: (Partial<${names.event}> & Pick<${names.event}, 'type'>)[]): Promise<void> {
  if (decision.isFailure()) throw new Error(\`Refused: \${decision.error.reason}\`)
  expect(decision.value).toHaveLength(expected.length)
  expect(decision.value).toMatchObject(expected)
  expect((await documents.getSources(${model.keyOf(model.identityOf(aggregate).type, 'about')})).slice(before.events)).toEqual(decision.value)
}

export async function thenRefused(reason: string): Promise<void> {
  expect(decision.isFailure() && decision.error.reason).toBe(reason)
  expect(await saved()).toEqual(before)
}

/** Nothing emitted, nothing changed, and no error. */
export async function thenIgnored(): Promise<void> {
  expect(decision.isSuccess() && decision.value).toEqual([])
  expect(await saved()).toEqual(before)
}`,
  }
}

function boundaries(model: Model, headers: { test: string }): Module {
  return {
    path: `tests/${model.module}/boundaries.test`,
    header: headers.test,
    uses: [],
    body: `const SRC = join(import.meta.dirname, '../../src')
const files = (readdirSync(SRC, { recursive: true }) as string[])
  .map((file) => file.replaceAll('\\\\', '/'))
  .filter((file) => file.endsWith('.ts') && file.startsWith('${model.module}/'))
const imports = (file: string) =>
  [...readFileSync(join(SRC, file), 'utf8').matchAll(/(?:from|import|import\\() ?'(\\.[^']+)'/g)].map((found) =>
    relative(SRC, join(SRC, dirname(file), found[1]!)).replaceAll('\\\\', '/'),
  )

describe('Boundaries', () => {
  it('keeps ${model.title} to its own code', () => {
    for (const file of files) for (const imported of imports(file)) expect(imported, file).toMatch(/^(${model.module}|stored-state)\\//)
  })

  it('keeps the model free of infrastructure, the application, and the contracts', () => {
    for (const file of files.filter((file) => file.startsWith('${model.module}/model/')))
      for (const imported of imports(file)) expect(imported, file).not.toMatch(/^${model.module}\\/(infrastructure|application|contracts)\\//)
  })
})`,
  }
}
