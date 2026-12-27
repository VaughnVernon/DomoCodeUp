import { GenerationError } from '../GeneratedFile'

const RESERVED = new Set(
  ('await break case catch class const continue debugger default delete do else enum export extends false finally for function if ' +
    'implements import in instanceof interface let new null package private protected public return static super switch this throw true try ' +
    'typeof undefined var void while with yield arguments eval').split(' '),
)

/** The parts of a name, whether it was written `Back-Order Filled`, `BackOrderFilled`, or `back_order_filled`. */
export function wordsOf(name: string): string[] {
  return name
    .normalize('NFC')
    .replace(/['’]/g, '')
    .replace(/(\p{Ll}|\p{Nd})(\p{Lu})/gu, '$1 $2')
    .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
    .split(/[^\p{L}\p{Nd}]+/u)
    .filter(Boolean)
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

/** A type's name. A name that is one already is kept as the modeler wrote it. */
export function pascal(name: string): string {
  const made = /^\p{Lu}[\p{L}\p{Nd}]*$/u.test(name) ? name : wordsOf(name).map(capital).join('')
  if (!/^\p{L}/u.test(made)) throw new GenerationError(`"${name}" can't be the name of a type: it has to start with a letter.`)
  return made
}

/** A member's or a variable's name. */
export function camel(name: string): string {
  const [first, ...rest] = wordsOf(name)
  const made = /^\p{Ll}[\p{L}\p{Nd}]*$/u.test(name) ? name : (first ?? '').toLowerCase() + rest.map(capital).join('')
  if (!/^\p{L}/u.test(made)) throw new GenerationError(`"${name}" can't be the name of a member: it has to start with a letter.`)
  return RESERVED.has(made) ? `${made}_` : made
}

export const kebab = (name: string): string => wordsOf(name).join('-').toLowerCase()

/** As people read it: `Back Order Filled`. */
export const spoken = (name: string): string => wordsOf(name).join(' ')

export function plural(name: string): string {
  if (/[^aeiou]y$/.test(name)) return `${name.slice(0, -1)}ies`
  return /(s|x|z|ch|sh)$/.test(name) ? `${name}es` : `${name}s`
}

/** One of several: `orderLines` gives `orderLine`. */
export function singular(name: string): string {
  if (/ies$/.test(name)) return `${name.slice(0, -3)}y`
  if (/(s|x|z|ch|sh)es$/.test(name)) return name.slice(0, -2)
  return /[^s]s$/.test(name) ? name.slice(0, -1) : `${name}Item`
}
