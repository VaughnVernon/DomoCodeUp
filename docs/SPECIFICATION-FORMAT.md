# The Context Specification format

**Version 1.0.** What Domo Modeler assembles from the models of one Bounded Context, and all that `domo-codeup` generates from.

| File | What it is |
| --- | --- |
| [`src/specification/ContextSpecification.ts`](../src/specification/ContextSpecification.ts) | The format, as types. Domo Modeler keeps a copy; this one is changed first |
| [`src/specification/problems.ts`](../src/specification/problems.ts) | What types can't say: every reference leads somewhere, and every example value is one its Field can hold |
| [`samples/ordering.documents.json`](../samples/ordering.documents.json) | Ordering's decisions and Glossary, as documents |
| [`samples/ordering.specification.json`](../samples/ordering.specification.json) | Harborline's Ordering, assembled by a trial from its live models on 2026-12-27 |

The sample is made-up data from the documentation's own models. A customer's specification is never written to disk (D10).

## Principles

- **It says what the models say, once it is worked out.** Whatever takes knowledge of how an editor stores things is done by the
  assembler: matching a type typed by name, applying the ReadOnly rule, turning an example typed as text into a value, and
  seeing that an empty Then means "ignored". The CLI never does it again.
- **It says nothing about code.** A name such as `cancelOrderOnPaymentDeclined` is the generator's to make, from what is here.
- **It is complete.** Only Threads that are ready are in it (D50), so nothing in it is ever missing or unknown.
- **The same models give the same bytes.** Elements are ordered by name, then by `logicalId`. Threads, Fields, scenarios, values, and
  parameters keep the order the modeler gave them. Moving a box changes nothing.
- **References are by id,** never by name, so a rename changes a name in one place. A step in a path is a Field's id.

## Where each part comes from

| Part | From |
| --- | --- |
| `context`, `otherContexts` | The Context Map |
| `settings` | The Product's defaults and what the context's record changes (D14) |
| `types` | The Domain Model. Without one there are none (D57) |
| `aggregates` | The Domain Model, or without one, the model with the Threads |
| `streams` | The scenarios, and the name that the artifact keeps (D58) |
| `services` | Their functions are the Domain Model's, or without one, those in the model with the Threads (D56), which also says which Commands they serve |
| `commands`, `events`, `consumedEvents`, `views`, `screens`, `automations`, `policies` | The model with the Threads, joined to the Domain Model by `logicalId` |
| `contracts` | The Published Language |
| `threads` | The model with the Threads. `modelId` says which |

**An element in both models:** its type, and whether it holds one, a List, or a Set, are the Domain Model's. Its Traits are both models'
together. Its origin and its sources are from the model with the Threads. If the two disagree about a type, the Thread isn't ready.

## What needs explaining

- **Which elements are this context's.** Those in its Threads: the ones under its Subdomain in an Event Model, or in its
  swimlanes. An Event that a listener here receives from another context's Thread is in `consumedEvents`, without its
  `mappedFrom`, since how Inventory fills in Stock Reserved is Inventory's own business.
- **`streams`** are for Commands that no Aggregate handles, so a Command or Event has an `aggregate` or a `stream`, and never both. A context can
  have some of each. "Without a Domain Model" in the plan says how a stream is found. Its `state` has one entry for each name and type in
  its Events, without what is about the Event itself, and says which Events' Fields each comes from. The `identity` is one of them, and
  every Event of the stream has it. That the state also keeps which Events have happened is the generator's to do, so it isn't here.
- **`identifiedBy`** is the Command's Field that has the type of the Aggregate's identity, or for a stream, its identity's value. Without one, the Command makes a new
  Aggregate, as Place Order does.
- **`services`** are Domain Services that an Aggregate asks while it decides (D54). `commands` come from
  the arrows to the service: where an Aggregate has one, the Commands in that Aggregate's Thread. With no Aggregate, the arrow is from the
  Command or its Command Handler. The service can be in a Thread of its
  own. Only the handlers of those Commands are given it.
- **An identity with the origin Generated, inside a type that a screen sends,** such as Requested Line's `lineId`, is made by this
  context. The CLI never takes it from a request.
- **What comes from the session** is a Field with the origin Session, or a Command's Field mapped from a Screen's Field that has it (D65). The CLI makes
  it a separate parameter, and never takes it from a request. When a listener issues the Command too, the Field is what the listener has
  for it, or is left out.
- **The Enrichment Trait** says that a Field isn't necessarily mapped any further (D62). It doesn't make it Optional.
- **`receivedBy`** is each other context with a listener for the Event. Such an Event must have a contract. Any other may have one.
- **A contract's version** is the newest that isn't Deprecated, a Draft included (D49). Its `status` says which, so that the generated
  contract's comment and the end of a run can remind the team to publish.
- **A contract's fields** are each written from the Event's Field of the same name, and one that uses another contract, from the type's.
  A plain type has to hold every value of the Event's: `long` for an `int`, and not the reverse. Two Events may use two versions of
  one contract. `samples/contract-cases.json` has each rule as a case, for the tests here and in Domo Modeler.
- **Nothing may need exactly one of itself,** directly or through others, whether it is a type or a contract, since it could never be made.
- **`policies`** are a `reaction`, or by their tag a `rule` or a `projection` (D48). A `rule` with functions becomes a class; without,
  its words go to the handlers of its Commands. A Policy that another context's listener fulfills isn't here.
- **Example values** are by Field id at the top. Inside a value they are by Field name, as people type them:
  `{"fld_recordFill_orderNumber": {"value": "01a2b807-be88-7a3e-9c41-5d20f8b67e13"}}`. A Field with no example isn't there.
- **`leftOut`** names this context's Threads that aren't ready. What the CLI generated for one earlier is kept as it is, since the
  Thread is unfinished, not deleted.

## The Domain's documents

`DomainDocuments` has the ADR Logs and the Glossary that the artifact selects (D51), once for the Domain. It is a separate answer,
since no context owns them and no code comes from them.

- **The Markdown is Domo Modeler's own export,** the same as its editors download, but **without a date**: not a
  decision's date of export, nor when the Glossary was last refreshed. With one, files would change when nothing in them had.
- **Each log has its own directory,** `docs/adr/ordering-decision-log/`, since two logs can both have an ADR-0001.
- **Every decision is there,** whatever its status, which is at the top of its file and in the log's `README.md`.
- **The CLI writes only where a document of that kind goes.** `problemsInDocuments` refuses any other path, before anything is written.

## Versions

`formatVersion` is major and minor. A CLI reads any minor of its own major. It says which major it reads when it asks, and the
server answers in that one, or says plainly that the CLI needs an update.

## The readiness report

`ReadinessReport` comes with the specification (D46). It has the items and their words, so that the dashboard and
`domo-codeup check` say the same. What a fix changes isn't in it, since only Domo Modeler makes one.

**In Domo Modeler the report goes to the browser alone.** The specification is only for the CLI, with a key and the purchase (D45).
