# The reference: Ordering

The code CodeUp! generates for Harborline Goods' Ordering. It was written by hand first (Phase 0 of
[the plan](../docs/working/CODEUP-PLAN.md)), and the generator was then measured against it. Now `npm run reference`, in the directory above,
writes everything here but the handlers, `ordering.test.ts`, and this file. A test there compares the two.

```
npm ci
npm test
npm run typecheck
```

⚠️ Use `npm ci`. npm 10.9.0 fails to resolve vitest 4.1 on its own ("reading 'edgesOut'"); the lock file was made with
npm 11.

**Everything is generated and rewritten on each run, except what is in a `handlers` directory** (D39). That is the user's:
CodeUp! creates a handler that is missing, and never changes one that is there.

| Where | Holds |
| --- | --- |
| `src/ordering/model/` | The Order, its values, Commands, Events, and View |
| **`src/ordering/model/handlers/`** | **What each Command and function decides, and the View's stage** |
| `src/ordering/application/` | `Orders`, the way in; and the Message Listeners |
| `src/ordering/contracts/` | The Published Language, and the Events that Ordering receives |
| `src/ordering/infrastructure/` | The repository, the projection's storage, the translation to the Published Language |
| **`src/ordering/infrastructure/handlers/`** | **Order Pricing, which queries the Catalog; and Order Number Provider** |
| `src/ordering/ordering.ts` | Wiring |
| `codeup.json` | What was generated, from which models, so that the next run can tell what changed |
| `src/stored-state/` | A base class that belongs in `domo-tactical` |
| `.claude/skills/codeup/` | How Claude Code writes the handlers, when it is asked to |
| `docs/adr/`, `docs/glossary/` | Ordering's decisions and its Glossary (D51) |
| `tests/ordering/` | One test for each of the Event Model's 34 scenarios, and the boundaries. `ordering.test.ts` is by hand |
| **`tests/ordering/handlers/`** | **What the two Domain Services answer in those tests** |

Start with `src/ordering/model/OrderActor.ts`, then `src/ordering/model/handlers/RecordReservationHandler.ts` and
`tests/ordering/record-reservation.test.ts`.

## Conventions

- **A refusal is returned, not thrown.** `domo-actors` treats a throw as a fault: it logs it, suspends the mailbox, and
  restarts the actor. A shopper who cancels too late is not a fault.
- **An ignored Command succeeds with no Events.**
- **A handler returns `accepted`, `ignored`, or `refused`,** and does no I/O itself. Place Order's
  asks two Domain Services, Order Pricing and then Order Number Provider, and waits for their answers (D54). It is given a copy of the Order, so it can change
  what is not ReadOnly, and nothing it does counts until the Order is saved.
- **A structure in the Domain Model is generated as an interface,** or as a class when the model declares functions on it (D40): `Money`,
  `OrderLine`, and `OrderStatus`. The Order's is `OrderState`, since `Order` is what receives its Commands.
- **Each function has a handler of its own,** such as `OrderStatusReachHandler`, so that one added to the model later never needs a change
  to a file that is the user's.
- **Stored data has no functions,** so `revive.ts` makes the model's types from it again whenever it is read.
- **A price from the browser is only compared,** never charged. When one isn't the Catalog's, the Order emits Order Rejected and is saved
  as Rejected, and `Orders.placeOrder` answers with that Event, so the shopper can be shown each price as it is now (D22, D54).
- **Ordering asks nothing of Inventory or Billing** (D44). It publishes what happened, and each has a listener that acts on it.
- **An Optional collection is empty, never missing.** Any other Optional Field may be left out.
- **An identity is a UUIDv7,** and what people read is another Field (D61): an Order has an `orderId` and an `orderNumber`, and is only ever
  found by its id. Each Event has an id of its own.
- **An Event's `id` is `eventId` in code,** since `Source` in `domo-tactical` has a method named `id`.
- **A shopper's own id comes from the session, never from the request.** `Orders.cancelOrder` and
  `Orders.viewOrderStatus` take it, and someone else's order is treated as one that does not exist. The View's check is
  generated, from the screen's `buyer` (D41).
  `cancelOrderOnPaymentDeclined` names no buyer to check, and is for Billing's listener only.
- **Events are flat; everything else is rich.** The Order puts its values into an Event as scalars and strings, and whatever
  receives the Event builds the types it needs. Only the list of order lines has a type, `OrderedLine`, which is flat too.
- **The Published Language is translated field by field,** so nothing is published by accident.

## What the Domo models do not say yet

The Commands, Events, values, and View match the live Domo models (2026-12-27), and so does where each Field comes from. What they
don't say is in `handlers`:

- **The View's stage after each Event.** `status` is Derived, so `OrderStatusViewStatusHandler` decides it. The rest of the View is
  generated from its Mapped Froms.
- **How Order Pricing asks the Catalog.** The Domo models say what the Order asks of Order Pricing, not how that reaches the Catalog.
  `OrderPricingHandler` has the query, the Catalog's View, and its translation into Ordering's Product. What sends it, such as HTTP, is left out.
- **What an order number looks like, and where the next one comes from.** `OrderNumberProviderHandler` has Harborline's format, and asks for a
  sequence, such as a database's. The sequence is left out.
- **What the Domain Services answer in each scenario,** which is in `OrderPricingStandIn` and `OrderNumberProviderStandIn`.

**Conventions, not guesses.** The generator would do these the same way for any model: `Rejection` and `Decision`, `Result`,
the Event that supplies every Field a View must have starts that View, method names taken from Commands, a method such as `cancelOrderOnPaymentDeclined` for a Command that another context's Event
leads to without a shopper, the repository's and publisher's ports, `eventId`, and a contract's `type` and `version`.

**Provisional:** `consumed-events.ts`, until those contexts publish contracts (open question 6).

## Left out

An HTTP adapter, PostgreSQL wiring, and a message broker. Events are handed on within the process after they are saved,
so one can be lost if the process stops in between. The store has them, but nothing reads them from there yet.
