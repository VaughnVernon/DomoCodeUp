import type { EventSpec, FieldSpec, FieldSource, LogicalId, ViewSpec } from '../../specification/ContextSpecification'
import { GenerationError } from '../GeneratedFile'
import { canBeMissing, isOptional, type Model } from './Model'
import { NOT_WRITTEN, about, isStoredAsClass, revived, told, union, unique } from './domain'
import { Expressions, member, rootOf, type Root } from './expressions'
import { answered, comment, entry, line, object, oneLine, type Code } from './layout'
import type { Module } from './modules'
import { camel, pascal, spoken } from './names'

/**
 * The Events that a View is made from, and what its code calls them together. That name is always the View's own, since
 * its handlers use it and are never rewritten. `whole` has the name of an Aggregate's Events, when they are the same ones.
 */
export function feeding(model: Model, view: ViewSpec): { events: EventSpec[]; type: string; whole?: string } {
  const events = model.events.filter(({ logicalId }) => view.projectedFrom.includes(logicalId))
  if (!events.length) throw new GenerationError(`${view.name} has no Event that it is made from.`)
  const whole = model.spec.aggregates.find((aggregate) => {
    const own = model.eventsOf(aggregate)
    return own.length === events.length && own.every((event) => events.includes(event))
  })
  return { events, type: model.viewNames(view).event, ...(whole && { whole: model.names(whole).event }) }
}

export const eventRoot = (model: Model, event: EventSpec): Root => rootOf(event.name, event.fields, (field) => `event.${model.sourced(field, 'event')}`)

const sourceFrom = (field: FieldSpec, element: LogicalId): FieldSource | undefined => field.mappedFrom?.find((source) => source.element === element)
const isDerived = (field: FieldSpec): boolean => field.traits.includes('derived') && !field.mappedFrom?.length

