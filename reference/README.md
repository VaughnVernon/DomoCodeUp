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

| Where | Holds | Owner |
| --- | --- | --- |
| `src/ordering/generated/` | Values, Commands, Events, the Order's interface, its own ports, the View, contracts | Generated: rewritten on each run |
| `tests/ordering/generated/` | One test for each of the Event Model's 23 scenarios | Generated |
| `src/ordering/model/` | The Order, its values and Policies, the View's projection, and the ports to other contexts | By hand |
| `src/ordering/application/` | `Orders`, the way in; and the Message Listeners | By hand |
| `src/ordering/infrastructure/` | The repository, the projection's storage, the translation to the Published Language | By hand |
| `src/ordering/ordering.ts` | Wiring | By hand |
| `src/stored-state/` | A base class that belongs in `domo-tactical` | |

Start with `src/ordering/model/OrderActor.ts`, then `tests/ordering/generated/record-reservation.test.ts`.

## Conventions

- **A refusal is returned, not thrown.** `domo-actors` treats a throw as a fault: it logs it, suspends the mailbox, and
  restarts the actor. A shopper who cancels too late is not a fault.
- **An ignored Command succeeds with no Events.**
- **Every structure in the Domain Model is generated as a `…Fields` interface.** One with behavior also has a class by hand
  that implements it. When the model gains a Field, the class stops compiling until someone deals with it.
- **An Optional collection is empty, never missing.** Any other Optional Field may be left out.
- **An Event's `id` is `eventId` in code,** since `Source` in `domo-tactical` has a method named `id`.
- **A shopper's own id comes from the session, never from the request.** `Orders.cancelOrder` and `Orders.statusOf` take it,
  and treat someone else's order as one that does not exist. `cancelUnpaidOrder` checks no owner, and is for Billing's
  listener only.
- **Events are flat; everything else is rich.** The Order puts its values into an Event as scalars and strings, and whatever
  receives the Event builds the types it needs. Only the list of order lines has a type, `OrderedLine`, which is flat too.
- **The Published Language is translated field by field,** so nothing is published by accident.

## What the models do not say yet

`generated/` was checked line by line against the live models on 2026-12-26. A generator that never guesses (D29) could
not have written these lines. Each is marked `NOT YET IN THE MODELS` where it stands.

| In the code | The models say | What would settle it |
| --- | --- | --- |
| `Stage`, for the View's `status` | An Enum in the Domain Model; `string` in the Event Model | An Event Model that can use the Domain Model's Enum (D27) |
| `Id` | Only its name, as a type of Fields | Id as a Field type (D34) |
| Place Order's `OrderedLine` (D37) | `OrderedLine` in the Domain Model; `OrderLine` in the Event Model | Mapped From between two lists of structures |
| Only `backOrdered` can change on an Order Line (D38) | Nothing about which Fields can change | The ReadOnly Trait |
| Flat Events (D35) | Flat in the Domain Model and the contract drafts; the Event Model's still hold the Order's own types | Mapped From a Field inside another |

**Moved out of `generated/`:** the ports to Catalog, Inventory, and Billing, now in `src/ordering/model/ports.ts`. The
Policies say only in prose what they ask for.

**Conventions, not guesses.** The generator would do these the same way for any model: `Rejection` and `Decision`, method
names taken from Commands, the repository's and publisher's ports, `eventId`, and a contract's `type` and `version`.

**Provisional:** `consumed-events.ts`, until those contexts publish contracts (open question 6).

## Left out

An HTTP adapter, PostgreSQL wiring, and a message broker. Events are handed on within the process after they are saved,
so one can be lost if the process stops in between. The store has them, but nothing reads them from there yet.
