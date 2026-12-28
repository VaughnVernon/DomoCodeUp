/**
 * The Context Specification: everything CodeUp! generates one Bounded Context from. Domo Modeler assembles it from the
 * models, and `domo-codeup` reads it. `docs/SPECIFICATION-FORMAT.md` says what each part means and why.
 *
 * Domo Modeler has a copy of this file. Change it here first, with FORMAT_VERSION, then there.
 */

/** Major: an older CLI can't read it. Minor: something was added that an older CLI can ignore. */
export const FORMAT_VERSION = '1.0'

/** A model element's identity, the same in every model that has the element. */
export type LogicalId = string
/** A Field's, value's, function's, or parameter's identity within its element. */
export type MemberId = string
export type Json = string | number | boolean | null | readonly Json[] | { readonly [key: string]: Json }

/** What the endpoint answers, for one Bounded Context. */
export interface AssembledContext {
  readonly specification: ContextSpecification
  readonly readiness: ReadinessReport
}

export interface ContextSpecification {
  readonly format: 'domo-codeup/context'
  readonly formatVersion: string
  readonly context: ContextRef & { readonly subdomain?: { readonly name: string; readonly type: 'core' | 'supporting' | 'generic' } }
  readonly settings: Settings
  readonly sources: readonly ModelSource[]
  /** The other contexts that this one's Events go to or come from, or that the Context Map relates it to. */
  readonly otherContexts: readonly OtherContext[]
  readonly types: readonly TypeSpec[]
  readonly aggregates: readonly AggregateSpec[]
  /** What Commands decide from where no Aggregate handles them. */
  readonly streams: readonly StreamSpec[]
  readonly services: readonly DomainServiceSpec[]
  readonly commands: readonly CommandSpec[]
  /** What this context emits. */
  readonly events: readonly EventSpec[]
  /** What it receives from other contexts. */
  readonly consumedEvents: readonly ConsumedEventSpec[]
  readonly views: readonly ViewSpec[]
  readonly screens: readonly ScreenSpec[]
  readonly automations: readonly AutomationSpec[]
  readonly policies: readonly PolicySpec[]
  readonly contracts: readonly ContractSpec[]
  readonly threads: readonly ThreadSpec[]
  /** Threads of this context that are not ready, so nothing here comes from them. What was generated for one before is kept. */
  readonly leftOut: readonly { readonly id: string; readonly name: string }[]
}

export interface ContextRef {
  readonly logicalId: LogicalId
  readonly name: string
}

export interface Settings {
  readonly language: 'typescript' | 'java' | 'csharp'
  readonly deployment: 'monolith' | 'services'
  readonly persistence: 'stored-state' | 'event-sourced'
}

export interface ModelSource {
  readonly modelId: string
  readonly type: 'context-map' | 'domain-model' | 'event-modeling' | 'event-storming' | 'published-language'
  readonly name: string
  /** Of what was read from it, so that moving a box changes nothing. */
  readonly contentHash: string
}

export interface OtherContext extends ContextRef {
  /** As the Context Map draws it, when it does. `role` is the other context's. */
  readonly relationship?: { readonly patterns: readonly string[]; readonly role: 'upstream' | 'downstream' | 'mutual' }
}

/* Elements */

export interface ElementSpec {
  readonly logicalId: LogicalId
  readonly name: string
  /** Markdown, each left out when empty. They become comments. */
  readonly purpose?: string
  readonly definition?: string
  readonly specification?: string
}

export interface FieldSpec {
  readonly id: MemberId
  readonly name: string
  readonly description?: string
  readonly type: TypeRef
  readonly holds: 'one' | 'list' | 'set'
  /** Everything that applies, including ReadOnly where it is so by rule (D38). In alphabetical order. */
  readonly traits: readonly Trait[]
  readonly defaultValue?: Json
  /** Why a Derived Field needs no source. */
  readonly origin?: { readonly kind?: Origin; readonly note?: string }
  /** Where its value comes from: one for each element that can supply it (D42). */
  readonly mappedFrom?: readonly FieldSource[]
}

export type Trait = 'derived' | 'enrichment' | 'functional' | 'id' | 'optional' | 'readOnly' | 'secure' | 'status' | 'tag'
export type Origin = 'calculated' | 'clock' | 'decided' | 'external' | 'generated' | 'loaded' | 'session'

/** Never a name that nobody could match: a Thread that needs such a Field is not ready. */
export type TypeRef = { readonly kind: 'primitive'; readonly name: Primitive } | { readonly kind: 'element'; readonly logicalId: LogicalId }

