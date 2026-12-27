# The reference: Ordering

The code CodeUp! should generate for Harborline Goods' Ordering, written by hand from its models (Phase 0 of
[the plan](../docs/working/CODEUP-PLAN.md)). Everything CodeUp! generates later is measured against it.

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
| `src/ordering/model/` | The Order, its values, Commands, Events, View, and Policies, and the ports to Inventory and Billing |
| **`src/ordering/model/handlers/`** | **What each Command, Policy, and function decides, how Events change the View, and the port to the Catalog** |
| `src/ordering/application/` | `Orders`, the way in; and the Message Listeners |
| **`src/ordering/application/handlers/`** | **How a request becomes Place Order** |
| `src/ordering/contracts/` | The Published Language, and the Events that Ordering receives |
| `src/ordering/infrastructure/` | The repository, the projection's storage, the translation to the Published Language |
| `src/ordering/ordering.ts` | Wiring |
| `src/stored-state/` | A base class that belongs in `domo-tactical` |
| `tests/ordering/` | One test for each of the Event Model's 31 scenarios, and the boundaries. `ordering.test.ts` is by hand |

Start with `src/ordering/model/OrderActor.ts`, then `src/ordering/model/handlers/RecordReservationHandler.ts` and
`tests/ordering/record-reservation.test.ts`.

## Conventions

- **A refusal is returned, not thrown.** `domo-actors` treats a throw as a fault: it logs it, suspends the mailbox, and
  restarts the actor. A shopper who cancels too late is not a fault.
- **An ignored Command succeeds with no Events.**
- **A handler returns `accepted`, `ignored`, or `refused`,** and does no I/O. It is given a copy of the Order, so it can change
  what is not ReadOnly, and nothing it does counts until the Order is saved.
- **A structure in the Domain Model is generated as an interface,** or as a class when the model declares functions on it (D40): `Money`,
  `OrderLine`, and `OrderStatus`. The Order's is `OrderState`, since `Order` is what receives its Commands.
- **Each function has a handler of its own,** such as `OrderStatusReachHandler`, so that one added to the model later never needs a change
  to a file that is the user's.
- **Stored data has no functions,** so `revive.ts` makes the model's types from it again whenever it is read.
- **A Policy's handler only says whether to act** (D44). What it asks, and of whom, is generated from the Event Model.
- **An Optional collection is empty, never missing.** Any other Optional Field may be left out.
- **An Event's `id` is `eventId` in code,** since `Source` in `domo-tactical` has a method named `id`.
- **A shopper's own id comes from the session, never from the request.** `Orders.cancelOrder` and
  `Orders.viewOrderStatus` take it, and someone else's order is treated as one that does not exist. The View's check is
  generated, from the screen's `buyer` (D41).
  `cancelOrderOnPaymentDeclined` names no buyer to check, and is for Billing's listener only.
- **Events are flat; everything else is rich.** The Order puts its values into an Event as scalars and strings, and whatever
  receives the Event builds the types it needs. Only the list of order lines has a type, `OrderedLine`, which is flat too.
- **The Published Language is translated field by field,** so nothing is published by accident.

## What the models do not say yet

The Commands, Events, values, and View match the live models (2026-12-26). A generator that never guesses (D29) still could not
know three things, because a Field can have only one Mapped From (D42, piece 10 of the brief):

| In the code | The models say |
| --- | --- |
| Every Event finds its Order Status View by `orderNumber` (`OrderStatusProjectionActor`) | Only that Order Placed supplies it |
| Back-Order Fill Recorded supplies the View's `backOrderedLines`, and what Capture On Reservation decides by (`policies.ts`) | Only that Reservation Recorded does |
| Payment Declined supplies Cancel Order's `orderNumber` and `reason` (`listeners.ts`) | Only that the screen does |

**In `handlers`, because the models don't say them:** the port to the Catalog, and the View's stage after each Event.

**To confirm when the generator is written:** that the models say enough to know that Place Order needs the Catalog, and which
Fields come from the session. `application/Orders.ts` depends on both.

**Conventions, not guesses.** The generator would do these the same way for any model: `Rejection` and `Decision`, `Result`,
method names taken from Commands, a method such as `cancelOrderOnPaymentDeclined` for a Command that another context's Event
leads to without a shopper, the repository's and publisher's ports, `eventId`, and a contract's `type` and `version`.

**Provisional:** `consumed-events.ts`, until those contexts publish contracts (open question 6).

## Left out

An HTTP adapter, PostgreSQL wiring, and a message broker. Events are handed on within the process after they are saved,
so one can be lost if the process stops in between. The store has them, but nothing reads them from there yet.