export function views(model: Model, headers: { generated: string; user: string }): Module[] {
  const { spec } = model
  const at = (name: string) => `src/${model.module}/model/${name}`
  const expressions = new Expressions(model)
  const modules: Module[] = []
  const all = model.inOrder(spec.views)
  const parts: string[] = []
  const handlers: string[] = []

  for (const view of all) {
    const names = model.viewNames(view)
    const { events, type, whole } = feeding(model, view)
    const identity = model.viewIdentity(view)
    unique(view.name, view.fields.map((field) => camel(field.name)))
    parts.push(
      `${comment(0, ...about(view))}export interface ${names.name} {\n${view.fields
        .map((field) => {
          const words = field.description ?? (isOptional(field) && field.holds !== 'one' ? 'Empty when there are none.' : undefined)
          return `${comment(2, words)}  readonly ${camel(field.name)}${canBeMissing(field) ? '?' : ''}: ${model.coded(field)}\n`
        })
        .join('')}}`,
      `export interface ${names.views} {\n  viewOf(${camel(identity.name)}: ${model.nameOf(identity.type)}): Promise<${names.name} | undefined>\n}`,
    )
    parts.push(whole ? line(0, `export type ${type} = ${whole}`) : union(type, events.map(({ name }) => pascal(name))))

    const derived = view.fields.filter(isDerived)
    for (const field of derived) {
      const name = `${names.name}${pascal(field.name)}Handler`
      handlers.push(name)
      const scenarios = spec.threads.flatMap((thread) => thread.scenarios).filter((scenario) => scenario.kind === 'view' && scenario.then.element === view.logicalId)
      modules.push({
        path: at(`handlers/${name}`),
        header: headers.user,
        owner: 'user',
        elements: [view.logicalId],
        uses: [at('events'), at('values'), at('views')],
        body:
          comment(0, `The View's \`${camel(field.name)}\`, which no Event carries.${field.origin?.note ? ` ${field.origin.note}.` : ''}`, field.description, scenarios.map((scenario) => told(model, scenario, field)).join('\n')) +
          `export class ${name} {\n${line(2, `static handle(_event: ${type}, _before: ${names.name} | undefined): ${model.coded(field)}${canBeMissing(field) ? ' | undefined' : ''} {`)}\n${NOT_WRITTEN(name)}  }\n}`,
      })
    }

    /** The Field as this Event supplies it: one entry, or none. */
    const value = (field: FieldSpec, event: EventSpec): Code[] => {
      if (derived.includes(field)) return [member(camel(field.name), { code: camel(field.name), missing: canBeMissing(field) })]
      const source = sourceFrom(field, event.logicalId)
      return source ? [member(camel(field.name), expressions.mapped(field, source, eventRoot(model, event)))] : []
    }
    const starts = events.filter((event) => view.fields.every((field) => isOptional(field) || isDerived(field) || sourceFrom(field, event.logicalId)))
    const [first, ...others] = starts
    if (!first) throw new GenerationError(`No Event gives ${view.name} every Field that it must have, so nothing can start it.`)
    const made = (event: EventSpec) =>
      object(
        view.fields.flatMap((field) => {
          const own = value(field, event)
          return own.length || !isOptional(field) || field.holds === 'one' ? own : [entry(camel(field.name), '[]')]
        }),
      )
    const started = (event: EventSpec, condition: string) => `  if (${condition}event.type === '${pascal(event.name)}') {\n${line(4, 'return ', made(event))}\n  }\n`
    const cases: { labels: string[]; body: string }[] = []
    for (const event of events.filter((each) => each !== first)) {
      const changed = view.fields.filter((field) => field !== identity).flatMap((field) => value(field, event))
      const body = line(6, 'return ', changed.length ? object(['...view', ...changed]) : 'view')
      const label = `    case '${pascal(event.name)}':\n`
      if (cases.at(-1)?.body === body) cases.at(-1)!.labels.push(label)
      else cases.push({ labels: [label], body })
    }
    const starters = starts.map((event) => spoken(event.name))
    const supplying =
      starters.length === 1
        ? `${starters[0]} supplies every Field the View must have, so it starts the View`
        : `${starters.slice(0, -1).join(', ')}${starters.length > 2 ? ',' : ''} and ${starters.at(-1)} each supply every Field the View must have, so each can start the View`
    parts.push(
      comment(
        0,
        `The View after an Event, with what that Event supplies. ${supplying}; undefined when another Event comes without it.`,
        ...spec.policies.filter((policy) => policy.kind === 'projection' && policy.projects === view.logicalId).map((policy) => `${oneLine(policy.name)}: ${policy.definition ?? policy.purpose ?? ''}`),
      ) +
        `${line(0, `export function ${names.after}(view: ${names.name} | undefined, event: ${type}): ${names.name} | undefined {`)}\n` +
        derived.map((field) => `  const ${camel(field.name)} = ${names.name}${pascal(field.name)}Handler.handle(event, view)\n`).join('') +
        started(first, '') +
        others.map((event) => started(event, '!view && ')).join('') +
        (cases.length ? `  if (!view) return undefined\n  switch (event.type) {\n${cases.map(({ labels, body }) => `${labels.join('')}${body}\n`).join('')}  }\n` : '  return view\n') +
        '}',
    )
  }
  if (all.length)
    modules.push({
      path: at('views'),
      header: headers.generated,
      body: parts.join('\n\n'),
      uses: [at('events'), at('values'), ...handlers.map((name) => at(`handlers/${name}`))],
      elements: all.map(({ logicalId }) => logicalId),
    })

  /* revive */

  const revive = [
    ...spec.aggregates.map((aggregate) => {
      const { state } = model.names(aggregate)
      const code = revived(model, aggregate.fields, isStoredAsClass(aggregate) ? { className: state } : {})
      return line(0, `export const ${camel(aggregate.name)}From = (data: DataOf<${state}>): ${state} => `, answered(code))
    }),
    ...all.map((view) => {
      const { name, from } = model.viewNames(view)
      return line(0, `export const ${from} = (data: DataOf<${name}>): ${name} => `, answered(revived(model, view.fields, {})))
    }),
  ]
  modules.push({
    path: at('revive'),
    header: headers.generated,
    body: `/** Stored data as the model's types again. Only those with functions are made anew. */\n\n${revive.join('\n\n')}`,
    uses: ['src/stored-state/DataOf', at('values'), at('views')],
    elements: [...spec.aggregates, ...all].map(({ logicalId }) => logicalId),
  })
  return modules
}
