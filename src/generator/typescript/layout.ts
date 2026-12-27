import type { Json } from '../../specification/ContextSpecification'

const WIDTH = 140

/** Code that is laid out on one line when it fits, and broken at its brackets when it doesn't. */
export type Code = string | Bracket | readonly Code[]
interface Bracket {
  readonly open: string
  readonly items: readonly Code[]
  readonly close: string
  readonly pad: string
}

const isBracket = (code: Code): code is Bracket => typeof code === 'object' && 'open' in code
const isList = (code: Code): code is readonly Code[] => Array.isArray(code)

const bracket = (open: string, items: readonly Code[], close: string, pad = ''): Code => (items.length ? { open, items, close, pad } : open + close)
export const call = (name: string, items: readonly Code[]): Code => [name, bracket('(', items, ')')]
export const array = (items: readonly Code[]): Code => bracket('[', items, ']')
export const object = (entries: readonly Code[]): Code => bracket('{', entries, '}', ' ')
/** An object that an arrow function answers. */
export const answered = (code: Code): Code => (isBracket(code) && code.open === '{' ? { ...code, open: '({', close: '})' } : code)
export const entry = (name: string, value: Code): Code => (value === name ? name : [`${name}: `, value])

export const flat = (code: Code): string =>
  typeof code === 'string' ? code : isBracket(code) ? code.open + code.pad + code.items.map(flat).join(', ') + code.pad + code.close : code.map(flat).join('')

/** The code from this column on. Its first line is not indented; the others are. */
export function laidOut(code: Code, indent = 0, column = indent): string {
  const oneLine = flat(code)
  if (column + oneLine.length <= WIDTH || typeof code === 'string') return oneLine
  if (isList(code)) {
    const at = code.findLastIndex((part) => isBracket(part) || isList(part))
    if (at < 0) return oneLine
    const before = code.slice(0, at).map(flat).join('')
    const after = code.slice(at + 1).map(flat).join('')
    return before + laidOut(code[at]!, indent, Math.max(column + before.length, WIDTH - flat(code[at]!).length + 1)) + after
  }
  const last = code.items.at(-1)!
  const others = code.items.slice(0, -1).map((item) => `${flat(item)}, `).join('')
  // `call({` … `})` rather than a line for the one thing inside.
  if (code.open === '(' && isBracket(last) && column + others.length + 2 <= WIDTH)
    return code.open + others + laidOut(last, indent, WIDTH) + code.close
  const inner = ' '.repeat(indent + 2)
  return `${code.open}\n${code.items.map((item) => `${inner}${laidOut(item, indent + 2)},\n`).join('')}${' '.repeat(indent)}${code.close}`
}

/** A statement or a member, at this indent. */
export const line = (indent: number, ...code: Code[]): string => ' '.repeat(indent) + laidOut(code, indent)

export const quoted = (text: string): string => {
  const escaped = JSON.stringify(text).slice(1, -1).replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')
  // JSON escapes `"`. Use the quote that needs no escape, as a person would.
  return text.includes("'") && !text.includes('"') ? `"${escaped}"` : `'${escaped.replace(/\\"/g, '"').replace(/'/g, "\\'")}'`
}

export const literal = (value: Json): Code => {
  if (typeof value === 'string') return quoted(value)
  if (value === null || typeof value !== 'object') return String(value)
  if (Array.isArray(value)) return array(value.map(literal))
  return object(Object.entries(value).map(([name, inner]) => [`${/^[A-Za-z_$][\w$]*$/.test(name) ? name : quoted(name)}: `, literal(inner)]))
}

/** Words from a model, inside a comment. They can't end it. */
const safe = (text: string): string => text.replace(/\*\//g, '*\\/').replace(/[\u2028\u2029]/g, ' ')
export const oneLine = (text: string): string => safe(text).replace(/\s+/g, ' ').trim()
export const firstParagraph = (text: string | undefined): string => (text ?? '').trim().split(/\n\s*\n/)[0]!.trim()

/** A doc comment of its paragraphs, or nothing when they are all empty. Lines inside a paragraph are kept. */
export function comment(indent: number, ...paragraphs: (string | undefined)[]): string {
  const texts = paragraphs.map((text) => safe(text ?? '').trim()).filter(Boolean)
  if (!texts.length) return ''
  const margin = ' '.repeat(indent)
  const only = `${margin}/** ${texts[0]} */\n`
  if (texts.length === 1 && !texts[0]!.includes('\n') && only.length <= WIDTH + 1) return only
  const lines = texts.flatMap((text, at) => [...(at ? [''] : []), ...text.split('\n').flatMap((each) => wrapped(each, 117 - indent))])
  return `${margin}/**\n${lines.map((each) => `${margin} *${each ? ` ${each}` : ''}\n`).join('')}${margin} */\n`
}

function wrapped(text: string, width: number): string[] {
  const hanging = /^\s*(- )?/.exec(text)![0].length
  const lines: string[] = []
  let current = ''
  for (const word of text.trimEnd().split(/(?<=\S) +/)) {
    if (current.trim() && current.length + 1 + word.length > width) {
      lines.push(current)
      current = ' '.repeat(hanging) + word
    } else current = current ? `${current} ${word}` : word
  }
  return [...lines, current]
}
