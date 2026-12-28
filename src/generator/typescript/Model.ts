import type {
  AggregateSpec,
  AutomationSpec,
  CommandSpec,
  ConsumedEventSpec,
  ContextSpecification,
  DomainServiceSpec,
  EventSpec,
  FieldSpec,
  LogicalId,
  TypeRef,
  TypeSpec,
  ViewSpec,
} from '../../specification/ContextSpecification'
import { GenerationError } from '../GeneratedFile'
import { isReserved } from './modules'
import { camel, kebab, pascal, plural, spoken } from './names'

const PRIMITIVES = {
  Id: 'Id',
  boolean: 'boolean',
  byte: 'number',
  char: 'string',
  double: 'number',
  float: 'number',
  int: 'number',
  long: 'number',
  short: 'number',
  string: 'string',
  timestamp: 'Timestamp',
  type: 'string',
  version: 'string',
} as const

/** What `Source` in `domo-tactical` already has, so a Command or an Event can't have a Field of that name. */
const OF_A_SOURCE = new Set(
  'id type dateTimeSourced sourceTypeVersion dateSourced dateOf isNull typeName hashCode equals toString constructor'.split(' '),
)
/** What every actor already has, so a Command's method can't have that name. */
const OF_AN_ACTOR = new Set(
  ('actor address deadLetters definition environment executionContext lifeCycle logger parent scheduler stage stateSnapshot stop start ' +
    'isStopped type equals hashCode toString childActorFor selfAs beforeStart afterStop beforeRestart afterRestart beforeResume state ' +
    'save restore revive apply').split(' '),
)

/** The specification with its elements by id, in the order their Threads have them, and with their names in code. */
export class Model {
  readonly context: string
  /** The context, in prose. */
  readonly title: string
  readonly module: string
  readonly commands: readonly CommandSpec[]
  readonly events: readonly EventSpec[]
  readonly consumed: readonly ConsumedEventSpec[]
  readonly automations: readonly AutomationSpec[]
  private readonly types: ReadonlyMap<LogicalId, TypeSpec>
  private readonly order: ReadonlyMap<LogicalId, number>

  constructor(readonly spec: ContextSpecification) {
    const name = spec.context.name.replace(/ Context$/, '')
    this.context = pascal(name)
    this.title = spoken(name)
    this.module = kebab(name)
    this.types = new Map(spec.types.map((type) => [type.logicalId, type]))
    for (const { name } of [spec.types, spec.aggregates, spec.services, spec.commands, spec.events, spec.consumedEvents, spec.views, spec.automations, spec.policies].flat())
      if (isReserved(pascal(name))) throw new GenerationError(`${name} is a name that generated code uses already. Rename the element.`)
    const ids = [...new Set(spec.threads.flatMap((thread) => thread.elements))]
    const threads = new Map(ids.map((id) => [id, spec.threads.findIndex((thread) => thread.elements.includes(id))]))
    this.order = threads
    this.commands = this.inOrder(spec.commands)
    this.events = this.inOrder(spec.events)
    this.automations = this.inOrder(spec.automations)
    const received = this.automations.flatMap((automation) => automation.receives)
    this.consumed = [...spec.consumedEvents].sort((a, b) => received.indexOf(a.logicalId) - received.indexOf(b.logicalId))
  }

  /** By the first Thread that has each. Elements that share one keep the specification's order, which is by name. */
  inOrder<T extends { readonly logicalId: LogicalId }>(elements: readonly T[]): T[] {
    const at = ({ logicalId }: T) => this.order.get(logicalId) ?? Number.MAX_SAFE_INTEGER
    return [...elements].sort((a, b) => at(a) - at(b))
  }

  find<T extends { readonly logicalId: LogicalId }>(elements: readonly T[], id: LogicalId | undefined): T {
    const found = elements.find(({ logicalId }) => logicalId === id)
    if (!found) throw new GenerationError(`The specification refers to ${id}, which is not in it.`)
    return found
  }

  /** What is behind a Field's type; undefined for a primitive. */
  typeOf(type: TypeRef): TypeSpec | undefined {
    return type.kind === 'element' ? this.find([...this.types.values()], type.logicalId) : undefined
  }

  fieldsOf(type: TypeRef): readonly FieldSpec[] {
    const found = this.typeOf(type)
    return found && found.kind !== 'enum' ? found.fields : []
  }

  nameOf(type: TypeRef): string {
    return type.kind === 'primitive' ? PRIMITIVES[type.name] : pascal(this.typeOf(type)!.name)
  }

  /** A type as code. What a List or Set holds can't be changed through it, and a Set is stored as an array. */
  coded({ type, holds }: Pick<FieldSpec, 'type' | 'holds'>): string {
    return holds === 'one' ? this.nameOf(type) : `readonly ${this.nameOf(type)}[]`
  }

  isClass(type: TypeSpec | undefined): boolean {
    return !!type && type.kind !== 'enum' && type.functions.length > 0
  }

  eventsOf(aggregate: AggregateSpec): EventSpec[] {
    return this.events.filter((event) => event.aggregate === aggregate.logicalId)
  }

  commandsOf(aggregate: AggregateSpec): CommandSpec[] {
    return this.commands.filter((command) => command.aggregate === aggregate.logicalId)
  }