export type Primitive =
  | 'Id'
  | 'boolean'
  | 'byte'
  | 'char'
  | 'double'
  | 'float'
  | 'int'
  | 'long'
  | 'short'
  | 'string'
  | 'timestamp'
  | 'type'
  | 'version'

/** Field ids, from the element inward: `Order.buyer.id`. A step through a List or Set means each item's. */
export type FieldPath = readonly MemberId[]

export type FieldSource =
  | { readonly element: LogicalId; readonly path: FieldPath }
  /** Built piece by piece: `to` starts inside this Field's type, and `from` at the source element. */
  | { readonly element: LogicalId; readonly parts: readonly { readonly to: FieldPath; readonly from: FieldPath }[] }

export interface FunctionSpec {
  readonly id: MemberId
  readonly name: string
  readonly description?: string
  readonly parameters: readonly { readonly id: MemberId; readonly name: string; readonly type: TypeRef; readonly holds: FieldSpec['holds'] }[]
  readonly returns?: { readonly type: TypeRef; readonly holds: FieldSpec['holds'] }
}

export type TypeSpec =
  | (ElementSpec & {
      readonly kind: 'valueObject' | 'record' | 'entity'
      /** The Aggregate it is inside. */
      readonly aggregate?: LogicalId
      readonly fields: readonly FieldSpec[]
      readonly functions: readonly FunctionSpec[]
    })
  | (ElementSpec & {
      readonly kind: 'enum'
      readonly aggregate?: LogicalId
      readonly values: readonly { readonly id: MemberId; readonly name: string; readonly description?: string }[]
    })

export interface AggregateSpec extends ElementSpec {
  readonly fields: readonly FieldSpec[]
  readonly functions: readonly FunctionSpec[]
  /** The one Field with the ID Trait. */
  readonly identity: MemberId
  readonly repository?: ElementSpec
}

/**
 * A kind of stream (D58): the Events that Commands with no Aggregate decide from, and the state that those Events add up to.
 * Whether the Events or the state is stored is the context's setting.
 */
export interface StreamSpec {
  readonly id: string
  /** What it is about, in the user's words, such as Order. */
  readonly name: string
  /** The name of the one of `state` that says which stream. Every Event of the stream carries it. */
  readonly identity: string
  readonly state: readonly StreamFieldSpec[]
  /** The user's own Record or other type for the state, when a Domain Model has one. It has every Field of `state`. */
  readonly type?: LogicalId
}

/** One value of a stream's state, which is the latest that any of these Events said. */
export interface StreamFieldSpec {
  readonly name: string
  readonly type: TypeRef
  readonly holds: FieldSpec['holds']
  readonly from: readonly { readonly event: LogicalId; readonly field: MemberId }[]
}

/** A Domain Service (D54): what an Aggregate asks while it decides on a Command. It may have to ask another context. */
export interface DomainServiceSpec extends ElementSpec {
  readonly functions: readonly FunctionSpec[]
  /** The Commands whose Aggregate has an arrow to it, in the Command's own Thread. It can be in another. */
  readonly commands: readonly LogicalId[]
}

export interface CommandSpec extends ElementSpec {
  readonly fields: readonly FieldSpec[]
  /** The one Aggregate that handles it (D17). A Command has this or `stream`, and never both. */
  readonly aggregate?: LogicalId
  /** The kind of stream that it decides from, when no Aggregate handles it (D58). */
  readonly stream?: string
  /** The Field that says which Aggregate or stream. Left out when the Command makes a new one. */
  readonly identifiedBy?: MemberId
  readonly emits: readonly LogicalId[]
}

export interface EventSpec extends ElementSpec {
  readonly fields: readonly FieldSpec[]
  /** What it is an Event of: this or `stream`, and never both. */
  readonly aggregate?: LogicalId
  readonly stream?: string
  /** The other contexts that have something receiving it. There are some only when it has a contract. */
  readonly receivedBy: readonly LogicalId[]
  readonly contract?: ContractRef
}

export interface ConsumedEventSpec extends ElementSpec {
  readonly fields: readonly FieldSpec[]
  readonly from: LogicalId
  /** Missing until that context publishes one (open question 6). */
  readonly contract?: ContractRef
}

export interface ViewSpec extends ElementSpec {
  readonly fields: readonly FieldSpec[]
  /** The Events with an arrow to it. */
  readonly projectedFrom: readonly LogicalId[]
}

