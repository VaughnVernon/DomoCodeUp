# Publisher and consumer contracts: draft design

**A draft for Vaughn to review (2026-12-29). Nothing here is decided or built,** and it is on hold until Vaughn takes it up. "Contracts between contexts" in the plan's Phases has the steps
from here to finished. It answers question 6 in `CODEUP-PLAN.md`, and says what Phase 4
needs. Decisions that already exist are given by their numbers there.

## The idea in one paragraph

A contract belongs to the context that defines it. Any other context that uses it **records that use:** which contract, at which version, and which of
its Fields. The record is a reference and never a copy. Everything else comes from it: CodeUp! generates the consumer's side from the real contract, the
readiness report compares both sides before any code is generated, consumers learn of newer versions, and a publisher sees who depends on a contract before
changing it.

## What there is today

Read in both repositories on 2026-12-29.

| Part | Today |
| --- | --- |
| **Contracts** | Versioned, frozen once Published, and compared for breaking changes. A Published Language can be exported as source code, and pushed to six kinds of schema registry |
| **Who uses a contract** | Not recorded anywhere |
| **Ordering as publisher** | `Publisher`, `published-language.ts`, and the translation to it are generated. No transport is behind the port |
| **Ordering as consumer** | Five Message Listeners are generated. `consumed-events.ts` is PROVISIONAL: its types come from Ordering's own Domo models, not from Billing, Inventory, or Shipping |
| **What arrives** | Nothing checks it. `orderId` is typed as Ordering's own `OrderId`, though a contract would publish a `string` |
| **Ordering asking the Catalog for prices** | The port is generated. The Query and its answer are written by hand in `OrderPricingHandler.ts` |
| **Delivery** | In the same process only. An Event is lost if the process stops after the save and before it is published. The generated comment says so |
| **Another context's Events in Ordering's Published Language** | `PaymentCaptured` and `PaymentConfirmed` are there only to show that Ordering depends on them |

## Decisions to make

The sections after this explain each one.

| | Question | Suggestion |
| --- | --- | --- |
| 1 | Does a consumer copy a contract, or refer to it? | It refers to it, where it is published |
| 2 | Where is the use recorded? | With the consumer's Published Language, in a **Consumes** list beside what it publishes |
| 3 | What does the chosen version mean? | Code is generated from exactly that version, and accepts any later one with the same major |
| 4 | May a context consume a Draft? | Yes, with a reminder, as D49 does for its own |
| 5 | What does a publisher do about a new major version? | It publishes both majors until no recorded consumer uses the old one |
| 6 | Is the use of each Field recorded? | Yes. The Domo models already say it |
| 7 | Does the Context Map say how a contract is translated? | Yes: as it is for a Conformist, and translated for the others |
| 8 | Who owns a Command's contract? | The context that receives it |
| 9 | How does a Query's contract name its answer? | A new clause in the specification: `query X answers data.Y` |
| 10 | Are Documents and Envelopes part of this? | Not in the first version |
| 11 | Which transport is first? | In process, and then the Kafka protocol with JSON |
| 12 | How is an Event kept until it is published? | It is saved with the state, and delivered from there |
| 13 | May a consumer be in another organization? | Not in the first version |
| 14 | Does this come before event sourcing (Phase 3a)? | Yes |

## 1. Recording what a context consumes

Each entry in **Consumes** holds:

- the contract, by the publisher's Published Language and the schema, both by id, so that a rename is still the same contract;
- its category: Event, Command, or Query;
- the chosen version;
- the Fields used (decision 6);
- the element in the consumer's models that stands for it, by `logicalId`, such as Ordering's `PaymentCaptured`.

**Most entries can be suggested.** Wherever a Message Listener receives another context's Event, the Domo models already say who emits it and who receives it. The
readiness report suggests the entry, and its Fix adds it. A person can add others by hand.

**This shows dependencies that the models only describe.** Order Placed's Definition says that Billing authorizes payment, but no listener in the Event Model does so:
only Inventory is shown receiving it. Order Canceled says that it reverses a reservation and a payment, and nothing receives it.

**Another context's contract never belongs in this one's Published Language.** `PaymentCaptured` and `PaymentConfirmed` leave Ordering's once Ordering's list refers to
Billing's. They are Published, so they are marked Deprecated, and not deleted.

**A Private contract can't be consumed.** Scope is recorded today, and not enforced. This is where it starts to matter.

