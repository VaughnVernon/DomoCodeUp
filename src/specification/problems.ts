import {
  FORMAT_VERSION,
  type ContextSpecification,
  type DocumentSpec,
  type DomainDocuments,
  type Example,
  type FieldPath,
  type FieldSpec,
  type FunctionSpec,
  type Json,
  type LogicalId,
  type TypeRef,
  type TypeSpec,
} from './ContextSpecification'

/** What an element of any kind may have that the checks need. */
interface Checked {
  readonly logicalId: LogicalId
  readonly name: string
  readonly fields?: readonly FieldSpec[]
  readonly functions?: readonly FunctionSpec[]
}

/**
 * What is wrong with a specification, beyond what its types say: every reference leads somewhere, and every example value is
 * one its Field can hold. Empty for a good one. Domo Modeler's tests use this too.
 */
export function problemsIn(spec: ContextSpecification): string[] {
  const problems: string[] = []
  const problem = (text: string) => void problems.push(text)
  if (spec.formatVersion.split('.')[0] !== FORMAT_VERSION.split('.')[0]) return [`Format ${spec.formatVersion} can't be read by one that reads ${FORMAT_VERSION}.`]

  const types = new Map<LogicalId, TypeSpec>(spec.types.map((type) => [type.logicalId, type]))
  const groups: Record<string, readonly Checked[]> = {
    types: spec.types,
    aggregates: spec.aggregates,
    services: spec.services,
    commands: spec.commands,
    events: spec.events,
    consumedEvents: spec.consumedEvents,
    views: spec.views,
    screens: spec.screens,
    automations: spec.automations,
    policies: spec.policies,
  }
  const elements = new Map<LogicalId, Checked>()
  for (const [group, members] of Object.entries(groups)) {
    const names = new Set<string>()
    for (const element of members) {
      if (elements.has(element.logicalId)) problem(`${element.name} is there twice.`)
      if (names.has(element.name)) problem(`Two of the ${group} are named ${element.name}.`)
      elements.set(element.logicalId, element)
      names.add(element.name)
    }
  }
  const contexts = new Set(spec.otherContexts.map((context) => context.logicalId))
  const contracts = new Set(spec.contracts.map((contract) => `${contract.name} ${contract.version}`))

  const isOneOf = (group: readonly Checked[], ids: readonly LogicalId[], at: string) => {
    for (const id of ids) if (!group.some((element) => element.logicalId === id)) problem(`${at} refers to ${id}, which is not one.`)
  }
  const typed = (type: TypeRef, at: string) => {
    if (type.kind === 'element' && !types.has(type.logicalId)) problem(`${at} has a type that is not here: ${type.logicalId}.`)
  }
  const fieldsOf = (type: TypeRef): readonly FieldSpec[] => {
    const found = type.kind === 'element' ? types.get(type.logicalId) : undefined
    return found && found.kind !== 'enum' ? found.fields : []
  }
  const leads = (from: readonly FieldSpec[], path: FieldPath, at: string) => {
    let fields = from
    if (!path.length) problem(`${at} has an empty path.`)
    for (const step of path) {
      const field = fields.find(({ id }) => id === step)
      if (!field) return problem(`${at} has a path to ${step}, which is not there.`)
      fields = fieldsOf(field.type)
    }
  }

  for (const element of elements.values()) {
    for (const field of element.fields ?? []) {
      const at = `${element.name}.${field.name}`
      typed(field.type, at)
      if (field.defaultValue !== undefined) fits(field.defaultValue, field, at)
      for (const source of field.mappedFrom ?? []) {
        const from = elements.get(source.element)
        if (!from) problem(`${at} is mapped from ${source.element}, which is not here.`)
        else if ('path' in source) leads(from.fields ?? [], source.path, at)
        else
          for (const part of source.parts) {
            leads(fieldsOf(field.type), part.to, at)
            leads(from.fields ?? [], part.from, at)
          }
      }
    }
    for (const { name, parameters, returns } of element.functions ?? []) {
      for (const parameter of parameters) typed(parameter.type, `${element.name}.${name}`)
      if (returns) typed(returns.type, `${element.name}.${name}`)
    }
  }

  for (const type of spec.types) if (type.aggregate) isOneOf(spec.aggregates, [type.aggregate], type.name)
  for (const aggregate of spec.aggregates) leads(aggregate.fields, [aggregate.identity], `${aggregate.name}'s identity`)
  const decided = ({ name, aggregate, stream }: { readonly name: string; readonly aggregate?: LogicalId; readonly stream?: string }) => {
    if ((aggregate === undefined) === (stream === undefined)) problem(`${name} needs an Aggregate or a stream, and not both.`)
    if (aggregate !== undefined) isOneOf(spec.aggregates, [aggregate], name)
    if (stream !== undefined && !spec.streams.some(({ id }) => id === stream)) problem(`${name} refers to ${stream}, which is not a stream here.`)
  }
  for (const stream of spec.streams) {
    if (spec.streams.some((other) => other !== stream && (other.id === stream.id || other.name === stream.name))) problem(`The stream ${stream.name} is there twice.`)
    const events = spec.events.filter((event) => event.stream === stream.id)
    const identity = stream.state.find(({ name }) => name === stream.identity)
    if (!identity) problem(`${stream.name}'s identity is ${stream.identity}, which its state does not have.`)
    for (const event of events) if (identity && !identity.from.some((from) => from.event === event.logicalId)) problem(`${event.name} does not say which ${stream.name} it is about.`)
    const type = stream.type === undefined ? undefined : types.get(stream.type)
    if (stream.type !== undefined && (!type || type.kind === 'enum')) problem(`${stream.name}'s state has a type that is not here: ${stream.type}.`)
    for (const { name, type: of, holds, from } of stream.state) {
      const at = `${stream.name}.${name}`
      typed(of, at)
      if (stream.state.filter((field) => field.name === name).length > 1) problem(`${at} is there twice.`)
      if (type && type.kind !== 'enum' && !type.fields.some((field) => field.name === name)) problem(`${at} is not in ${type.name}.`)
      if (!from.length) problem(`${at} comes from no Event.`)
      for (const { event: id, field: fieldId } of from) {
        const event = events.find(({ logicalId }) => logicalId === id)
        const field = event?.fields.find((each) => each.id === fieldId)
        if (!field) problem(`${at} comes from ${id}, ${fieldId}, which is not in one of its Events.`)
        else if (JSON.stringify(typeKey(field)) !== JSON.stringify(typeKey({ type: of, holds }))) problem(`${at} is not the type that ${event!.name}.${field.name} is.`)
      }
    }
  }
  for (const command of spec.commands) {
    decided(command)
    isOneOf(spec.events, command.emits, command.name)
    if (command.identifiedBy) leads(command.fields, [command.identifiedBy], `${command.name}'s identity`)
  }
  for (const service of spec.services) isOneOf(spec.commands, service.commands, service.name)
  for (const event of spec.events) {
    decided(event)
    if (event.receivedBy.length && !event.contract) problem(`${event.name} is received by another context, and has no contract.`)
    for (const id of event.receivedBy) if (!contexts.has(id)) problem(`${event.name} is received by ${id}, which is not a context here.`)
  }
  for (const event of spec.consumedEvents) if (!contexts.has(event.from)) problem(`${event.name} is from ${event.from}, which is not a context here.`)
  for (const event of [...spec.events, ...spec.consumedEvents]) {
    if (event.contract && !contracts.has(`${event.contract.name} ${event.contract.version}`)) problem(`${event.name}'s contract is not here.`)
  }
  for (const contract of spec.contracts) {
    for (const { name, type } of contract.fields) {
      if ('contract' in type && !contracts.has(`${type.contract.name} ${type.contract.version}`)) problem(`${contract.name}.${name}'s contract is not here.`)
    }
  }
  // One of these could never be made: it would need another inside it, without end.
  const endless = (whose: string, all: ReadonlyMap<string, { readonly name: string; readonly needs: readonly string[] }>) => {
    for (const [id, { name, needs }] of all) {
      const inside = new Set(needs)
      for (const each of inside) for (const next of all.get(each)?.needs ?? []) inside.add(next)
      if (inside.has(id)) problem(`${whose}${name} needs exactly one ${name} inside it, and so does that one, without end.`)
    }
  }
  endless('', new Map(spec.types.map((type) => [type.logicalId, { name: type.name, needs: type.kind === 'enum' ? [] : type.fields.flatMap(({ type: of, holds, traits }) => (of.kind === 'element' && holds === 'one' && !traits.includes('optional') ? [of.logicalId] : [])) }])))
  endless('The contract ', new Map(spec.contracts.map(({ name, version, fields }) => [`${name} ${version}`, { name: `${name} ${version}`, needs: fields.flatMap(({ type, many }) => ('contract' in type && !many ? [`${type.contract.name} ${type.contract.version}`] : [])) }])))
  for (const view of spec.views) isOneOf(spec.events, view.projectedFrom, view.name)
  for (const screen of spec.screens) {
    isOneOf(spec.views, screen.shows, screen.name)
    isOneOf(spec.commands, screen.issues, screen.name)
  }
  for (const automation of spec.automations) {
    isOneOf([...spec.events, ...spec.consumedEvents, ...spec.views], automation.receives, automation.name)
    isOneOf(spec.commands, automation.issues, automation.name)
  }
  for (const policy of spec.policies) {
    if (policy.kind === 'rule') isOneOf(spec.commands, policy.commands, policy.name)
    else {
      isOneOf(spec.events, policy.receives, policy.name)
      if (policy.kind === 'projection') isOneOf(spec.views, [policy.projects], policy.name)
      else isOneOf(spec.commands, policy.issues, policy.name)
    }
  }

  const example = ({ element: id, values }: Example, group: readonly Checked[], at: string) => {
    const element = group.find(({ logicalId }) => logicalId === id)
    if (!element) return problem(`${at} refers to ${id}, which is not the right kind of element.`)
    for (const [fieldId, value] of Object.entries(values)) {
      const field = element.fields?.find((candidate) => candidate.id === fieldId)
      if (!field) problem(`${at} has a value for ${fieldId}, which ${element.name} does not have.`)
      else fits(value, field, `${at}, ${element.name}.${field.name}`)
    }
  }
  for (const thread of spec.threads) {
    for (const id of thread.elements) if (!elements.has(id)) problem(`${thread.name} has ${id}, which is not here.`)
    for (const scenario of thread.scenarios) {
      const at = `${thread.name}, "${scenario.name}"`
      for (const given of scenario.given) example(given, spec.events, at)
      if (scenario.kind === 'view') example(scenario.then, spec.views, at)
      else {
        example(scenario.when, spec.commands, at)
        if (scenario.then.outcome === 'events') for (const event of scenario.then.events) example(event, spec.events, at)
      }
    }
  }
  return problems

  function fits(value: Json, field: Pick<FieldSpec, 'type' | 'holds'>, at: string): void {
    if (field.holds !== 'one') {
      if (!Array.isArray(value)) return problem(`${at} holds several, and its value is not a list.`)
      for (const item of value as readonly Json[]) fits(item, { type: field.type, holds: 'one' }, at)
      return
    }
    if (field.type.kind === 'primitive') {
      if (!isPrimitive(value, field.type.name)) problem(`${at} can't be ${JSON.stringify(value)}.`)
      return
    }
    const type = types.get(field.type.logicalId)
    if (!type) return
    if (type.kind === 'enum') {
      if (!type.values.some(({ name }) => name === value)) problem(`${at} can't be ${JSON.stringify(value)}.`)
      return
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) return problem(`${at} is a ${type.name}, and its value has no Fields.`)
    for (const [name, inner] of Object.entries(value)) {
      const innerField = type.fields.find((candidate) => candidate.name === name)
      if (!innerField) problem(`${at} has a value for ${name}, which ${type.name} does not have.`)
      else fits(inner, innerField, `${at}.${name}`)
    }
  }
}

