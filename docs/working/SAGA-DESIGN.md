# Sagas and their participants: design

**Accepted by Vaughn on 2027-01-01, and not built.** The decisions are D67 to D71 in `CODEUP-PLAN.md`, which wins where the two differ. "Sagas" in its Phases has the steps, and piece 33 in `DOMO-MODELER-BRIEF.md` is Domo Modeler's part.
Other `D` numbers are decisions in the plan too. "The contracts draft" is `PUBLISHER-CONSUMER-CONTRACTS.md`.

## The idea in one paragraph

A process that runs across contexts is one component, a **Saga**. It receives the messages of every context that takes part, and its rules say what each one leads to. `OrderSaga` drives the whole
Harborline process, from Order Placed to Order Dispatched, with nine rules. Every context that takes part, the Saga's own included, is a **Saga Participant:** it listens on the process's one topic, and knows
nothing about how messages travel. So a system can go from one monolith to several services, or to a Saga in a context of its own, and no participant changes.

## What is decided

By Vaughn, on 2027-01-01:

1. **`OrderSaga` has the whole process,** all nine rules, and cuts across contexts.
2. **A Saga is three things at once:** a Saga Participant, an Adapter (a Message Translator), and a Content-Based Router.
3. **A Saga runs in one context.** Every context in the process is a `SagaParticipant`, which hides the messaging technology.
4. **One topic or exchange for each process,** such as `ordering-process`, for all its participants.
5. **A Saga's state comes from Message Sourcing:** a stream of the messages themselves. A message can be a Command, a Query, or an Event, since a Saga may have to drive legacy systems that don't keep
   those apart. **Amended the same day:** a process uses one state by default, and never has more than two in all: the Saga's, and the controlling Aggregate's. The Aggregate's is the default. See
   "State: one by default".
