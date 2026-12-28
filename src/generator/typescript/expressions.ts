import type { FieldPath, FieldSource, FieldSpec, Json, TypeRef } from '../../specification/ContextSpecification'
import { GenerationError } from '../GeneratedFile'
import { canBeMissing, isOptional, type Model } from './Model'
import { answered, array, call, entry, flat, object, quoted, type Code } from './layout'
import { camel, singular } from './names'

/** Code that gives a value, and whether it can be undefined. */
export interface Value {
  readonly code: Code
  readonly missing: boolean
}

/** What a mapping starts from: an element's Fields, and the code that reads each. */
export interface Root {
  readonly name: string
  readonly fields: readonly FieldSpec[]
  read(field: FieldSpec): Value
}

export const rootOf = (name: string, fields: readonly FieldSpec[], member: (field: FieldSpec) => string): Root => ({
  name,
  fields,
  read: (field) => ({ code: member(field), missing: canBeMissing(field) }),
})

/** The code for Mapped From: where a value comes from, whole or piece by piece (D35, D42). */
export class Expressions {
  /** With `making`, an identity inside a structure that its source leaves out is made, where the Domo model says that it is generated. */
  constructor(
    private readonly model: Model,
    private readonly making = false,
  ) {}

  /** The value that `field` takes from `source`. */
  mapped(field: Pick<FieldSpec, 'name' | 'type' | 'holds' | 'traits'>, source: FieldSource, root: Root): Value {
    if ('path' in source) return this.at(source.path, root)
    const value = this.built(field.type, field.holds, source.parts, root, field.name)
    if (field.holds !== 'one' || !isOptional(field as FieldSpec)) return value
    // Built from something that can be missing: then this is missing too.
    const first = this.start(source.parts[0]!.from, root)
    const start = root.read(first)
    return start.missing ? { code: [start.code, ' === undefined ? undefined : ', value.code], missing: true } : value
  }

  private start(path: FieldPath, root: Root): FieldSpec {
    const field = root.fields.find(({ id }) => id === path[0])
    if (!field) throw new GenerationError(`A Field is mapped from one that ${root.name} doesn't have.`)
    return field
  }

  private at(path: FieldPath, root: Root): Value {
    let field = this.start(path, root)
    let { code, missing } = root.read(field)
    for (let step = 1; step < path.length; step++) {
      if (field.holds !== 'one') {
        const item = singular(camel(field.name))
        const inner = this.at(path.slice(step), this.item(item, field.type))
        return { code: [flat(code).includes('??') ? ['(', code, ')'] : code, `.map((${item}) => `, answered(inner.code), ')'], missing }
      }
      const next = this.model.fieldsOf(field.type).find(({ id }) => id === path[step])
      if (!next) throw new GenerationError(`A Field is mapped from inside ${root.name}'s ${field.name}, which doesn't have it.`)
      code = [code, missing ? '?.' : '.', camel(next.name)]
      missing ||= canBeMissing(next)
      field = next
    }
    return { code, missing }
  }

  private item(name: string, type: TypeRef): Root {
    return rootOf(name, this.model.fieldsOf(type), (field) => `${name}.${camel(field.name)}`)
  }

  private built(type: TypeRef, holds: FieldSpec['holds'], parts: readonly { to: FieldPath; from: FieldPath }[], root: Root, name: string): Value {
    if (holds !== 'one') {
      const [prefix, list] = this.listIn(parts[0]!.from, root, name)
      if (parts.some(({ from }) => prefix.some((step, at) => from[at] !== step) || from.length <= prefix.length))
        throw new GenerationError(`The parts of ${name} come from different lists, so they can't be put together.`)
      const item = singular(camel(list.name))
      const inner = parts.map(({ to, from }) => ({ to, from: from.slice(prefix.length) }))
      const each = this.built(type, 'one', inner, this.item(item, list.type), name)
      const from = this.at(prefix, root).code
      return { code: [flat(from).includes('??') ? ['(', from, ')'] : from, `.map((${item}) => `, answered(each.code), ')'], missing: false }
    }
    const made = this.model.typeOf(type)
    if (!made || made.kind === 'enum') throw new GenerationError(`${name} is mapped piece by piece, and its type has no pieces.`)
    return {
      missing: false,
      code: this.structure(type, (field) => {
        const own = parts.filter(({ to }) => to[0] === field.id)
        if (!own.length) return undefined
        const whole = own.find(({ to }) => to.length === 1)
        if (whole) return this.at(whole.from, root)
        return this.built(field.type, field.holds, own.map(({ to, from }) => ({ to: to.slice(1), from })), root, `${name}.${field.name}`)
      }),
    }
  }