const typeKey = ({ type, holds }: Pick<FieldSpec, 'type' | 'holds'>) => [type.kind, type.kind === 'element' ? type.logicalId : type.name, holds]

const DOCUMENT_PATHS: Record<DocumentSpec['kind'], RegExp> = {
  decision: /^docs\/adr\/[a-z0-9-]+\/\d{4,}-[a-z0-9-]+\.md$/,
  decisions: /^docs\/adr\/[a-z0-9-]+\/README\.md$/,
  glossary: /^docs\/glossary\/[a-z0-9-]+\.md$/,
}

/** What is wrong with a Domain's documents. The CLI writes each one where `path` says, so it may only be where its kind goes. */
export function problemsInDocuments({ formatVersion, documents }: DomainDocuments): string[] {
  if (formatVersion.split('.')[0] !== FORMAT_VERSION.split('.')[0]) return [`Format ${formatVersion} can't be read by one that reads ${FORMAT_VERSION}.`]
  const paths = new Set<string>()
  return documents.flatMap(({ kind, path }) => {
    const problems: string[] = []
    if (!DOCUMENT_PATHS[kind]?.test(path)) problems.push(`${path} is not where a ${kind} document goes.`)
    if (paths.has(path)) problems.push(`Two documents go to ${path}.`)
    paths.add(path)
    return problems
  })
}

function isPrimitive(value: Json, type: string): boolean {
  switch (type) {
    case 'boolean':
      return typeof value === 'boolean'
    case 'byte':
    case 'int':
    case 'long':
    case 'short':
      return Number.isInteger(value)
    case 'double':
    case 'float':
      return typeof value === 'number'
    default:
      return typeof value === 'string'
  }
}
