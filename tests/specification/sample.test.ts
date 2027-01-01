import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { ContextSpecification } from '../../src/specification/ContextSpecification'
import { problemsIn } from '../../src/specification/problems'

const read = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), 'utf8')
const text = read('samples/ordering.specification.json')
const ordering = () => JSON.parse(text) as ContextSpecification
/** The sample with something changed that its types would not allow. */
const changed = (change: (spec: any) => void) => {
  const spec = ordering()
  change(spec)
  return problemsIn(spec)
}
const named = (group: any[], name: string) => group.find((element) => element.name === name)

describe('The sample', () => {
  it('has nothing wrong', () => {
    expect(problemsIn(ordering())).toEqual([])
  })

  it('has every Command of the reference, with its Fields in order', () => {
    const source = read('reference/src/ordering/model/commands.ts')
    const classes = [...source.matchAll(/class (\w+) extends Command \{\s*constructor\(([\s\S]*?)\n {2}\) \{/g)]
    const inReference = classes.map(([, name, parameters]) => [name, [...parameters!.matchAll(/readonly (\w+)\??:/g)].map(([, field]) => field)])
    expect(Object.fromEntries(inReference)).toEqual(Object.fromEntries(ordering().commands.map((command) => [command.name, command.fields.map(({ name }) => name)])))
  })

  it('has every Event of the reference, with the Fields that it is given in order', () => {
    const source = read('reference/src/ordering/model/events.ts')
    const classes = [...source.matchAll(/class (\w+) extends OrderingEvent \{[\s\S]*?constructor\(([\s\S]*?)\n {2}\) \{/g)]
    const inReference = classes.map(([, name, parameters]) => [name, [...parameters!.matchAll(/readonly (\w+)\??:/g)].map(([, field]) => field)])
    const envelope = ['id', 'namespace', 'occurredOn']
    const inSample = ordering().events.map((event) => [event.name, event.fields.map(({ name }) => name).filter((name) => !envelope.includes(name))])
    expect(Object.fromEntries(inReference)).toEqual(Object.fromEntries(inSample))
  })

  it('has every type of the reference, and the functions on them', () => {
    const source = read('reference/src/ordering/model/values.ts')
    for (const type of ordering().types) {
      expect(source).toMatch(new RegExp(`export (class|interface|type) ${type.name}\\b`))
      if (type.kind !== 'enum') for (const { name } of type.functions) expect(source).toMatch(new RegExp(`^ {2}${name}\\(`, 'm'))
    }
  })

  it('has every scenario that the reference tests, and no other', () => {
    const directory = 'reference/tests/ordering'
    const files = readdirSync(new URL(`../../${directory}`, import.meta.url)).filter((file) => /\.test\.ts$/.test(file) && !/^(ordering|boundaries)\./.test(file))
    const tested = files.flatMap((file) => [...read(`${directory}/${file}`).matchAll(/\bit\((['"])(.*?)\1,/g)].map(([, , name]) => name))
    const modeled = ordering().threads.flatMap((thread) => thread.scenarios.map(({ name }) => name))
    expect(tested.sort()).toEqual(modeled.sort())
  })
})

describe('A Policy, which the sample has none of', () => {
  const withPolicy = (policy: (spec: any) => object) => changed((spec) => spec.policies.push({ logicalId: 'policy-1', name: 'APolicy', ...policy(spec) }))
  const returns = { type: { kind: 'primitive', name: 'boolean' }, holds: 'one' }
  const isSatisfiedBy = (type: string) => ({ id: 'f', name: 'isSatisfiedBy', parameters: [{ id: 'p', name: 'line', type: { kind: 'element', logicalId: type }, holds: 'one' }], returns })

  it('can be a reaction, a rule, or a projection', () => {
    expect(withPolicy((s) => ({ kind: 'reaction', fields: [], receives: [s.events[0].logicalId], issues: [s.commands[0].logicalId] }))).toEqual([])
    expect(withPolicy((s) => ({ kind: 'rule', commands: [s.commands[0].logicalId], functions: [isSatisfiedBy(named(s.types, 'OrderLine').logicalId)] }))).toEqual([])
    expect(withPolicy((s) => ({ kind: 'projection', receives: [s.events[0].logicalId], projects: s.views[0].logicalId }))).toEqual([])
  })

  it('is wrong when what it refers to is not there', () => {
    expect(withPolicy((s) => ({ kind: 'reaction', fields: [], receives: [s.events[0].logicalId], issues: [s.views[0].logicalId] }))).toHaveLength(1)
    expect(withPolicy(() => ({ kind: 'rule', commands: [], functions: [isSatisfiedBy('no')] }))).toHaveLength(1)
    expect(withPolicy((s) => ({ kind: 'projection', receives: [s.events[0].logicalId], projects: s.commands[0].logicalId }))).toHaveLength(1)
  })
})

describe('What is wrong with a specification', () => {
  const breaks: [string, (spec: any) => void, RegExp][] = [
    ['a newer major format', (s) => (s.formatVersion = '2.0'), /can't be read/],
    ['a type that is not there', (s) => (s.types = s.types.filter((t: any) => t.name !== 'Buyer')), /type that is not here/],
    ['a source that is not there', (s) => (s.screens = []), /is mapped from/],
    ['a path that leads nowhere', (s) => (named(s.views, 'OrderStatusView').fields[0].mappedFrom[0].parts[0].to = ['no']), /path to no/],
    ['a Command for no Aggregate', (s) => (s.commands[0].aggregate = 'no'), /refers to no/],
    ['an Event that another context receives, with no contract', (s) => delete named(s.events, 'ReservationRecorded').contract, /has no contract/],
    ['a contract that is not there', (s) => (s.contracts = s.contracts.filter((c: any) => c.name !== 'OrderLine')), /contract is not here/],
    ['the same element twice', (s) => s.commands.push(s.commands[0]), /is there twice/],
    ['two elements with one name', (s) => (s.commands[1].name = s.commands[0].name), /Two of the commands/],
    ['a scenario with a View for its Command', (s) => (s.threads.find((t: any) => t.name === 'Place Order').scenarios[0].when.element = s.views[0].logicalId), /not the right kind/],
    ['an example value of the wrong type', (s) => (example(s).fld_orderPlaced_total = 'many'), /can't be "many"/],
    ['an example value for a Field that is not there', (s) => (example(s).no = 1), /does not have/],
    ['an example value inside another that is of the wrong type', (s) => (example(s).fld_orderPlaced_orderLines[0].quantity = 1.5), /quantity can't be 1.5/],
    ['an example that is not a list where there are several', (s) => (example(s).fld_orderPlaced_orderLines = 1), /is not a list/],
  ]
  /** The values of an Order Placed that some scenario is given. */
  const example = (spec: any) => spec.threads.flatMap((t: any) => t.scenarios).find((s: any) => s.given[0]?.values.fld_orderPlaced_total).given[0].values

  it.each(breaks)('finds %s', (_, change, expected) => {
    expect(changed(change).join('\n')).toMatch(expected)
  })
})