**When the publisher has no Published Language in Domo Modeler,** such as a payment provider, the consumer keeps one for it, marked **External,** and refers to it in the same
way. It is written from the other system's documentation, and nobody else is told of changes to it.

## 2. Versions

**The chosen version is exact, and so is the generated type.** Two runs from the same models generate the same code.

**The running code accepts any later version with the same major.** The registry already refuses a removed Field, a changed type, or a lost default within a major,
so a later minor only adds. The consumer ignores what it doesn't know.

| A message arrives with | What the consumer does |
| --- | --- |
| The chosen version, or a later one with the same major | Accepts it |
| An earlier one with the same major | Accepts it when every Field it uses is there or has a default. Otherwise, it can't be handled |
| Another major | It can't be handled. See "Delivery" |
| A type that the context doesn't consume | Ignores it |

Below 1.0.0, where a minor can break, the minor has to be the same too.

**A new major needs both to be published for a time.** CodeUp! generates from the newest version (D49), so today a new major would stop every consumer of the old one at
once. Instead, the publisher's code sends both while any recorded consumer uses the old one:

- An old major that the Event can still fill is generated, as it is today.
- If a Field can no longer be filled from the Event, CodeUp! doesn't guess (D29). It is the user's handler, or the old major is given up.
- Each consumer receives both and handles only its own major, so that it never handles one Event twice.
- When the last consumer moves, the publisher marks the old one Deprecated, and the next run stops sending it.

**A publisher's Draft matters more once others consume it.** Generated code follows a Draft (D49), so a Draft with a new major would go out before anyone meant it to. With
recorded consumers, a Draft of a new major is sent only beside the Published one, never in place of it.

## 3. What each side sees

**The publisher,** on each contract and version: which contexts use it, at which version, and which Fields. For example: "Billing uses 1.0.0: `orderId` and `backOrderedLines`."

- **A new version** that removes or changes a Field names who uses that Field. When nobody does, it says that too.
- **Marking a version Deprecated or Removed** names its consumers first. It never blocks: a publisher may have good reason.
- **Deleting a contract** that is consumed is refused, as it is for one in a Published Release Package.

**The consumer,** in its Consumes list and in the readiness report: when there is a newer version, and what it adds; when its version is Deprecated or Removed; and when a Draft it uses has changed.

**Access.** Someone may be able to open one context and not another. Each side sees the other context's name and the contract, and never the other's models. If the
publisher's Published Language isn't shared with the person, the entry says so and shows nothing of it. This has to be enforced by the server, not only in the editor.

**Release Packages stay as they are.** A consumer may choose a package instead of single versions, which then chooses the version of each contract. That suits a publisher that releases
several together, and can come second.

## 4. The consumer's side of an Event

The generated path has four steps:

```
transport → Subscriber → check → translate → Message Listener → Command
```

| Step | What it does | From | Whose |
| --- | --- | --- | --- |
| **Contract type** | The message exactly as published | The publisher's contract, at the chosen version | Generated |
| **Subscriber** | Chooses by type and major, and reports what can't be handled | The Consumes list | Generated |
| **Check** | Confirms that each Field used is there with its type. Ignores the others | The contract, and the Fields used | Generated |
| **Translate** | Turns the message into this context's terms, such as `orderId: string` into `OrderId` | Mapped From, on the listener's Fields | Generated where the models say how. Otherwise, a handler in `infrastructure/handlers` |
| **Message Listener** | Issues the Command | As now | Generated |

For Ordering, `contracts/consumed-events.ts` is replaced by one file for each publisher:

```ts
// contracts/consumed/billing.ts
/** Billing's PaymentCaptured 1.0.0. */
export interface PaymentCaptured extends Envelope<'PaymentCaptured', '1.0.0'> {
  readonly orderId: string
  readonly paymentId: string
}
```

The listener no longer sees that type. It receives what it does today, already in Ordering's terms, so **the handlers and the domain model don't change.**

**The Context Map says how it is translated:**

| Pattern | What is generated |
| --- | --- |
| Conformist | The contract type is used as it is, and there is no translation |
| Anticorruption Layer | A translator of its own, behind a port. Nothing past it knows the contract |
| Customer-Supplier, Partnership | The translation above, and contract tests on both sides |
| Open Host Service, Published Language | On the publisher's side, the contract. The consumer's side follows its own pattern |
| None is drawn | The translation above, and the readiness report suggests drawing the relationship |

