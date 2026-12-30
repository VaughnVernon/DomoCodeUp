import type { AggregateSpec, AutomationSpec, CommandSpec, FieldSource, FieldSpec, LogicalId, PolicySpec, ScreenSpec, ViewSpec } from '../../specification/ContextSpecification'
import { GenerationError } from '../GeneratedFile'
import { canBeMissing, isOptional, type Model } from './Model'
import { NOT_WRITTEN, about, rules } from './domain'
import { Expressions, givable, inOrder, leftOut, rootOf, type Root } from './expressions'
import { call, comment, line, oneLine, type Code } from './layout'
import type { Module } from './modules'
import { camel, pascal, spoken } from './names'

type Reaction = Extract<PolicySpec, { kind: 'reaction' }>
type Receiver = AutomationSpec | Reaction

/** How a Command is asked for: which of its Fields come from the session, and which something else has to supply. */
export interface Asked {
  readonly session: readonly FieldSpec[]
  /** Fields that a screen gives only in part. The rest is loaded, such as from another context. */
  readonly loaded: readonly FieldSpec[]
  readonly port: string | undefined
}

export function asked(model: Model, command: CommandSpec): Asked {
  const loaded = command.fields.filter((field) => field.origin?.kind === 'loaded')
  const notes = [...new Set(loaded.flatMap((field) => (field.origin?.note ? [field.origin.note.trim()] : [])))]
  const from = notes.map((note) => model.spec.otherContexts.find(({ name }) => name === note)).filter((context) => context !== undefined)
  if (from.length > 1) throw new GenerationError(`${command.name} is loaded from more than one other context, which can't be generated yet.`)
  return { session: command.fields.filter((field) => isFromSession(model, command, field)), loaded, port: from[0] && pascal(from[0].name) }
}

/** The Command says so itself, or it is mapped from what a screen has from the session. A browser is never asked for such a Field. */
function isFromSession(model: Model, command: CommandSpec, field: FieldSpec): boolean {
  if (field.origin?.kind === 'session') return true
  if (field.origin?.kind === 'loaded') return false
  const given = screensOf(model, command).flatMap((screen) =>
    (field.mappedFrom ?? [])
      .filter(({ element }) => element === screen.logicalId)
      .flatMap((source) => ('path' in source ? [source.path[0]] : source.parts.map(({ from }) => from[0])))
      .map((id) => screen.fields.find((each) => each.id === id)?.origin?.kind === 'session'),
  )
  if (!given.includes(true)) return false
  if (given.includes(false)) throw new GenerationError(`${command.name}.${field.name} comes partly from the session and partly from what a person enters, which can't be generated yet.`)
  return true
}

/** What comes from the session when a person asks, and that this receiver has no value for. */
const unasked = (session: readonly FieldSpec[], receiver: Receiver): FieldSpec[] =>
  session.filter((field) => !field.mappedFrom?.some(({ element }) => element === receiver.logicalId))

const screensOf = (model: Model, command: CommandSpec): ScreenSpec[] => model.spec.screens.filter(({ issues }) => issues.includes(command.logicalId))
export const reactions = (model: Model): Reaction[] => model.spec.policies.filter((policy): policy is Reaction => policy.kind === 'reaction')
/** What is asked of other contexts, by all of this one or by one Aggregate's Commands. */
export const ports = (model: Model, aggregate?: AggregateSpec): string[] =>
  [...new Set((aggregate ? model.commandsOf(aggregate) : model.commands).flatMap((command) => asked(model, command).port ?? []))].sort()