6. **Later settings in the CodeUp! artifact** include where Sagas run, and the messaging technology.
7. **EventStorming gets no Message Listener element** (the brief's piece 31, dropped). A Saga / Process does its work.

## OrderSaga's nine rules

Read in the live Event Model on 2027-01-01. Each is a Message Listener today.

| | When this arrives | From | It issues | To | Condition |
| --- | --- | --- | --- | --- | --- |
| 1 | `OrderPlaced` | Ordering | `ReserveStock` | Inventory | |
| 2 | `StockReserved` | Inventory | `RecordReservation` | Ordering | |
| 3 | `ReservationRecorded` | Ordering | `CapturePayment` | Billing | No line is back-ordered |
| 4 | `BackOrderFilled` | Inventory | `RecordBackOrderFill` | Ordering | |
| 5 | `BackOrderFillRecorded` | Ordering | `CapturePayment` | Billing | No line is still back-ordered |
| 6 | `PaymentCaptured` | Billing | `RecordPayment` | Ordering | |
| 7 | `PaymentRecorded` | Ordering | `ShipOrder` | Shipping | |
| 8 | `ShipmentDispatched` | Shipping | `RecordDispatch` | Ordering | |
| 9 | `PaymentDeclined` | Billing | `CancelOrder` | Ordering | |

- **The rules need no memory.** Each Event says enough to choose the Command. Rules 3 and 5 decide from `backOrderedLines`, which is in the message.
- **Eight Commands,** since rules 3 and 5 issue the same one.
- **No rule yet** for `ProductBackOrdered`, `OrderRejected`, `OrderCanceled`, and `OrderDispatched`. `OrderCanceled` is the one that will need some: the Hotspot "What does a cancellation undo?" is open.
- **The Order is the process's state.** Its `status` says how far the process got, so `OrderSaga` keeps none of its own. Only Ordering writes it (ADR-0002).

## The three parts of a Saga

```
topic → OrderSaga as participant → translate → route → topic
```

| Part | What it does | Where its details come from |
| --- | --- | --- |
| **Saga Participant** | Receives the messages that it has a rule for, and ignores the rest | The rules |
| **Message Translator** | Makes the outgoing message from the incoming one | Mapped From, on the Saga's Fields and the Command's |
| **Content-Based Router** | Chooses what to issue and who receives it, by the message's type and, where a rule has a condition, by its content | The arrows in each Thread, and a handler for a condition |

With one topic, "who receives it" is the participant named in the message. If a process ever needs a second topic, only the router's side changes.

## Saga Participant

```ts
export interface SagaParticipant {
  /** The name that messages are addressed to, such as `Inventory`. */
  readonly name: string
  /** The types, with their major versions, that it handles. It never sees another. */
  readonly receives: readonly MessageType[]
  /** The message counts as handled only when this resolves. Until then, it can come again. */
  receive(message: SagaMessage): Promise<void>
}

/** The process's topic, whatever carries it. */
export interface SagaChannel {
  join(participant: SagaParticipant): Promise<void>
  /** Resolves when the channel has accepted the message. */
  send(message: SagaMessage): Promise<void>
}
```

- **A context has one participant,** generated. It checks each message, translates it into the context's own terms, and calls the same application service as now, such as `Orders`. It also sends the context's Events.
- **The Saga is another,** even when it runs in Ordering. **Ordering receives its own five Commands from the topic,** and never by a direct call, or else moving the Saga out would change Ordering.
- **Nothing in `model` or `application` knows about either type.** Ordering's handlers stay as they are.
- **Every participant always listens.** This is a rule and not a setting: a second way to connect contexts would be a second thing to test, and would end "no participant changes".
- **A legacy system is a participant too,** through one written for it, which is its Anticorruption Layer. See "Driving a legacy system".

## The message

The contracts draft's envelope, with three more:

| Field | For |
| --- | --- |
| `id`, `type`, `version`, `namespace`, and `occurredOn` | As in the contracts draft |
| `correlationId` | The process that it belongs to. For `OrderSaga`, the `orderId` |
| `causationId` | The `id` of the message that led to it. This is where a message's cause is kept |
| **`kind`** | `command`, `query`, `event`, or `answer` |
| **`from`** | The participant that sent it |
| **`to`** | The one participant that a Command or a Query is for. An Event has none |

- **The key on the topic is `correlationId`,** so that one order's messages stay in order where the technology supports keys. Orders don't wait for one another.
- **A Command has one receiver,** and an Event has any number.
- **A Command that a Saga issues has an `id` made from its rule and the Event's `id`,** so that a repeat of the Event gives the same Command, and not a new one.
- **Contracts stay small.** Every participant can read everything on the topic, and `OrderPlaced` has `buyerId` and the total. A contract for the process should have what its participants need, and no more.

## State: one by default, and never more than two

**A process has one controlling state.** By default it is the Aggregate's, and the Saga keeps nothing.

| | When | Where the process's state is | States |
| --- | --- | --- | --- |
| **Default** | An Aggregate records the process's progress, as Order does | The Aggregate | 1 |
| **Message-sourced** | No Aggregate does, such as when a Saga drives only legacy systems | The Saga's stream | 1 |
| **Both** | An Aggregate does, and a rule needs something that it doesn't know, such as two messages that must both arrive | The Aggregate, for progress. The stream, only for what the Aggregate lacks | 2 |

- **They never answer the same question.** Progress, and so "stuck", comes from the Aggregate wherever there is one. The stream is never compared with it.
- **Two is the limit, and nothing else is kept for the process:** no list of unfinished ones, no count of retries, and no record of ticks. Each is worked out from the controlling state.
- **The Inventory, Billing, and Shipping Aggregates aren't the process's state.** They are those contexts' own, and the Saga never reads them.
- **What a reader or a topic keeps** is a position in a list of messages. It says nothing about any one process.

**Why the Aggregate is the default.** Order has to record its progress anyway, for its own rules and for the shopper. A stream for `OrderSaga` would repeat it, and the two could disagree.

### The default: no state in the Saga

What one step does, for one message:

1. Choose the rule, decide any condition, and translate.
2. Send the Command, and wait until the channel has accepted it.
3. Only then does the received message count as handled.

- **Nothing is lost by stopping.** If the Saga stops before the third step, the message comes again, and it issues the same Command with the same `id`. The receiver ignores a repeat (D21).
- **There is no transaction,** since nothing is saved. A Command can be sent twice, and the design counts on that being harmless.
- **The sending participant still saves its Event with its Aggregate's state,** in one transaction. See "What both need".

### Message Sourcing, when the Saga needs its own state

Command Sourcing is Event Sourcing with a stream of Commands. This is the general form: the stream holds every message that the Saga receives and issues, in order, whether a Command, a Query, an Event, or an answer.

1. Find the process by `correlationId`. Its stream is named for the two, such as `ordering-process-<orderId>`.
2. If the message's `id` is in the stream, stop. It has been handled.
3. Choose the rule, decide any condition, and translate.
4. **Append the message received and the messages issued, together.** It is one append to one stream: one transaction in PostgreSQL, one batch in D1, and one append in KurrentDB. The stream's expected version is checked, so if two
   copies of the Saga handle the same process at once, only one of them succeeds.
5. A reader sends the issued messages from the journal, and moves on only after the channel has accepted them.

- **A message with no rule is recorded too, when it ends the process.** Otherwise the stream would never show that the process ended.
- **The cause is in each message's envelope,** as `causationId`. The journal takes one `Metadata` for a whole append, and the messages in one have different causes. An `EntryAdapter` can copy each message's `correlationId` and
  `causationId` into its own entry's metadata.
- **Both directions are recorded.** The outgoing messages could be worked out again from the incoming, until a rule changes. Then the history would be wrong.
- **Restoring never sends.** It only rebuilds the state.

**It works on `domo-tactical` 0.5.1 as it is.** Tried on 2027-01-01 with the journal in memory: a Saga that extends `SourcedEntity` appended an Event and the Command that it led to in one call, restored both after a
restart, and issued nothing for a repeat. `CommandSourcedEntity` takes only Commands, so a `MessageSourcedEntity` beside it would be clearer, but isn't required. There is no base type for a Query.

### What both need: a message that never reaches the Saga

If Ordering saves `OrderPlaced` and stops before sending it, the Saga never hears of it. **So each participant saves the Event with the state, and a reader sends it from there.** Today it is only sent from memory, and the
generated code says that it can be lost.

Read in `domo-tactical-storage` 0.2.1 on 2027-01-01, for PostgreSQL:

| | What the code does | Why it matters | Needed for |
| --- | --- | --- | --- |
| 1 | The document store saves Events with the state, in one transaction, in `document_sources`. Nothing reads them from there | An Aggregate with stored state (D16) has no way to send what it saved | Every Saga |
| 2 | `documents` has an indexed `updated_at`, but the `DocumentStore` interface can't find documents by it | Nothing can ask which Orders haven't changed for a while | Finding what is stuck |
| 3 | The journal's `readNext` saves the reader's new position before it returns the entries | If the process stops before they are sent, the next run starts after them, and they are lost | Message-sourced Sagas |
| 4 | The journal's reader takes entries above its position, in the order of a `BIGSERIAL`. A number is given when a row is inserted, and not when it is committed | When two transactions overlap, the lower number can be committed after the higher one was read, and is then never read | Message-sourced Sagas |

The third and fourth come from reading the code. Neither was reproduced. **The new reader for `document_sources` must not repeat them,** since that table has a `BIGSERIAL` too. I suggest that all four go in the package, since
projections have the same need.

## When a process is stuck

**The Order says so.** Its `status` is not an ending, and it hasn't changed for longer than it should have.

| `status` | Waiting for | Its latest Event |
| --- | --- | --- |
| Placed | Inventory to reserve | `OrderPlaced` |
| Reserved, and no line is back-ordered | Billing to capture, or decline | `ReservationRecorded` or `BackOrderFillRecorded` |
| Reserved, and a line is back-ordered | Stock to arrive. **It can properly take weeks, and is never stuck.** The rule issues no Command here, so nothing is overdue | `ReservationRecorded` or `BackOrderFillRecorded` |
| Captured | Shipping to dispatch | `PaymentRecorded` |
| Dispatched, Canceled, or Rejected | Nothing. The process has ended | |

**A signal wakes the Saga to check.** It repeats, every 5 seconds to begin with, and there is one for each type of Saga and not for each Order. `domo-actors` has a scheduler for it. It is part of the Saga and not a Timer in a Domo
model, so it needs neither D66 nor Phase 3b.

1. The Saga sends one Query, for the processes that haven't changed for longer than the threshold.
2. The participant of the controlling Aggregate finds them, and **sends the latest Event of each again, with the same `id`.**
3. The Saga's rule runs as it did the first time, and issues the same Command with the same `id`.

So a retry needs no second set of rules, and it is the same wherever the Saga runs. A message-sourced Saga with no Aggregate finds them in its own streams, and sends the last Command again.

- **The count of retries isn't stored.** It is the time since the last change, divided by the threshold: with a threshold of one minute and a limit of three, retries are due after one, two, and three minutes. After four, the process is stuck, and is
  reported to the people who run the system.
- **Nothing is overdue when the rule issues no Command.** So an Order that waits for stock needs no setting of its own: its latest Event goes through the rule, and the rule asks for nothing.
- **After the system was down,** everything overdue is sent once before anything is called stuck.
- **First version:** one threshold and one limit for the whole Saga. **Later:** a threshold and a limit for each message.

### A repeat must be answered

If `PaymentCaptured` was lost, the Saga sends `CapturePayment` again. If Billing ignored it and said nothing, the process would stay stuck however often it retried. **So a participant that ignores a repeat sends its original Event again, with the same
`id`.** The domain model still only ignores the repeat (D21); the participant does the sending, from what was saved.

- **It does so only while that Event is its Aggregate's latest.** An old message that arrives late then can't run the process again from that point.
- **Billing never charges twice.** It answers a repeat with the first `PaymentCaptured`, or the first `PaymentDeclined`.

## When a Command is refused

A refusal is returned to whoever asked (D26). Through a topic, nobody is waiting for it. Without more, the process stops and nobody knows.

**Suggested: the participant sends a standard `CommandRefused`,** with the Command's `id` and the reason.

- With no rule for it, it is reported to the people who run the system, as `undelivered` is now.
- A rule can be added for it, such as one that undoes an earlier step.
- **It is not a second record of progress.** A message-sourced Saga records it, as it does any message. Otherwise the report is the only trace, and the Order still says how far the process got.
- **A Command that is ignored as a repeat isn't refused.** See "A repeat must be answered".

## Undoing a step

Harborline has no rule that undoes anything yet. When it does, it is a rule like the others: `OrderCanceled` → `ReleaseStock`, for example. What differs is that it may depend on how far the process got, which the Order
knows: its `status` keeps every stage reached. Nothing more has to be designed now.

## Driving a legacy system

A legacy operation often changes something and answers a question in one call.

- **Its participant hides that.** The Saga sends one message, and the participant makes whatever calls it takes.
- **What is sent is a Command** when anything can change, even if it also answers. It is a Query only when nothing can.
- **The answer is a message,** of kind `answer`, with the request's `id` in `causationId`. A process that only drives legacy systems has no Aggregate to record
  its progress, so its Saga is message-sourced, and the answer is recorded like any other message.
- **A legacy system may not recognize a repeat.** Its participant must, by the message's `id`, and keep that with what it did. This is the one place where D21 can't be left to the domain model.

## In the Domo models

**One element in both kinds of model: Saga / Process.**

- **Each Thread has a copy of `OrderSaga`,** with one Event in and one Command out. Copies share a name and a `logicalId`, as all copies do. **The Thread is what pairs the Event with the Command,** so the assembler keeps the pairs
  instead of merging them.
- **Its Fields are shared by every copy,** so they are those of all nine rules. `orderId` comes from nine Events, and `paymentId` from one. A rule needs only the Fields that its own Command takes, or that its
  condition uses. The report must not ask for `paymentId` from `StockReserved`.
- **A copy in Inventory's Thread isn't Inventory's.** Today, an element's context comes from its Thread, so `OrderSaga` would be in four contexts in the Context Map. It needs a setting, **Runs in,** with one context, which is
  the same for every copy. Suggest the context of the Aggregate that most of its Commands go to.
- **It names its controlling Aggregate, and the Field that holds the progress:** Order and `status`, for `OrderSaga`. With none named, the Saga is message-sourced. Which values end the process must be said
  too. CodeUp! never guesses them (D29).
- **Nothing in a model stands for a participant.** That Inventory receives `ReserveStock` is plain from the arrow.

**Event Modeling:** Saga / Process replaces the kinds Message Listener, Process Manager, and Saga. An existing element keeps its name and becomes a Saga / Process. **Separate names still give separate Sagas,** so a model that isn't
changed generates nine with one rule each. Giving the nine one name makes them one. Processor stays for working through a to-do list (a View).

**EventStorming:** a Policy that reacts to an Event becomes a copy of the Saga in the lanes (piece 14's second half). The hint for its name is the process's and not the Command's: `OrderSaga (?)` for all nine, and not
`ReserveStockProcess (?)`. The Policy's words become the rule's description, so each copy needs a place for words of its own.

## What is generated

```
src/
  ordering/
    application/OrderSaga.ts                     the rules, translation, and routing
    application/handlers/OrderSaga…Handler.ts    yours: one for each rule with a condition
    contracts/…                                  the messages, from each Published Language
    infrastructure/OrderingParticipant.ts
  inventory/…                                    its own participant, and nothing of the Saga
  messaging/                                     SagaParticipant, SagaChannel, the reader, the signal, and the channel for one process
```

```ts
/** From Order Placed to Order Dispatched, across Ordering, Inventory, Billing, and Shipping. */
export class OrderSaga {
  whenOrderPlaced(event: OrderPlaced): ReserveStock
  whenStockReserved(event: StockReserved): RecordReservation
  whenReservationRecorded(event: ReservationRecorded): CapturePayment | undefined
  whenBackOrderFilled(event: BackOrderFilled): RecordBackOrderFill
  whenBackOrderFillRecorded(event: BackOrderFillRecorded): CapturePayment | undefined
  whenPaymentCaptured(event: PaymentCaptured): RecordPayment
  whenPaymentRecorded(event: PaymentRecorded): ShipOrder
  whenShipmentDispatched(event: ShipmentDispatched): RecordDispatch
  whenPaymentDeclined(event: PaymentDeclined): CancelOrder
}
```

- **The rules are plain functions,** from a message to a message, so the scenarios test them with no topic, journal, or actor.
- **What receives, sends, and checks is around them,** and is the same for every Saga. So is the stream, for one that has it.
- **`application/listeners.ts` goes away,** and so do its five classes. `codeup.json` records the rename.
- **A Policy within one context is still a Policy** (D48).

## Contracts

- **All eight Commands need one,** Ordering's own five included. The receiver owns it (the contracts draft, decision 8).
- **The Saga consumes nine Events,** four of them Ordering's own.
- **Until a context publishes its contracts,** types from Ordering's Domo models stand in, marked PROVISIONAL, as consumed Events have now.
- **`CancelOrder` on the topic has no buyer.** A shopper cancels through the application, which checks that the order is theirs (D33). The participant uses the path that Payment Declined has now.

## Who may send

Today, whatever delivers `PaymentCaptured` can make an Order paid. With the topic, the same is true of whoever can write `RecordPayment` to it.

- **In one process,** only the system's own code can.
- **As services,** the technology's own permissions decide who can write to the topic. Most let a participant write to the whole topic or to none of it, so **one participant could send a Command as if it were the Saga.** `from` is a label and not
  proof. Where that matters, messages need to be signed, or Commands need a topic that only the Saga can write to. Neither is in the first version, and the generated documentation should say so.

## Settings in the CodeUp! artifact

| Setting | Values | Default |
| --- | --- | --- |
| **Sagas run in** | The context that each one names, or an Interchange Context | The context that it names |
| **Messaging** | In one process, or the Kafka protocol; others later | In one process, for a monolith |

They belong beside "monolith or services". Topic names, addresses, and credentials stay in the customer's own configuration, and `ordering-process` is the default name.

## What it changes

| | Now | With this |
| --- | --- | --- |
| **D44** | Each context's listener decides what to do. Ordering asks nothing of the others | Replaced: the Saga decides, and asks |
| **D48** | A Policy between contexts becomes a Message Listener | It becomes a rule of a Saga |
| **D21** | The domain model recognizes repeats, and adapters don't | It still does, and its participant answers a repeat with the original Event. A message-sourced Saga also skips an `id` that is in its stream, and a legacy system's participant must recognize repeats itself |
| **The plan's "An Orders Interchange Context"** | An idea to weigh later | A setting |
| **The contracts draft** | "Prefer Events." Commands are its last step | Commands come first, with the Events that answer them |
| **The specification format** | `automations`, with what each receives and issues | `sagas`, each with **Runs in,** its controlling Aggregate and progress Field, and its rules, and each rule with its Event, Command, Fields, and condition. Also `sentCommands` and `receivedCommands`. A new `formatVersion` |
| **The brief** | Piece 14's hints for a Saga's name | `OrderSaga (?)`, and a new piece for Saga / Process and **Runs in** |

**What is lost:** with D44, a context could be added that listens to Ordering, and Ordering didn't change. Now a context that takes part in the process needs a rule in the Saga. One that only
watches, such as for reporting, still needs none.

## The work

| | Work | Where |
| --- | --- | --- |
| 1 | **By hand, in `reference/`:** `OrderSaga` with no state, the channel in one process, the signal, and `OrderingParticipant`. Small stand-ins take part for Inventory, Billing, and Shipping. It settles the specification format | Here |
| 2 | The reader for `document_sources`, and finding what hasn't changed. The journal's reader, before the first message-sourced Saga | `domo-tactical-storage` |
| 3 | Saga / Process in both models, **Runs in,** and the pairs | Domo Modeler |
| 4 | The assembler, the format, and the readiness report | Domo Modeler, with the format settled here first |
| 5 | The generator | Here |
| 6 | The nine listeners become `OrderSaga` in Harborline's models | The live models |
| 7 | The Kafka protocol, and the Interchange Context setting | Here, with Phase 4 |
| 8 | Message-sourced Sagas, when a model first needs one | Here |

**Done when:**

- An order goes from Placed to Dispatched through the topic alone. Others go through a back-order, and through a declined payment.
- Stopping the process at any point between two steps, and starting it again, gives the same result. A test does this at each point.
- Every message delivered twice gives the same result.
- Losing any one message, once, still ends in the same result, after a retry. An Order that waits for stock is never called stuck.
- `OrderSaga` saves nothing.
- Moving the Saga to a context of its own changes no file in Ordering's `model`, `application/handlers`, or participant.
- No participant imports another's code, or anything from a messaging technology.
- `domo-codeup generate` writes what was written by hand.

## The eleven decisions

Vaughn accepted each suggestion on 2027-01-01.

| | Question | Answer |
| --- | --- | --- |
| 1 | Does `OrderSaga` run in Ordering by default? | Yes |
| 2 | Is the controlling Aggregate's state the default, with a message-sourced Saga only where there is none, or where a rule needs more? | Yes. I first said that every Saga needs a stream so that messages aren't lost. It doesn't: a message that counts as handled only after its Command is sent is as safe |
| 3 | In a message-sourced Saga, are the messages that it issues recorded too, and not only those that it receives? | Yes, together |
| 4 | Does a refused Command send `CommandRefused`? | Yes |
| 5 | Is "every participant always listens" a rule, and not a setting? | Yes |
| 6 | In Event Modeling, does Processor stay for to-do lists only? | Yes. Vaughn first meant it to be the Saga |
| 7 | Do the readers that lose nothing, and the search by `updated_at`, go in `domo-tactical-storage`? | Yes |
| 8 | May a model still have several Sagas with one rule each? | Yes. It is the same element, and existing models keep working. They share the controlling Aggregate, so they add no state |
| 9 | When is this built? | Its first step after piece 14, and before the contracts between contexts, which it needs part of |
| 10 | Does a participant answer a repeat with its original Event? | Yes. Without it, a retry can't recover a lost answer |
| 11 | What are the first threshold and limit? | One minute, and three retries, with both in the configuration |

## Not checked

- Message Sourcing with a real database. It was tried only in memory.
- Retries and the signal. Neither was tried.
- Whether anything but progress changes an Order's `updated_at`. Every write does, so a later Command that changes something else would restart the wait.
- The two gaps in the PostgreSQL journal reader, by running them. D1's reader also saves its position before it returns. KurrentDB's wasn't read.
- How long a stream is kept, and how personal data in it is removed. `tombstone` deletes a stream for good, and may be enough.
- How Kafka or any other technology limits who may write, beyond general knowledge.
- Piece 14's code, which is still being refined.