/** A Screen or Mockup. Only what the code needs of it: who may see a View, and where a Command comes from (D41). */
export interface ScreenSpec extends ElementSpec {
  readonly fields: readonly FieldSpec[]
  readonly shows: readonly LogicalId[]
  readonly issues: readonly LogicalId[]
  readonly usedBy: readonly string[]
}

export interface AutomationSpec extends ElementSpec {
  readonly kind: 'messageListener' | 'processor' | 'processManager' | 'saga'
  readonly fields: readonly FieldSpec[]
  /** Events, or a processor's View. */
  readonly receives: readonly LogicalId[]
  readonly issues: readonly LogicalId[]
}

/** What a Policy becomes (D48): a reaction, unless it is tagged Rule or Projection. */
export type PolicySpec =
  /** Whenever this Event, then that Command, both in this context. */
  | (ElementSpec & { readonly kind: 'reaction'; readonly fields: readonly FieldSpec[]; readonly receives: readonly LogicalId[]; readonly issues: readonly LogicalId[] })
  /** A business rule, constraint, or Specification that the Commands' handlers consult. A class when it has functions. */
  | (ElementSpec & { readonly kind: 'rule'; readonly commands: readonly LogicalId[]; readonly functions: readonly FunctionSpec[] })
  /** How Events become a View's Fields. The Fields' own sources say it; this adds its name and its words. */
  | (ElementSpec & { readonly kind: 'projection'; readonly receives: readonly LogicalId[]; readonly projects: LogicalId })

/* The Published Language */

export interface ContractRef {
  readonly name: string
  readonly version: string
}

export interface ContractSpec extends ContractRef {
  readonly category: 'command' | 'data' | 'document' | 'envelope' | 'event'
  readonly status: 'Draft' | 'Published' | 'Deprecated'
  readonly namespace: string
  readonly fields: readonly { readonly name: string; readonly type: { readonly primitive: string } | { readonly contract: ContractRef }; readonly many: boolean }[]
}

/* Threads and their scenarios */

export interface ThreadSpec {
  readonly id: string
  readonly name: string
  readonly modelId: string
  readonly elements: readonly LogicalId[]
  readonly scenarios: readonly ScenarioSpec[]
}

export type ScenarioSpec =
  | {
      readonly id: string
      readonly name: string
      readonly kind: 'command'
      readonly given: readonly Example[]
      readonly when: Example
      readonly then:
        | { readonly outcome: 'events'; readonly events: readonly Example[] }
        | { readonly outcome: 'ignored' }
        | { readonly outcome: 'refused'; readonly reason: string }
    }
  | { readonly id: string; readonly name: string; readonly kind: 'view'; readonly given: readonly Example[]; readonly then: Example }

/** An element with example values, by Field id. Values inside a value are by Field name, as people write them. */
export interface Example {
  readonly element: LogicalId
  readonly values: { readonly [fieldId: MemberId]: Json }
}

/* The Domain's documents (D51) */

/** The decisions and terms that the CodeUp! artifact selects, once for the Domain and not for each context. */
export interface DomainDocuments {
  readonly format: 'domo-codeup/documents'
  readonly formatVersion: string
  readonly domain: { readonly id: string; readonly name: string }
  readonly documents: readonly DocumentSpec[]
}

export interface DocumentSpec {
  readonly kind: 'decision' | 'decisions' | 'glossary'
  readonly modelId: string
  /** Where it goes in the project: `docs/adr/<log>/0001-title.md`, `docs/adr/<log>/README.md`, or `docs/glossary/<glossary>.md`. */
  readonly path: string
  /** All of the file. No date of export, so that the same documents give the same bytes. */
  readonly markdown: string
}

/* The readiness report (D45, D46) */

export interface ReadinessReport {
  readonly ready: readonly string[]
  /** One for each cause, those needed first. */
  readonly items: readonly ReadinessItem[]
}

export interface ReadinessItem {
  /** The same as long as the cause is, so that a dismissed suggestion stays dismissed. */
  readonly key: string
  readonly level: 'needed' | 'suggested'
  readonly threads: readonly string[]
  readonly modelId: string
  readonly element?: LogicalId
  readonly field?: MemberId
  /** A sentence that says what to do. */
  readonly message: string
  /** What it makes possible. */
  readonly result?: string
  /** What Domo Modeler offers. What a fix changes stays there. */
  readonly remedy: 'fix' | 'choose' | 'open'
}