  /** The Domain Services that a Command's handler is given, or that all of an Aggregate's are. */
  servicesOf(of: CommandSpec | AggregateSpec): DomainServiceSpec[] {
    const commands = 'emits' in of ? [of] : this.commandsOf(of)
    return this.inOrder(this.spec.services).filter((service) => commands.some(({ logicalId }) => service.commands.includes(logicalId)))
  }

  identityOf(aggregate: AggregateSpec): FieldSpec {
    const field = aggregate.fields.find(({ id }) => id === aggregate.identity)
    if (!field) throw new GenerationError(`${aggregate.name} has no Field that identifies it.`)
    return field
  }

  /** A View that no screen shows is for other code, such as another context's query, so no person asks for it (D55). */
  isShown(view: ViewSpec): boolean {
    return this.spec.screens.some(({ shows }) => shows.includes(view.logicalId))
  }

  viewIdentity(view: ViewSpec): FieldSpec {
    const [identity, ...others] = view.fields.filter(({ traits }) => traits.includes('id'))
    if (!identity || others.length) throw new GenerationError(`${view.name} needs one Field with the ID Trait, to be found by.`)
    return identity
  }

  /** The Aggregate whose Orders-like service answers a View: the one with the same identity, or else the first to feed it. */
  aggregateOf(view: ViewSpec): AggregateSpec {
    const identity = this.viewIdentity(view)
    const alike = this.spec.aggregates.filter((aggregate) => JSON.stringify(this.identityOf(aggregate).type) === JSON.stringify(identity.type))
    // Two can both be found by an Id. The name of the Field tells them apart.
    const same = alike.find((aggregate) => this.identityOf(aggregate).name === identity.name) ?? alike[0]
    const first = this.events.find(({ logicalId }) => view.projectedFrom.includes(logicalId))
    if (!same && !first) throw new GenerationError(`${view.name} has no Event that it is made from.`)
    return same ?? this.find(this.spec.aggregates, first!.aggregate)
  }

  /** The scalar inside an identity, which a document is stored under. */
  keyOf(type: TypeRef, code: string): string {
    if (type.kind === 'primitive') return PRIMITIVES[type.name] === 'number' ? `String(${code})` : code
    const [only, ...others] = this.fieldsOf(type)
    if (!only || others.length || only.holds !== 'one' || only.type.kind !== 'primitive')
      throw new GenerationError(`${this.nameOf(type)} identifies something, so it needs exactly one Field, with a simple type.`)
    return this.keyOf(only.type, `${code}.${camel(only.name)}`)
  }

  /* Names in code */

  names(aggregate: AggregateSpec) {
    const name = pascal(aggregate.name)
    const repository = aggregate.repository ? pascal(aggregate.repository.name) : `${name}Repository`
    return {
      name,
      state: `${name}State`,
      event: `${name}Event`,
      result: `${name}Result`,
      decision: `${name}Decision`,
      actor: `${name}Actor`,
      service: plural(name),
      repository,
      stored: `Document${repository}`,
      next: `next${pascal(this.identityOf(aggregate).name)}`,
      identity: camel(this.identityOf(aggregate).name),
    }
  }

  viewNames(view: ViewSpec) {
    const name = pascal(view.name)
    const base = name.replace(/(?<=.)View$/, '')
    return {
      name,
      views: plural(name),
      variable: camel(plural(name)),
      after: `${camel(name)}After`,
      from: `${camel(name)}From`,
      projection: `${base}Projection`,
      actor: `${base}ProjectionActor`,
      query: camel(`view ${base}`),
      access: `${name}AccessHandler`,
      event: `${name}Event`,
    }
  }

  methodOf(command: CommandSpec): string {
    const name = camel(command.name)
    return OF_AN_ACTOR.has(name) ? camel(`${command.name} ${this.find(this.spec.aggregates, command.aggregate).name}`) : name
  }

  /** The Field of a Command or an Event, as a member of its class. An Event's own identity is `eventId`. */
  sourced(field: FieldSpec, of: 'command' | 'event'): string {
    if (of === 'event' && isEventIdentity(field)) return 'eventId'
    const name = camel(field.name)
    return OF_A_SOURCE.has(name) ? `${name}_` : name
  }
}

export const isOptional = (field: FieldSpec): boolean => field.traits.includes('optional')
/** An Optional List or Set is empty, never missing, so only a single value can be. */
export const canBeMissing = (field: FieldSpec): boolean => isOptional(field) && field.holds === 'one'

export const isEventIdentity = (field: FieldSpec): boolean => field.name === 'id' && field.traits.includes('derived') && field.origin?.kind === 'generated'

/** Fields of an Event that its class fills in by itself. */
export type Envelope = 'identity' | 'clock' | 'namespace' | 'version'
export function envelopeOf(field: FieldSpec): Envelope | undefined {
  if (isEventIdentity(field)) return 'identity'
  if (field.type.kind !== 'primitive' || field.holds !== 'one') return undefined
  if (field.type.name === 'timestamp' && field.origin?.kind === 'clock') return 'clock'
  if (field.type.name === 'type' && field.traits.includes('functional')) return 'namespace'
  return field.type.name === 'version' && field.traits.includes('functional') ? 'version' : undefined
}
