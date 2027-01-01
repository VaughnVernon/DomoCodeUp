import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { generateContext, generateDocuments } from '../../src/generator/generate'
import type { ContextSpecification } from '../../src/specification/ContextSpecification'
import { generateInto } from '../../src/project/generateInto'
import { emptyProject, withDependencies } from '../project/projects'
import { errorsIn } from './compiled'
import { lending } from './lending'
import { documents, ordering } from './ordering'

const file = (files: readonly { path: string; content: string }[], path: string) => files.find((each) => each.path === path)?.content ?? ''
/** A specification with something changed that its types would not allow. */
const changed = (spec: ContextSpecification, change: (spec: any) => void) => {
  change(spec)
  return spec
}
const named = (group: any[], name: string) => group.find((element) => element.name === name)

describe('Ordering', () => {
  it('is generated as the reference has it, except for what is in `handlers`', () => {
    const files = [...generateContext(ordering()), ...generateDocuments(documents())].filter(({ owner }) => owner === 'codeup')
    expect(files).toHaveLength(40)
    for (const { path, content } of files) expect(content, path).toBe(readFileSync(join('reference', path), 'utf8'))
  })

  it('gives the same bytes, whatever order the elements are in', () => {
    const spec = ordering() as any
    for (const group of ['events', 'commands', 'automations', 'consumedEvents']) spec[group].reverse()
    expect(generateContext(spec)).toEqual(generateContext(ordering()))
  })

  it('compiles before any handler is written', () => {
    const project = withDependencies(emptyProject())
    generateInto(project, { specifications: [ordering()] })
    expect(errorsIn(project)).toEqual([])
  })

  it("keeps the name of a View's Events, which its handlers use, when it starts or stops reading every one", () => {
    const fewer = changed(ordering(), (spec) => {
      const view = named(spec.views, 'OrderStatusView')
      const rejected = named(spec.events, 'OrderRejected').logicalId
      view.projectedFrom = view.projectedFrom.filter((id: string) => id !== rejected)
    })
    const all = [ordering(), fewer].map((spec) => generateContext(spec))
    const views = all.map((files) => file(files, 'src/ordering/model/views.ts'))
    expect(views[0]).toContain('export type OrderStatusViewEvent = OrderEvent\n')
    expect(views[1]).toMatch(/export type OrderStatusViewEvent =\n {2}\| /)
    const [before, after] = all.map((files) => file(files, 'src/ordering/model/handlers/OrderStatusViewStatusHandler.ts'))
    expect(before).toContain('_event: OrderStatusViewEvent')
    expect(after).toBe(before)
  })

  it("tells a View's handler that a list is empty where a scenario gives none of it", () => {
    const handler = file(generateContext(ordering()), 'src/ordering/model/handlers/OrderStatusViewFilledLinesHandler.ts')
    expect(handler).toContain('- Placed: given Order Placed; then empty.')
    expect(handler).not.toContain('missing')
  })

  it('has a skill for Claude Code that is the same for every project, and says nothing of the models', () => {
    const skill = (spec: ContextSpecification) => file(generateContext(spec), '.claude/skills/codeup/SKILL.md')
    expect(skill(ordering())).toMatch(/^---\nname: codeup\n/)
    expect(skill(lending())).toBe(skill(ordering()))
    // Place Order is only its example of a Thread's name.
    expect(skill(ordering())).not.toMatch(/Harborline|Ordering|OrderPlaced|logical-|dcu_/)
  })

  it('compiles when an Optional List comes before a Field that is required', () => {
    const project = withDependencies(emptyProject())
    const spec = changed(ordering(), (spec) => {
      const { fields } = named(spec.commands, 'RecordReservation')
      const list = fields.findIndex(({ name }: any) => name === 'backOrderedLines')
      fields.unshift(...fields.splice(list, 1))
    })
    generateInto(project, { specifications: [spec] })
    expect(errorsIn(project)).toEqual([])
    expect(readFileSync(join(project, 'tests/ordering/examples.ts'), 'utf8')).toContain('new RecordReservation([], orderId,')
  })

  it('takes from the browser only what a screen gives, and never an identity that this context makes', () => {
    const files = generateContext(ordering())
    expect(file(files, 'src/ordering/application/requests.ts')).not.toContain('lineId')
    expect(file(files, 'src/ordering/application/Orders.ts')).toContain('lineId: uuidv7(),')
  })

  describe('with a Command mapped from what its screen has from the session', () => {
    const service = (spec: ContextSpecification) => file(generateContext(spec), 'src/ordering/application/Orders.ts')
    /** As a person would map it: the screen has the session, and the Command only takes what the screen has. */
    const mapped = (more: (spec: any, buyer: any) => void = () => {}) =>
      changed(ordering(), (spec) => {
        const buyer = named(named(spec.commands, 'CancelOrder').fields, 'buyer')
        const screen = named(spec.screens, 'OrderStatusScreen')
        delete buyer.origin
        buyer.mappedFrom = [{ element: screen.logicalId, path: [named(screen.fields, 'buyer').id] }]
        more(spec, buyer)
      })

    it('generates the same as when the Command says so itself', () => {
      expect(generateContext(mapped())).toEqual(generateContext(ordering()))
    })

    it('never asks the browser for it, when the Command takes only part of it', () => {
      const spec = mapped((spec, buyer) => {
        buyer.type = { kind: 'primitive', name: 'Id' }
        buyer.mappedFrom[0].path.push('fld_buyer_id')
        named(named(spec.events, 'OrderCanceled').fields, 'buyerId').mappedFrom[0].path.pop()
        for (const { when } of spec.threads.flatMap(({ scenarios }: any) => scenarios)) if (when?.values[buyer.id]) when.values[buyer.id] = when.values[buyer.id].id
      })
      expect(service(spec)).toContain('cancelOrder(buyer: Id, orderId: OrderId, reason: string)')
    })

    it('passes on what a listener says of the person, where it does', () => {
      const spec = mapped((spec, buyer) => {
        const listener = named(spec.automations, 'PaymentDeclinedListener')
        const event = named(spec.consumedEvents, 'PaymentDeclined')
        event.fields.push({ ...buyer, id: 'declined.buyer', mappedFrom: undefined })
        listener.fields.push({ ...buyer, id: 'listener.buyer', mappedFrom: [{ element: event.logicalId, path: ['declined.buyer'] }] })
        buyer.mappedFrom.push({ element: listener.logicalId, path: ['listener.buyer'] })
      })
      expect(service(spec)).toContain('For Payment Declined, which says buyer. Never offer this to a person: theirs comes from the session.')
      expect(file(generateContext(spec), 'src/ordering/application/listeners.ts')).toContain('this.orders.cancelOrderOnPaymentDeclined(event.orderId, event.buyer, event.reason)')
      const project = withDependencies(emptyProject())
      generateInto(project, { specifications: [spec] })
      expect(errorsIn(project)).toEqual([])
    })

    it('is refused when a person could enter it on another screen', () => {
      const spec = mapped((spec, buyer) => {
        const command = named(spec.commands, 'CancelOrder').logicalId
        spec.screens.push({ logicalId: 'desk', name: 'Desk', fields: [{ ...buyer, id: 'desk.buyer', mappedFrom: undefined }], shows: [], issues: [command], usedBy: ['Clerk'] })
        buyer.mappedFrom.push({ element: 'desk', path: ['desk.buyer'] })
      })
      expect(() => generateContext(spec)).toThrow("CancelOrder.buyer comes partly from the session and partly from what a person enters, which can't be generated yet.")
    })
  })

  it('gives a Domain Service to the Command that asks it, and to no other', () => {
    const actor = file(generateContext(ordering()), 'src/ordering/model/OrderActor.ts')
    expect(actor.match(/this\.orderPricing/g)).toHaveLength(1)
    expect(actor).toContain('this.apply(await PlaceOrderHandler.handle(this.state(), this.orderId, command, this.orderNumberProvider, this.orderPricing))')
  })
})

