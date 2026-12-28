import { describe, expect, it } from 'vitest'
import { generateContext } from '../../src/generator/generate'
import type { ContextSpecification } from '../../src/specification/ContextSpecification'
import { problemsIn } from '../../src/specification/problems'
import { ordering } from '../generator/ordering'

const ABOUT_THE_EVENT = ['id', 'namespace', 'occurredOn']
const withoutAggregate = ({ aggregate: _, ...rest }: any) => ({ ...rest, stream: 'stream_order' })

/** Ordering as it would be if nobody had drawn the Order: its Commands decide from a stream (D58). */
function withAStream(change: (spec: any) => void = () => {}): ContextSpecification {
  const spec = structuredClone(ordering()) as any
  const order = spec.aggregates[0].logicalId
  const state = new Map<string, any>()
  for (const event of spec.events)
    for (const { id, name, type, holds } of event.fields) {
      if (ABOUT_THE_EVENT.includes(name)) continue
      if (!state.has(name)) state.set(name, { name, type, holds, from: [] })
      state.get(name).from.push({ event: event.logicalId, field: id })
    }
  spec.streams = [{ id: 'stream_order', name: 'Order', identity: 'orderId', state: [...state.values()] }]
  spec.commands = spec.commands.map(withoutAggregate)
  spec.events = spec.events.map(withoutAggregate)
  spec.aggregates = []
  spec.services = []
  spec.types = spec.types.map(({ aggregate: _, ...type }: any) => type)
  // What was mapped through the Order would be mapped some other way.
  const isOrders = ({ element }: any) => element === order
  for (const { fields } of [...spec.commands, ...spec.events, ...spec.views, ...spec.screens, ...spec.automations, ...spec.consumedEvents])
    for (const field of fields) if (field.mappedFrom?.some(isOrders)) delete field.mappedFrom
  const kept = new Set([...spec.commands, ...spec.events, ...spec.views, ...spec.screens, ...spec.automations].map(({ logicalId }: any) => logicalId))
  for (const thread of spec.threads) thread.elements = thread.elements.filter((id: string) => kept.has(id))
  change(spec)
  return spec
}

describe('Commands with no Aggregate', () => {
  it('decide from a stream, whose state is what its Events say', () => {
    const spec = withAStream()
    expect(problemsIn(spec)).toEqual([])
    expect(spec.streams[0]!.state.map(({ name }) => name).sort()).toEqual(
      ['backOrderedLines', 'buyerId', 'filledLines', 'orderId', 'orderLines', 'orderNumber', 'paymentId', 'priceDifferences', 'reason', 'reservationId', 'shipmentId', 'totalInCents'],
    )
  })

  it.each<[string, (spec: any) => void, string]>([
    ['a Command with neither', (spec) => delete spec.commands[0].stream, 'needs an Aggregate or a stream, and not both.'],
    ['a Command with both', (spec) => (spec.commands[0].aggregate = 'x'), 'needs an Aggregate or a stream, and not both.'],
    ['a stream that is not there', (spec) => (spec.events[0].stream = 'other'), 'which is not a stream here.'],
    ['an identity that is not in the state', (spec) => (spec.streams[0].identity = 'number'), "Order's identity is number, which its state does not have."],
    ['an Event that does not say which one', (spec) => spec.streams[0].state.find((field: any) => field.name === 'orderId').from.pop(), 'does not say which Order it is about.'],
    ['a value of another type', (spec) => (spec.streams[0].state.find((field: any) => field.name === 'reason').holds = 'list'), 'Order.reason is not the type that OrderCanceled.reason is.'],
    ['a type of its own that is not there', (spec) => (spec.streams[0].type = 'x'), "Order's state has a type that is not here: x."],
    ['a value from no Event', (spec) => (spec.streams[0].state[0].from = []), 'comes from no Event.'],
  ])('are refused with %s', (_, change, message) => {
    expect(problemsIn(withAStream(change)).join('\n')).toContain(message)
  })

  it("can't be generated yet, which is said plainly", () => {
    expect(() => generateContext(withAStream())).toThrow("Ordering has Commands that no Aggregate handles, and those can't be generated yet.")
  })
})