**The arrow's direction doesn't say who publishes.** Ordering's map shows Shipping downstream of Ordering, and Ordering receives Shipment Dispatched from it. So who
consumes what is recorded, and is never worked out from upstream and downstream.

**Contract tests.** Each consumer's scenarios have example messages. Those that are given to a listener are checked against the publisher's contract, and the publisher's tests check that
what it sends still has every Field that a recorded consumer uses.

## 5. Commands

An Event says what happened, and any number of contexts may receive it. A Command asks one context to do something, so **the receiver owns its contract,** and the sender records that it uses it.

- **Prefer Events.** D44 stays: Ordering announces facts, and a listener where the action is decides what to do. A Command between contexts is for when the sender depends on
  the outcome.
- **The sender** gets a port in its own terms, and a generated adapter that sends the contract.
- **The receiver** checks the message, translates it, and issues its own Command, as a listener does.
- **The answer** is Accepted, or Refused with the reason (D26). The sender's handler decides what a refusal means. When the Command goes through a broker, there is no answer, and the result is an
  Event that the sender consumes.
- **A repeat is recognized by the receiver's domain model** (D21), so a sender may try again.
- **A Command contract isn't the internal Command.** Sync offers one for every Command in the Domain Model, and piece 15 leaves those unchecked. One is needed only when another context sends it.

Ordering has none of these, so it can't be tried there. It is designed here so that Events aren't built in a way that shuts it out.

## 6. Queries

The Catalog's product pricing is the example, and Ordering already needs it.

- **The context that answers owns the contract,** which has two parts: what is asked, and what is answered. Today, a Query in the registry has one list of Fields, with nowhere to say what the
  answer is.
- **A new clause** names it:

  ```
  query ProductsPricing answers data.ProductPricing[] {
    skus: string[]
  }
  ```

  Both parts are versioned together: a breaking change in the answer is a breaking change in the Query.
- **The one that asks** gets the port that it has now (`OrderPricing`), the contract types, and a client. The translation into its own `Product` is generated where the models say
  how, and is otherwise the handler, as now.
- **The one that answers** gets an endpoint over the View. No screen shows such a View, so what is checked is the calling service (D55), and never a person.
- **When there is no answer,** the Domain Service says so, and the Command fails and can be tried again. An old answer is never used silently: a price that isn't the Catalog's is what D22 guards
  against.

**Sync puts Views and Queries in the same category,** and `tactical-mapping.ts` calls that its most arguable entry. With this clause, a View is what answers, so it becomes Data.

## 7. Documents and Envelopes

- **Documents** are left for later. One is a whole thing that is handed over, such as an invoice, and could be what an Event carries, or what a Query answers. Neither needs anything that isn't here.
- **Envelopes:** what surrounds each message is the same for all, so it is generated and not modeled. Today it has `type`, `version`, `id`, `namespace`, and `occurredOn`. Add two for finding out
  what led to what: `correlationId`, and `causationId`. A context that already has its own envelope is a later setting.

## 8. Delivery

| Concern | Suggestion |
| --- | --- |
| **Not losing an Event** | It is saved with the state in one transaction, and a separate reader publishes it from there. It is marked published only after the transport accepts it |
| **Repeats** | Possible, and expected. The domain model recognizes them (D21), and nothing in the adapters removes them |
| **Order** | Kept for one Aggregate, by using its identity as the key. Never promised between Aggregates, or between contexts |
| **Arriving early** | The domain model decides: it accepts, ignores, or refuses, as the scenarios say |
| **A failure that may pass,** such as a database that can't be reached | Tried again, with longer and longer waits. What has the same key waits behind it |
| **A failure that won't,** such as a message that fails its check, or another major | Set aside with the reason, and reported through `undelivered`. The others go on. A person can send it again |
| **A refusal by the domain model** | An answer, not a failure. It is logged, and not tried again |
| **A new consumer** | Starts from now, or from the oldest that is kept. It is a setting of the subscriber, and has no default, since either can be wrong |

⚠️ **The first row needs something that isn't there.** The Events are saved with the state already, but `domo-tactical-storage` has no reader to deliver them from. That has to be built there, or generated.

## 9. One process, or several

The generated context is the same in both (Phase 4). Only what is behind the ports differs.

- **In one process:** a bus. A message still goes through the contract type, the check, and the translation, so that moving a context out changes none of them. A test confirms that no context imports
  another's internals.
- **As services:** a broker adapter for Events, and HTTP for Queries and for Commands that need an answer.