  private listIn(path: FieldPath, root: Root, name: string): [FieldPath, FieldSpec] {
    let field: FieldSpec | undefined = this.start(path, root)
    for (let step = 1; field; step++) {
      if (field.holds !== 'one') return [path.slice(0, step), field]
      field = this.model.fieldsOf(field.type).find(({ id }) => id === path[step])
    }
    throw new GenerationError(`${name} holds several, and what it is mapped from does not.`)
  }

  /** A value of a structured type: `new Money(…)` when it has functions, and `{ … }` otherwise. */
  structure(type: TypeRef, valueOf: (field: FieldSpec) => Value | undefined): Code {
    const made = this.model.typeOf(type)
    const values = this.model.fieldsOf(type).map((field) => {
      const value = valueOf(field) ?? (this.making && isMade(field) ? { code: 'uuidv7()', missing: false } : undefined)
      if (!value && !isOptional(field) && field.defaultValue === undefined)
        throw new GenerationError(`Nothing gives ${made!.name} its ${field.name}. Map it, or make it Optional.`)
      return { field, value }
    })
    if (this.model.isClass(made)) return call(`new ${this.model.nameOf(type)}`, inOrder(values.map(({ field }) => field), (field) => values.find((each) => each.field === field)?.value?.code))
    return object(
      values.flatMap(({ field, value }) =>
        value ? [member(camel(field.name), value)] : field.holds !== 'one' ? [`${camel(field.name)}: []`] : field.defaultValue !== undefined ? [entry(camel(field.name), this.literal(field.defaultValue, field))] : [],
      ),
    )
  }

  /** An example value from the model, as the type its Field has. */
  literal(value: Json, field: Pick<FieldSpec, 'type' | 'holds' | 'name'>): Code {
    if (field.holds !== 'one') return array((value as readonly Json[]).map((item) => this.literal(item, { ...field, holds: 'one' })))
    const type = this.model.typeOf(field.type)
    if (!type || type.kind === 'enum') return typeof value === 'string' ? quoted(value) : String(value)
    const given = value as { readonly [name: string]: Json }
    return this.structure(field.type, (inner) => {
      const own = Object.hasOwn(given, inner.name) ? given[inner.name] : undefined
      if (own !== undefined) return { code: this.literal(own, inner), missing: false }
      return isOptional(inner) || inner.defaultValue !== undefined ? undefined : { code: this.literal(this.sample(inner), inner), missing: false }
    })
  }

  /** A value for a Field that the modeler gave no example for, in a test that can't do without one. */
  sample(field: Pick<FieldSpec, 'type' | 'holds' | 'name'>): Json {
    if (field.holds !== 'one') return []
    const type = this.model.typeOf(field.type)
    if (type?.kind === 'enum') return type.values[0]?.name ?? ''
    if (type) return Object.fromEntries(type.fields.filter((inner) => !isOptional(inner)).map((inner) => [inner.name, this.sample(inner)]))
    const coded = this.model.nameOf(field.type)
    if (coded === 'number') return 1
    if (coded === 'boolean') return false
    return coded === 'Timestamp' ? '2026-01-01T00:00:00.000Z' : `${field.name}-1`
  }
}

/** An identity that this context makes, so nothing outside may say what it is. */
const isMade = ({ type, holds, origin }: FieldSpec): boolean => origin?.kind === 'generated' && holds === 'one' && type.kind === 'primitive' && ['Id', 'string'].includes(type.name)

/** The paths inside a type that something outside may fill in, when that is not all of it; undefined when it is. */
export function givable(model: Model, type: TypeRef, inside: readonly TypeRef[] = []): FieldPath[] | undefined {
  if (inside.some((each) => JSON.stringify(each) === JSON.stringify(type))) return undefined
  const fields = model.fieldsOf(type).map((field) => ({ field, own: isMade(field) ? [] : givable(model, field.type, [...inside, type]) }))
  if (fields.every(({ own }) => own === undefined)) return undefined
  return fields.flatMap(({ field, own }) => (own ? own.map((path) => [field.id, ...path]) : [[field.id]]))
}

/** `name: value`, or nothing when the value turns out to be missing. */
export const member = (name: string, { code, missing }: Value): Code =>
  missing ? ['...(', code, ' !== undefined && ', object([entry(name, code)]), ')'] : entry(name, typeof code === 'string' ? code : code)

/** The argument for a Field that is left out before another: an empty list when it holds several, since a list is never missing. */
export const leftOut = (field: FieldSpec): Code => (isOptional(field) && field.holds !== 'one' && field.defaultValue === undefined ? '[]' : 'undefined')

/** Arguments for these Fields, with nothing at the end for those left out. */
export function inOrder(fields: readonly FieldSpec[], valueOf: (field: FieldSpec) => Code | undefined): Code[] {
  const values = fields.map(valueOf)
  const last = values.findLastIndex((value) => value !== undefined)
  return values.slice(0, last + 1).map((value, at) => value ?? leftOut(fields[at]!))
}