describe('A context with what Ordering does not have', () => {
  const files = generateContext(lending())
  const at = (path: string) => file(files, `src/book-lending/${path}`)

  it('compiles before any handler is written', () => {
    const project = withDependencies(emptyProject())
    generateInto(project, { specifications: [lending()] })
    expect(errorsIn(project)).toEqual([])
  })

  it('shares a project with another, each in its own directory', () => {
    const project = withDependencies(emptyProject())
    generateInto(project, { specifications: [lending(), ordering()], documents: documents() })
    expect(errorsIn(project)).toEqual([])
  })

  it('has a Policy that asks its handler whether to act only when it has something to decide by', () => {
    expect(at('application/policies.ts')).toContain('await this.copies.markOnLoan(new MarkOnLoan(event.copyId))')
    expect(at('application/policies.ts')).toContain('if (!MarkWhenLentHandler.handle(event)) return')
    expect(at('book-lending.ts')).toContain("if (event.type === 'CopyLent') await markWhenLent.when(event)")
  })

  it('has a class for a rule with functions, and puts the words of every rule where its Command is decided', () => {
    expect(at('model/rules.ts')).toContain('static isSatisfiedBy(loans: readonly Terms[]): boolean')
    expect(at('model/rules.ts')).not.toContain('NoReferenceBooks')
    const handler = at('model/handlers/LendCopyHandler.ts')
    expect(handler).toContain('Rule: Loan Limit. Five at a time.')
    expect(handler).toContain('Rule: No Reference Books. They stay in the library.')
  })

  it('takes only what the screen gives of a Field that is loaded', () => {
    expect(at('application/requests.ts')).toContain('readonly terms: { readonly period: { readonly days: number } }')
  })

  it("has a place to write what a Domain Service does, and what stands in for it in the tests", () => {
    expect(at('model/services.ts')).toContain('mayBorrow(on: Timestamp): Promise<boolean>')
    expect(at('infrastructure/handlers/MemberStandingHandler.ts')).toContain('async remember(): Promise<void> {')
    expect(at('model/handlers/LendCopyHandler.ts')).toContain('static async handle(')
    expect(at('model/handlers/MarkOnLoanHandler.ts')).not.toContain('async')
  })

  it('has no way for a person to ask for a View that no screen shows', () => {
    const files = generateContext(changed(lending(), (spec) => (spec.screens = spec.screens.map((screen: any) => ({ ...screen, shows: [] })))))
    expect(files.some(({ path }) => path.endsWith('AccessHandler.ts'))).toBe(false)
    expect(file(files, 'src/book-lending/application/Copies.ts')).not.toContain('viewOf')
    // It is still kept up to date.
    expect(file(files, 'src/book-lending/book-lending.ts')).toContain('shelfs.when(event)')
  })

  it('leaves it to the user who may see a View that a screen shows, when the Domo models do not say', () => {
    expect(at('application/Copies.ts')).toContain('return view && ShelfAccessHandler.handle(view, viewer) ? view : undefined')
    expect(at('application/handlers/ShelfAccessHandler.ts')).toContain('throw new Error(')
  })

  it("can't be broken by the words in a model", () => {
    expect(at('model/values.ts')).toContain("'Good' | \"Reader's Copy\"")
    expect(at('model/values.ts')).not.toContain('A second paragraph')
    expect(at('model/values.ts')).not.toContain('```domo')
  })
})