export function application(model: Model, headers: { generated: string; user: string }): Module[] {
  const { spec } = model
  const path = (name: string) => `src/${model.module}/${name}`
  const inner = ['model/commands', 'model/events', 'model/values', 'model/views', 'model/result', 'model/policies', 'contracts/consumed-events'].map(path)
  const expressions = new Expressions(model)
  const making = new Expressions(model, true)
  const modules: Module[] = []
  const requests: string[] = []
  const handler = (name: string, body: string, uses: string[], elements: LogicalId[]) =>
    modules.push({ path: path(`application/handlers/${name}`), header: headers.user, body, uses, elements, owner: 'user' })

  for (const port of ports(model))
    handler(port, `/** What ${model.title} asks of the ${spoken(port)}, in ${model.title}'s own language. Only you can say, since its Domo models don't. */\nexport interface ${port} {}`, [path('model/values')], [])

  for (const aggregate of spec.aggregates) {
    const names = model.names(aggregate)
    const variable = camel(aggregate.name)
    const type = model.nameOf(model.identityOf(aggregate).type)
    const commands = model.commandsOf(aggregate)
    const views = model.inOrder(spec.views).filter((view) => model.isShown(view) && model.aggregateOf(view) === aggregate)
    const needed = ports(model, aggregate)
    const uses = [...inner, path(`model/${names.name}`), path(`model/${names.repository}`), path('application/requests')]
    const methods: string[] = []

    const sent = (command: CommandSpec, made: Code): string => {
      const told = `(${variable}) => ${variable}.${model.methodOf(command)}(command)`
      if (command.identifiedBy) {
        const identity = model.sourced(command.fields.find(({ id }) => id === command.identifiedBy)!, 'command')
        const send = `    return this.tell(command.${identity}, ${told})\n`
        return made ? `${line(4, 'const command = ', made)}\n${send}` : send
      }
      return `${made ? `${line(4, 'const command = ', made)}\n` : ''}    const ${names.identity} = await this.repository.${names.next}()
    const decision = await this.tell(${names.identity}, ${told})
    return decision.isFailure() ? Outcome.failure(decision.error) : Outcome.success(${command.emits.length > 1 ? `{ ${names.identity}, events: decision.value }` : names.identity})\n`
    }
    const answer = (command: CommandSpec) => answerOf(model, command)
    const starts = (command: CommandSpec) => (command.identifiedBy ? '' : 'async ')

    for (const command of commands) {
      const method = model.methodOf(command)
      const { session, loaded, port } = asked(model, command)
      const others = command.fields.filter((field) => !session.includes(field))
      const parameter = (field: FieldSpec) => `${camel(field.name)}: ${model.coded(field)}${canBeMissing(field) ? ' | undefined' : ''}`
      const own = (field: FieldSpec) => `${camel(field.name)}: ${model.coded(field)}`
      const make = (value: (field: FieldSpec) => Code | undefined) => call(`new ${pascal(command.name)}`, inOrder(command.fields, value))
      const fromSession = session.length ? `${listedCode(session)} ${session.length === 1 ? 'comes' : 'come'} from the session, not from the request.` : undefined

      if (loaded.length) {
        const name = `${pascal(command.name)}RequestHandler`
        requests.push(requestOf(model, command, session))
        uses.push(path(`application/handlers/${name}`), ...(port ? [path(`application/handlers/${port}`)] : []))
        const given = [...session.map((field) => camel(field.name)), 'request', ...(port ? [`this.${camel(port)}`] : [])]
        methods.push(
          `${comment(2, fromSession)}${line(2, call(`async ${method}`, [...session.map(own), `request: ${pascal(command.name)}Request`]), `: ${answer(command)} {`)}
${line(4, 'const made = await ', call(`${name}.handle`, given))}
    if (made.isFailure()) return Outcome.failure(made.error)
    const command = made.value\n${sent(command, '')}  }`,
        )
        handler(
          name,
          comment(
            0,
            `Makes the Command from the request, with what the request can't be trusted to say: ${listedCode(loaded)}${port ? `, from the ${spoken(port)}` : ''}.`,
            ...loaded.map((field) => field.description),
          ) +
            `export class ${name} {\n${line(2, call('static async handle', [...session.map((field) => `_${own(field)}`), `_request: ${pascal(command.name)}Request`, ...(port ? [`_${camel(port)}: ${port}`] : [])]), `: Promise<Outcome<Rejection, ${pascal(command.name)}>> {`)}\n${NOT_WRITTEN(name)}  }\n}`,
          [path('model/commands'), path('model/result'), path('model/values'), path('application/requests'), ...(port ? [path(`application/handlers/${port}`)] : [])],
          [command.logicalId],
        )
      } else if (others.some((field) => screenSource(model, command, field) && givable(model, field.type))) {
        if (!session.length && receipts(model, command).length)
          throw new GenerationError(`${command.name} comes both from a screen, which can't give all of it, and from a listener or a Policy. That can't be generated yet.`)
        requests.push(requestOf(model, command, session))
        const root = rootOf('the request', command.fields, (field) => `request.${camel(field.name)}`)
        const made = make((field) => {
          if (session.includes(field)) return camel(field.name)
          const paths = screenSource(model, command, field) && givable(model, field.type)
          return paths ? making.mapped(field, { element: command.logicalId, parts: paths.map((to) => ({ to, from: [field.id, ...to] })) }, root).code : `request.${camel(field.name)}`
        })
        methods.push(`${comment(2, fromSession)}${line(2, call(`${starts(command)}${method}`, [...session.map(own), `request: ${pascal(command.name)}Request`]), `: ${answer(command)} {`)}\n${sent(command, made)}  }`)
      } else if (session.length) {
        const users = [...new Set(screensOf(model, command).flatMap(({ usedBy }) => usedBy))].map(oneLine)
        methods.push(
          `${comment(2, [users.length ? `For the ${users.join(' or ')}.` : '', fromSession].filter(Boolean).join(' '))}${line(2, call(`${starts(command)}${method}`, [...session.map(own), ...others.map(parameter)]), `: ${answer(command)} {`)}\n${sent(command, make((field) => camel(field.name)))}  }`,
        )
      } else methods.push(`${line(2, `${starts(command)}${method}(command: ${pascal(command.name)}): ${answer(command)} {`)}\n${sent(command, '')}  }`)

      // What something other than a person asks has no session to take a person from.
      if (session.length)
        for (const { event, receiver } of receipts(model, command)) {
          const nobody = unasked(session, receiver)
          const missing = nobody.find((field) => !isOptional(field))
          const passed = command.fields.filter((field) => !nobody.includes(field))
          const why = nobody.length
            ? `where no one is asking. Never offer this to a person: it names no ${nobody.map((field) => camel(field.name)).join(' or ')} to check.`
            : `which says ${session.map((field) => camel(field.name)).join(' and ')}. Never offer this to a person: theirs comes from the session.`
          if (missing) throw new GenerationError(`${receiver.name} issues ${command.name}, which needs its ${missing.name} from the session, and there is none. Make it Optional, or map it.`)
          methods.push(
            `${comment(2, `For ${spoken(event)}, ${why}`)}${line(2, call(`${starts(command)}${method}On${pascal(event)}`, passed.map(parameter)), `: ${answer(command)} {`)}\n${sent(command, make((field) => (nobody.includes(field) ? undefined : camel(field.name))))}  }`,
          )
        }
    }

    for (const view of views) {
      const { query, name, variable: stored, access } = model.viewNames(view)
      const identity = model.viewIdentity(view)
      const checks = checksOf(model, view)
      const own = checks.map(({ field }) => `${camel(field.name)}: ${model.nameOf(field.type)}`)
      const key = `${camel(identity.name)}: ${model.nameOf(identity.type)}`
      if (checks.length)
        methods.push(
          `${comment(2, `The View, only for its own ${checks.map(({ field }) => camel(field.name)).join(' and ')}: undefined for anyone else, as for one that does not exist. ${listedCode(checks.map(({ field }) => field))} ${checks.length === 1 ? 'comes' : 'come'} from the session, not from the request.`)}${line(2, call(`async ${query}`, [...own, key]), `: Promise<${name} | undefined> {`)}
    const view = await this.${stored}.viewOf(${camel(identity.name)})
    return ${checks.map(({ field, source }) => sameAs(model, expressions, field, source, view)).join(' && ')} ? view : undefined\n  }`,
        )
      else {
        uses.push(path(`application/handlers/${access}`))
        methods.push(
          `${comment(2, 'The View, only for someone who may see it: undefined for anyone else, as for one that does not exist. `viewer` comes from the session, not from the request.')}  async ${query}(viewer: Id, ${key}): Promise<${name} | undefined> {
    const view = await this.${stored}.viewOf(${camel(identity.name)})
    return view && ${access}.handle(view, viewer) ? view : undefined\n  }`,
        )
        handler(
          access,
          `${comment(0, `Whether this person may see the ${spoken(view.name)}. ${model.title}'s Domo models don't say, so no one may until you write this.`)}export class ${access} {\n  static handle(_view: ${name}, _viewer: Id): boolean {\n${NOT_WRITTEN(access)}  }\n}`,
          [path('model/values'), path('model/views')],
          [view.logicalId],
        )
      }
    }

    modules.push({
      path: path(`application/${names.service}`),
      header: headers.generated,
      uses,
      elements: [...commands, ...views].map(({ logicalId }) => logicalId),
      body: `/** The way into ${model.title} for its ${spoken(names.service)}: for people's requests, and for what other contexts report. */
export class ${names.service} {
  constructor(
    private readonly repository: ${names.repository},
${needed.map((port) => `    private readonly ${camel(port)}: ${port},\n`).join('')}${views.map((view) => `    private readonly ${model.viewNames(view).variable}: ${model.viewNames(view).views},\n`).join('')}    private readonly emitted: (events: readonly ${names.event}[]) => Promise<void>,
  ) {}

${methods.join('\n\n')}

  private async tell(${names.identity}: ${type}, command: (${variable}: ${names.name}) => Promise<${names.decision}>): Promise<${names.decision}> {
    const decision = await command(await this.repository.${variable}Of(${names.identity}))
    if (decision.isSuccess()) await this.emitted(decision.value)
    return decision
  }
}`,
    })
  }
  if (requests.length)
    modules.push({
      path: path('application/requests'),
      header: headers.generated,
      uses: [path('model/values')],
      body: `/** What a person's browser may say. Anything else that it sends is never read. */\n\n${requests.join('\n\n')}`,
    })

  const receiver = (each: Receiver, own: boolean): string => {
    const name = pascal(each.name)
    const events = each.receives.map((id) => {
      const event = [...spec.events, ...spec.consumedEvents].find(({ logicalId }) => logicalId === id)
      if (!event) throw new GenerationError(`${each.name} works from a View, which can't be generated yet.`)
      return event
    })
    const commands = each.issues.map((id) => model.find(model.commands, id))
    if (!events.length || !commands.length) throw new GenerationError(`${each.name} needs an Event to receive and a Command to issue.`)
    const services = [...new Set(commands.map((command) => model.names(model.find(spec.aggregates, command.aggregate)).service))]
    // A Field that no Command takes is there to decide by.
    const taken = new Set(commands.flatMap((command) => command.fields).flatMap((field) => field.mappedFrom ?? []).filter(({ element }) => element === each.logicalId).flatMap((source) => ('path' in source ? [source.path[0]] : source.parts.map(({ from }) => from[0]))))
    const decides = own || each.fields.some(({ id }) => !taken.has(id))
    const verb = own ? 'when' : 'receive'
    const methods = events.map((event) => {
      const internal = spec.events.some(({ logicalId }) => logicalId === event.logicalId)
      const eventRoot: Root = {
        name: event.name,
        fields: event.fields,
        read: (field) => {
          const code = `event.${internal ? model.sourced(field, 'event') : camel(field.name)}`
          return !internal && isOptional(field) && field.holds !== 'one' ? { code: `${code} ?? []`, missing: false } : { code, missing: canBeMissing(field) }
        },
      }
      const root: Root = {
        name: each.name,
        fields: each.fields,
        read: (field) => {
          const source = field.mappedFrom?.find(({ element }) => element === event.logicalId)
          if (!source) {
            if (isOptional(field)) return { code: field.holds === 'one' ? 'undefined' : '[]', missing: field.holds === 'one' }
            throw new GenerationError(`${each.name}.${field.name} says nothing about where it comes from in ${event.name}.`)
          }
          return expressions.mapped(field, source, eventRoot)
        },
      }
      const issued = commands.map((command) => {
        const { session, loaded } = asked(model, command)
        if (loaded.length) throw new GenerationError(`${each.name} issues ${command.name}, part of which is loaded, which can't be generated yet.`)
        const nobody = unasked(session, each)
        const passed = command.fields.filter((field) => !nobody.includes(field))
        const values = passed.map((field) => {
          const source = field.mappedFrom?.find(({ element }) => element === each.logicalId)
          if (source) return expressions.mapped(field, source, root).code
          if (isOptional(field) || field.defaultValue !== undefined) return undefined
          throw new GenerationError(`${command.name}.${field.name} says nothing about where it comes from in ${each.name}.`)
        })
        const service = camel(model.names(model.find(spec.aggregates, command.aggregate)).service)
        const method = `this.${service}.${model.methodOf(command)}`
        return session.length ? call(`${method}On${pascal(event.name)}`, values.map((value, at) => value ?? leftOut(passed[at]!))) : [`${method}(`, call(`new ${pascal(command.name)}`, inOrder(passed, (field) => values[passed.indexOf(field)])), ')']
      })
      const [only, ...more] = issued
      const answers = !more.length && !decides ? answerOf(model, commands[0]!) : 'Promise<void>'
      const body = answers === 'Promise<void>' ? `${decides ? `    if (!${name}Handler.handle(event)) return\n` : ''}${issued.map((code) => `${line(4, 'await ', code)}\n`).join('')}` : `${line(4, 'return ', only!)}\n`
      return `  ${answers === 'Promise<void>' ? 'async ' : ''}${verb}${events.length > 1 ? pascal(event.name) : ''}(event: ${pascal(event.name)}): ${answers} {\n${body}  }\n`
    })
    if (decides) {
      const type = events.map((event) => pascal(event.name)).join(' | ')
      handler(
        `${name}Handler`,
        `${comment(0, each.definition ?? each.purpose, rules(each.specification))}export class ${name}Handler {\n  /** Whether to act on the Event. */\n  static handle(_event: ${type}): boolean {\n${NOT_WRITTEN(`${name}Handler`)}  }\n}`,
        [own ? path('model/events') : path('contracts/consumed-events')],
        [each.logicalId],
      )
      extra.push(path(`application/handlers/${name}Handler`))
    }
    return `${comment(0, ...about(each))}export class ${name} {\n${line(2, call('constructor', services.map((service) => `private readonly ${camel(service)}: ${service}`)), ' {}')}\n\n${methods.join('\n')}}`
  }

  const extra: string[] = []
  const services = spec.aggregates.map((aggregate) => path(`application/${model.names(aggregate).service}`))
  const decisions = spec.aggregates.map((aggregate) => path(`model/${model.names(aggregate).name}`))
  const unsupported = model.automations.find(({ kind }) => kind !== 'messageListener')
  if (unsupported) throw new GenerationError(`${unsupported.name} is a ${spoken(unsupported.kind).toLowerCase()}, which can't be generated yet. A Message Listener can.`)
  if (model.automations.length) {
    const body = `/**
 * The Message Listeners. Each translates an Event into ${model.title}'s Command, and nothing more: the Aggregate itself
 * recognizes a message it has already handled.
 */

${model.automations.map((each) => receiver(each, false)).join('\n\n')}`
    modules.push({ path: path('application/listeners'), header: headers.generated, uses: [path('model/commands'), path('model/result'), path('model/values'), path('contracts/consumed-events'), ...services, ...decisions, ...extra], elements: model.automations.map(({ logicalId }) => logicalId), body })
  }
  extra.length = 0
  const own = model.inOrder(reactions(model))
  if (own.length) {
    const body = `/** The Policies: whenever this Event, then that Command. */\n\n${own.map((each) => receiver(each, true)).join('\n\n')}`
    modules.push({ path: path('application/policies'), header: headers.generated, uses: [path('model/commands'), path('model/events'), path('model/result'), path('model/values'), ...services, ...extra], elements: own.map(({ logicalId }) => logicalId), body })
  }
  return modules
}

const listedCode = (fields: readonly FieldSpec[]) => fields.map((field) => `\`${camel(field.name)}\``).join(' and ')

function answerOf(model: Model, command: CommandSpec): string {
  const aggregate = model.find(model.spec.aggregates, command.aggregate)
  const { decision, identity, event } = model.names(aggregate)
  const type = model.nameOf(model.identityOf(aggregate).type)
  if (command.identifiedBy) return `Promise<${decision}>`
  // With more than one way for it to turn out, whoever asked is told which.
  return `Promise<Outcome<Rejection, ${command.emits.length > 1 ? `{ readonly ${identity}: ${type}; readonly events: readonly ${event}[] }` : type}>>`
}

/** Each Event that leads to a Command with no person asking. */
function receipts(model: Model, command: CommandSpec): { event: string; receiver: Receiver }[] {
  return [...model.automations, ...reactions(model)]
    .filter(({ issues }) => issues.includes(command.logicalId))
    .flatMap((receiver) => receiver.receives.map((id) => ({ receiver, event: [...model.spec.events, ...model.spec.consumedEvents].find(({ logicalId }) => logicalId === id)?.name ?? '' })))
}

/** A screen's Field from the session that is also mapped from the View: the two must be the same (D41). */
function checksOf(model: Model, view: ViewSpec): { field: FieldSpec; source: FieldSource }[] {
  const found = new Map<string, { field: FieldSpec; source: FieldSource }>()
  for (const screen of model.spec.screens.filter(({ shows }) => shows.includes(view.logicalId)))
    for (const field of screen.fields.filter(({ origin }) => origin?.kind === 'session')) {
      const source = field.mappedFrom?.find(({ element }) => element === view.logicalId)
      if (source) found.set(field.name, { field, source })
    }
  return [...found.values()]
}

function sameAs(model: Model, expressions: Expressions, field: FieldSpec, source: FieldSource, view: ViewSpec): string {
  if (!('path' in source)) throw new GenerationError(`${view.name} can only be checked against one whole ${field.name}.`)
  const { code, missing } = expressions.mapped(field, source, rootOf(view.name, view.fields, (each) => `view?.${camel(each.name)}`))
  const flat = String(typeof code === 'string' ? code : (code as readonly string[]).flat(9).join(''))
  return `${model.keyOf(field.type, missing && field.type.kind === 'element' ? `${flat}?` : flat)} === ${model.keyOf(field.type, camel(field.name))}`
}

/** Where a Command's Field comes from on a screen that issues it. */
const screenSource = (model: Model, command: CommandSpec, field: FieldSpec): FieldSource | undefined =>
  field.mappedFrom?.find(({ element }) => screensOf(model, command).some(({ logicalId }) => logicalId === element))

/** What a request may hold: only what a screen gives. */
function requestOf(model: Model, command: CommandSpec, session: readonly FieldSpec[]): string {
  const fields = command.fields.filter((field) => !session.includes(field)).flatMap((field) => {
    const source = screenSource(model, command, field)
    if (!source) return []
    const some = givable(model, field.type)
    if ('path' in source && (!some || field.origin?.kind === 'loaded')) {
      if (field.origin?.kind === 'loaded') throw new GenerationError(`${command.name}.${field.name} is loaded, and also taken whole from the screen. Map only the parts that the screen gives.`)
      return [`  readonly ${camel(field.name)}${canBeMissing(field) ? '?' : ''}: ${model.coded(field)}\n`]
    }
    const shape = (type: FieldSpec['type'], paths: readonly (readonly string[])[]): string =>
      `{ ${model
        .fieldsOf(type)
        .flatMap((inner) => {
          const own = paths.filter(([first]) => first === inner.id)
          if (!own.length) return []
          const whole = own.some((path) => path.length === 1)
          const one = whole ? model.coded(inner) : `${inner.holds === 'one' ? '' : 'readonly '}${shape(inner.type, own.map((path) => path.slice(1)))}${inner.holds === 'one' ? '' : '[]'}`
          return [`readonly ${camel(inner.name)}${canBeMissing(inner) ? '?' : ''}: ${one}`]
        })
        .join('; ')} }`
    const made = shape(field.type, 'path' in source ? some! : source.parts.map(({ to }) => to))
    return [`  readonly ${camel(field.name)}${canBeMissing(field) ? '?' : ''}: ${field.holds === 'one' ? made : `readonly ${made}[]`}\n`]
  })
  return `/** For ${spoken(command.name)}. */\nexport interface ${pascal(command.name)}Request {\n${fields.join('')}}`
}