**Suggested first broker: the Kafka protocol.** One adapter would reach Confluent Cloud, Google Cloud Managed Service for Apache Kafka, Azure Event Hubs, and Kafka on AWS, and those have four of the six
registries that Domo Modeler can push to. Harborline's architecture already has one `harborline` topic. **JSON first,** since it needs no registry while running; Avro after that.

Topic names, credentials, and addresses are the customer's configuration. CodeUp! never asks for them, and they are never in the models.

## 10. The readiness report

| Item | Level |
| --- | --- |
| A listener receives an Event, and no contract is recorded for it | Suggested, and needed as a service (below). The Fix adds it, when the publisher has one |
| The publisher has no contract for it | Suggested, and needed as a service (below). It names the publisher, and can mark it External |
| A listener uses a Field that the contract doesn't have, or has with another type | Needed |
| A Query to another context has no contract | Suggested, and needed as a service (below) |
| A Query's answer lacks a Field that is used | Needed |
| The chosen version is Deprecated or Removed, or a newer one exists | Suggested |
| The contract is a Draft | Suggested |
| A contract is recorded as consumed, and nothing in the models uses it | Suggested |
| The Context Map shows no relationship between the two contexts | Suggested |

**A needed item holds up only the Threads that use it.** The others can still be generated (D46).

**It can't be all or nothing at the start.** Today, Ordering's 16 Threads are ready while none of its five consumed Events has a contract from its publisher. Making that needed on the day this ships would stop
Ordering, and anyone else. So a missing contract is *suggested* at first, with PROVISIONAL in the generated code as now, and becomes needed when the context is generated as a service.

It uses the same Field by Field comparison as piece 24, in the other direction.

## 11. What changes in the specification format

A new `formatVersion`, because a CLI that doesn't know these would generate the wrong thing.

- `consumedEvents` entries gain `contract` (name, version, and publisher) and `uses`, which is the Fields.
- `consumedQueries`, `sentCommands`, and `receivedCommands` are added.
- `contracts` holds both kinds, each with its `publisher`. The same name in two Published Languages is two contracts, so name and version alone no longer identify one.
- `events` gain `consumedBy`, with each context's version. It replaces what `receivedBy` is used for now, and says when two majors are sent.

`codeup.json` records each consumed contract with its hash, so that a run can say what changed since the last.

## 12. The work, and where it is done

| | Work | Where |
| --- | --- | --- |
| 1 | Ordering and Inventory by hand, as in Phase 0: Inventory's models with Fields, its Published Language, and both contexts in `reference/`, connected in one process | Here, with the Domo models on dev |
| 2 | The Consumes list, its suggestions, and what each side sees | Domo Modeler |
| 3 | The assembler, the specification format, and the readiness items | Domo Modeler, with the format settled here first |
| 4 | The generator: contract types for each publisher, subscriber, check, translation, and two majors | Here |
| 5 | Saving and delivering Events, and the Kafka adapter | Here, and `domo-tactical-storage` |
| 6 | Queries: the new clause, sync, and both sides of the Catalog's pricing | Both |
| 7 | Commands | Both |

**Start with 1,** since the reference shows what the format needs before Domo Modeler builds it. Inventory is the right second context: it receives Order Placed, and answers with Stock Reserved and
Back-Order Filled.

Pieces 15 and 24 of the brief go on as they are. Piece 15 keeps other contexts' Events out of what Ordering publishes, and this gives them the place where they belong.

**Done when:**

- Ordering and Inventory pass the same tests in one process and as two services.
- `contracts/consumed/inventory.ts` comes from Inventory's Published Language, and nothing in Ordering says PROVISIONAL about it.
- Adding a Field to Order Placed changes nothing in Inventory.
- Removing one that Inventory uses names Inventory before it is published. With the new major published, both run until Inventory moves.
- Stopping the process between the save and the publish loses nothing.
- Ordering's handlers are the same as before.

## Not checked

- Whether Billing, Inventory, Shipping, or the Catalog has a Published Language on dev, beyond the generated comment that says they have not published these contracts.
- Whether a Published Language can be read from another Domain with today's access rules.
- The Kafka protocol against each of the services named above. That they support it is from general knowledge, and was not tried.
- How a Published Language that serves several contexts says which one publishes each contract. A Published Language may have several source models.
- How these features fit the plans: whether the Consumes list is part of Published Languages, or of the CodeUp! add-on.
- `PaymentConfirmed`: whether Billing has it, or it is another name for `PaymentCaptured`. Vaughn knows; it is still open in question 6.