describe('What would need a guess', () => {
  const refused = (change: (spec: any) => void, spec: () => ContextSpecification = ordering) => expect(() => generateContext(changed(spec(), change)))

  it('stops, and says what to change', () => {
    refused((spec) => (spec.settings.language = 'java')).toThrow("Java can't be generated yet")
    refused((spec) => (spec.settings.persistence = 'event-sourced')).toThrow("An event-sourced context can't be generated yet")
    refused((spec) => (named(spec.automations, 'StockReservedListener').kind = 'saga')).toThrow("StockReservedListener is a saga, which can't be generated yet")
    refused((spec) => delete named(spec.automations, 'StockReservedListener').fields[0].mappedFrom).toThrow('StockReservedListener.orderId says nothing about where it comes from')
    refused((spec) => named(spec.commands, 'CancelOrder').fields.find((field: any) => field.name === 'buyer').traits.splice(0)).toThrow('needs its buyer from the session, and there is none')
    refused((spec) => (named(spec.types, 'Product').name = 'Promise')).toThrow('Promise is a name that generated code uses already')
    refused((spec) => (named(spec.types, 'Product').name = 'Order State')).toThrow('OrderState')
    refused((spec) => (named(spec.types, 'Product').name = '2nd')).toThrow('it has to start with a letter')
  })

  it('stops for a specification with something wrong in it', () => {
    refused((spec) => (spec.commands[0].aggregate = 'nowhere')).toThrow("The specification can't be used")
  })
})
