# CodeUp!

Generate working, tested code for Bounded Contexts from the models in Domo Modeler, deployable as a modular monolith or
as microservices.

**Status:** planned (2026-12-24). Only the Aggregate groundwork is built (D6, D7). Decisions made are under "Decisions"; the rest are open.

**Where the work is:** this repository holds the CLI, the generator, the Claude Code skill, the reference code and all
CodeUp! documents. The DomoModeler repository holds the assembler, its endpoint, the readiness report, the keys and the
editor changes. Paths such as `components/…`, `workers/…`, `scripts/…` and `docs/user/…` are in DomoModeler.

This plan replaces the pipeline proposed in [`DomoCodeUp.md`](./DomoCodeUp.md). That
document's central idea stands: the models carry intent and structure, and Claude with the project's conventions
carries implementation. Its section on securing a plaintext MCP path also stands, for when there is an MCP server.

## Decisions

| | Decision | Date |
| --- | --- | --- |
| **D1** | The first target is TypeScript on `domo-tactical` and `domo-actors`. Java and C# follow once the pipeline is proven. | 2026-12-24 |
| **D2** | A model with **Threads** is required to generate behavior: an **Event Model** (vertical) or an **EventStorming** (horizontal, one Thread per swimlane, named there). Without one, CodeUp! generates a skeleton only and says so. Flow does not cross from one EventStorming Thread to another; a **reference point** stands for the other end. See "Threads in EventStorming". | 2026-12-24 |
| **D3** | Claude is called with the customer's own account, never ours, and customer data does not pass through our servers on the way. The CLI and Claude Code both run on the customer's machine. See "How it runs" and "What is disclosed". | 2026-12-24 |
| **D4** | Fields can be edited as text as well as in the table: two views of one set of data, with syntax checking. See "Fields as text". | 2026-12-24 |
| **D5** | The reference is **Ordering** at Harborline Goods, the sample business in the dev documentation organization. BIAN's Current Account is too complex to start with. See "The reference". | 2026-12-24 |
| **D6** | EventStorming has an Aggregate element, after Entity in the toolbar's Model menu. It is for design level; a big-picture session has little use for it. Right-click Change Type offers it too. | 2026-12-24 |
| **D7** | An Aggregate stays an Aggregate through the Context Map to the Domain Model, from EventStorming and Event Modeling, and back. What it contains stays in the Domain Model. | 2026-12-24 |
| **D8** | The five Ordering Threads and their rejections are what the reference code has to do. See "The reference". | 2026-12-24 |
| **D9** | CodeUp! has its own repository, `DomoCodeUp`, as CodeDig! does. | 2026-12-25 |
| **D10** | The CLI holds the model data in memory and never writes it to disk. Claude Code works from the generated codebase and a small skill. See "What is disclosed". | 2026-12-25 |
| **D11** | EventStorming has two kinds of swimlane: plain, and Subdomain. No Subdomain box may be inside a Subdomain swimlane. See "Subdomain swimlanes". | 2026-12-25 |
| **D12** | A banner runs across the top of its swimlane by default, or up the left side with the existing Name position menu. | 2026-12-25 |
| **D13** | Every Subdomain swimlane is a Thread, with no separate step to mark it. Plain swimlanes are organization only. | 2026-12-25 |
| **D14** | EventStorming and Event Modeling are both sources of Threads, and the user selects the models CodeUp! uses. The selection and the other decisions are kept in Domo Modeler, at the Domain and Product levels; the CLI only reads them. See "Where decisions are kept". | 2026-12-25 |
| **D15** | Decisions are made in the dashboard, in one CodeUp! dialog per Domain and one per Product, never inside a model. Selected models get a CodeUp! badge. See "Where decisions are kept". | 2026-12-25 |

### How it runs

**CodeUp! is not between Claude Code and Domo Modeler.** Those two never connect. The CLI runs first and leaves a
codebase behind; Claude Code then works on that codebase.

| Step | Where | What happens |
| --- | --- | --- |
| 1. Get the key | Domo Modeler, Account › Tools | Download the CLI and create a CodeUp! key (`dcu_…`). It is shown once; only its hash is stored |
| 2. `domo-codeup generate` | The user's own terminal, not Claude Code | Asks for the key, fetches the specification into memory, writes the code, tests, manifest and skill, and exits |
| 3. `/codeup Place Order` | The user's own Claude Code, in the project | Claude reads the generated code, writes the behavior, and runs the tests |
| 4. `domo-codeup verify` | Anywhere, including by Claude | Checks that no generated file was altered. Needs no key and no network |

**The key** works as CodeDig!'s does:

- Taken from `--token`, then `DOMOMODELER_TOKEN` (for CI), then a prompt that does not echo. The prompt is the
  recommended way. It is never stored, so there is no `login` command.
- The server checks it on every request: not revoked, issued for CodeUp!, the holder is still a member, the plan
  includes CodeUp!, and the holder has View access to each model read.
- ⚠️ A key exported in the shell that starts Claude Code can be read by the commands Claude runs. The documentation says
  not to do that, and nothing Claude is asked to run needs a key.

**Claude** is the customer's own, unmodified Claude Code, signed in however they already are: a Claude plan, an API key,
or a cloud provider. We may not offer a claude.ai sign-in, or collect or route plan credentials
([Claude Code legal and compliance](https://code.claude.com/docs/en/legal-and-compliance), read 2026-12-24).

### What is disclosed

**The specification is never written to disk.** It exists in the CLI's memory while it generates. What Claude can see is
the generated codebase, which carries what the code itself needs and no more:

| In the codebase, so Claude can read it | How it appears |
| --- | --- |
| Names of the context, Aggregates, Commands, Events, Views and Fields | Type, member and file names |
| Field types and traits; values that are fixed or defaulted | Types and code |
| Scenarios, with their example values and rejection reasons | The tests |
| Which Event leads to which Command | Policy and Automation skeletons |
| Description and Specification text of a generated element | Comments on that element. A rule that no scenario covers has nowhere else to go |
| Model element ids, names and hashes | `codeup.json`, which is what makes a rename a rename |

**Not in the codebase:** the specification, the diagrams and their layout, contexts that were not generated (except a
name or contract this one integrates with), ADR and Glossary documents, tags, comments, people, and the Domo key.

- **Claude Code sends what it reads** to Anthropic or the customer's cloud provider, under the customer's account. So the
  names, Fields, scenarios and comments above are disclosed to that provider. This is inherent in having Claude write
  the code, and is no more than any codebase it works on.
- **Domo never receives** the customer's source code, prompts, or Claude credentials.
- **Without Claude:** stop after step 2 and write the behavior by hand. Nothing goes to Claude.
- **The account matters.** Team, Enterprise and API data is not used for training unless the customer opts in; on Free,
  Pro, Max and Ultra it is when that setting is on ([Data usage](https://code.claude.com/docs/en/data-usage), read
  2026-12-25). The user documentation recommends a commercial account.

## What changed since the first documents

| Then | Now |
| --- | --- |
| The Domain Model is a placeholder | It exists, with containment rules, relationships and sync with a Context Map |
| Attributes live in `node.data.metamodel` | Retired. Attributes are `elementProperties.fields` (`components/shared/model/element-fields.ts`): type, traits, Mapped From, origin |
| No behavior beyond names | Event Modeling: Threads, Given/When/Then scenarios with rejections, a completeness check |
| Contracts are a future idea | Published Languages: versioned schemas, compatibility rules, type generators for nine languages |
| No plaintext read | `GET /api/v1/models/:id/content-live`, for a signed-in user with View access |
| No CLI path | Domo tool tokens. `codeup` (`dcu_`) is a defined type, but nothing issues or accepts one yet |

### Domain-Driven Modeling Language (`.ddml`)

Not built as a separate, authored file. "Fields as text" brings back its best part, as a view of the model. The May review (`DomoPatterns/DDD/examples/DomoModelingNotation.md`, outside this repo) recommended a grammar and a parser. Since then
the models gained most of what the notation was for, and a second authored source would have to be kept in step with
them. A second view of the same data has nothing to keep in step.

| `.ddml` | Where it is now |
| --- | --- |
| `State` | The Aggregate's Fields |
| `IncomingEvents … to command` | Arrows from an Event through a Policy or an Automation to a Command, with Mapped From |
| `OutgoingEvents`, `param.*` | An Event's Fields, Mapped From the Command |
| `previous.*`, `current.*` | Partly: Mapped From the Aggregate, or a Derived origin. Neither says before or after |
| `assert` | Scenarios, including Rejected with its reason |
| Value `validation`, `mask`, `range` | **Missing** (Phase 5) |
| State-transformation functions | **Missing** (Phase 5) |

## What each model contributes

| Model | Contribution |
| --- | --- |
| **Context Map** | The Bounded Contexts to generate, and how each pair integrates |
| **Event Modeling** | Behavior. Each Thread's scenarios are its tests |
| **EventStorming** | Behavior, where its swimlanes are Threads with scenarios. Otherwise discovery, giving a skeleton |
| **Domain Model** | Structure: Modules, Aggregates and what they contain, Entities, Value Objects, Domain Services |
| **Published Language** | The versioned contracts between contexts |
| **Hexagonal, C4** | Hints: ports, adapters, technologies. Read by a person's choice, since they have no link to the others yet |
| **ADR Log, Glossary** | Not read by the generator (D10). A team can put a decision in its own `CLAUDE.md` |
| **Domain Storytelling** | Discovery. It reaches CodeUp! through the Context Map; alone it gives a skeleton |
| **Code Dig** | Drift detection, later (Phase 7) |

### Why the Domain Model is not the only source

The first document made it the "compilation target" that every other model feeds. The sync that feeds it does not
carry behavior:

- The Context Map's behavior model is lists of named entries with their properties. It has no arrows.
- An Aggregate arrives as one (D7), but not what it contains, nor the Commands it handles.
- Specifications, Command Handlers and Application Services do not sync, by design (`event-modeling/model/sync-source.ts`).
- A seeded Domain Model starts with no relationships (`seed-from-context.ts` returns `edges: []`).

That is right for those models. It means CodeUp! reads the Event Model or EventStorming directly and joins it to the
Domain Model.

## Where decisions are kept

**In Domo Modeler, at the Domain and Product levels (D14). The CLI only reads them.** Everyone on the team then
generates from the same decisions, they are covered by the access that already exists, and they can be reviewed before
any code is written.

| Level | Decisions | Why there |
| --- | --- | --- |
| **Domain** | For each Bounded Context: the models that supply its Threads (EventStorming, Event Modeling, or both), its Domain Model, and its Published Language. Where it differs from the Product: event sourced or stored state | The Context Map belongs to a Domain, and so do its contexts |
| **Product** | Defaults: target language, monolith or services, event sourced or stored state | Choices for the whole system, which span its Domains |

- A context uses the Product's default unless its Domain says otherwise.
- Linked models are suggested, and the user can change the selection. A selected model needs no link to the Context Map:
  elements that share no `logicalId` are matched by name, and the user confirms the matches.
- `codeup.json` records what was used: the decisions, the models and their hashes. It is a record, not a place to
  decide.
- What concerns one machine or one run, such as the output folder, stays with the CLI.

**Storage, suggested:** separate records that belong to a Product or a Domain, in the tenant database. Not columns on
`products` and `domains`, and not a new model type. Published Languages already work this way: a record owned by a
Domain, with its source models in a table of their own.

| Record | Belongs to | Holds |
| --- | --- | --- |
| Product settings | A Product, at most one | The defaults |
| Context settings | A Domain, one per Bounded Context, by the context's `logicalId` | Whether to generate it, the Domain Model, the Published Language, and what differs from the defaults |
| Context sources | Context settings, one per model | A model that supplies Threads |

No record means nothing has been decided yet, so existing Products and Domains need no change.

### How the user sets them

In the dashboard, never inside a model (D15). The **⋯** menus of a Product and of a Domain each get **CodeUp!…**, for
whoever can edit that Product or Domain. Saving writes the records above and nothing in any model.

**The Product's dialog** has the three defaults: language, monolith or services, event sourced or stored state.

**The Domain's dialog** covers every Bounded Context at once:

```
CodeUp! for Ordering                       Context Map: [Ordering Map ▾]

Generate  Bounded Context   Threads from                    Domain Model      Published Language
  [x]     Ordering          Order Fulfillment (ES) ▾        Ordering Model ▾  Ordering Events ▾
                            Ordering Threads (EM)
  [x]     Shipping          Order Fulfillment (ES) ▾        none ▾            none ▾
  [ ]     Billing           none ▾                          none ▾            none ▾
```

- The rows come from the Context Map. A Domain with several has them to choose from.
- Linked models are already selected, for each context they have something for. For a fully linked Domain, the user
  opens the dialog, checks it and saves.
- The user changes what is wrong or missing, such as adding an unlinked Event Model.
- A context can also differ here from the Product's event sourced or stored state default.
- Later, the readiness report shows beside each context: "Ready", or how many things are missing.

**The badge:** each selected model's row in the dashboard has a small CodeUp! badge. Hovering lists the contexts that use
the model, and clicking opens the Domain's dialog. It shows the selection and is not a switch, since one EventStorming
can supply several contexts and the choice has to say which.

## Threads in EventStorming

The concepts of Event Modeling, in EventStorming's own layout: a Thread runs left to right along a swimlane, where in
an Event Model it runs top to bottom. **"Thread" is the term in both,** and in the code and the specification; Event
Modeling literature calls it a slice.

| Event Modeling | EventStorming |
| --- | --- |
| Thread (a column), named in its header | Thread (a swimlane), named by the swimlane |
| Lanes fix what goes where | Free placement; the arrows give the order |
| Subdomain over consecutive Threads | The same heading over consecutive Subdomain swimlanes |
| Specifications cell | The same Given/When/Then scenarios, held by the swimlane |
| Completeness check | The same check, following the arrows |

**What exists.** Swimlanes have stable ids, and seeding from a Flow already lays each lane out as Command → Policy →
Aggregate → Event → Policy, one Aggregate per lane. Fields already work in EventStorming.

### Subdomain swimlanes

**Built 2026-12-25 in DomoModeler,** with banners and Context Map sync; deployed and verified. The toolbar's Swimlane button
is a menu, as Model and Control are:

| | Plain swimlane | Subdomain swimlane |
| --- | --- | --- |
| **Icon** | Today's swimlane icon | The Subdomain icon, in its green |
| **Banner** | Solid white, with the name | The same, and Event Modeling's Subdomain heading: icon, name and type |
| **Subdomain boxes inside** | Yes, as today | No. The lane is the Subdomain |
| **Sync with the Context Map** | Only through the boxes in it, as today | Its elements belong to that Subdomain's Bounded Context |
| **To CodeUp!** | Organization only | A Thread |

- Neighboring lanes in the same Subdomain share one heading, as Threads do.
- The menu sets the starting point. A lane's Subdomain can be added, changed or removed later. Adding one to a lane that
  holds boxes is refused, with the reason.
- Both kinds have the banner across the top, or turned up the left side (D12).
- Flow has the same two kinds, with the same banners. Its Subdomain boxes are Domain Boundaries of kind Subdomain. A lane
  sent from a Flow to an EventStorming keeps its Subdomain, so it arrives as a Thread.

### From big picture to design level

**Suggested: generate the Subdomain swimlanes in the same EventStorming, below the big picture.**

- **The link is already there.** An EventStorming and a Context Map link one to one (`model-linking.ts`), so a second,
  design-level model could not link to the same Context Map.
- **Nothing is duplicated downstream.** Subdomains with the same name are one Bounded Context, and elements with the same
  name in it are one entry (`apply-es-changes-to-cm.ts`), so the big picture and the lanes agree in the Context Map.

What it does:

- Copies; the big picture is not changed. Copies keep their `logicalId`, so a rename reaches both.
- One lane for each Command in a Subdomain, named by the Command, holding what follows from it. A Subdomain with no
  Command gets one lane. Same-named Subdomains along the timeline are combined.
- An arrow that crossed Subdomains becomes a pair of reference points. Until those exist, it is listed and not drawn.
- Running it again adds what is new and never changes or removes a lane someone has worked on.

### Threads

A Subdomain swimlane is a Thread:

- It has a status, scenarios and the completeness check.
- **No arrow crosses into or out of a Thread.** Drawing one offers a pair of reference points instead.
- Existing models keep their arrows. Giving a swimlane a Subdomain lists the arrows that cross it and offers to convert
  them.
- The Aggregate element says which Aggregate handles the Command. Where a Thread has only an Entity, that is read as
  the Aggregate and the report says so, unless the Domain Model already settles it.

### Reference points

A small element that says "this continues there" or "this comes from there", naming a Thread and usually an element.

| The other end is | What it means to CodeUp! |
| --- | --- |
| Another Thread of this model | The same Event, handled there. Copies of an element already share a `logicalId` |
| A Thread of another EventStorming, same context | The same, joined by `logicalId` across models |
| A Thread of another EventStorming, another context | **Integration:** it needs a Published Language contract, and must agree with the Context Map |

- It reuses the target that element links have (`LinkTarget`: a model and an element), so choosing and opening one
  works as links do. Links are "not part of the model's meaning"; **reference points are**, so they are their own
  element and not a kind of link.
- It is shown at both ends, so a Thread shows what depends on it. Within a model the other end is made automatically.
  In another model it is only suggested there: that model may belong to other people.
- A missing or inaccessible target is shown as such, and the report lists it.
- Usually the other end is a Policy reacting to this Thread's Event. A reference straight to a Command is allowed, and
  the report asks which Policy or Automation issues it.

Event Modeling could use the third row too. Its Threads already share a model, so only references to other models would
be new.

## Fields as text

A **Table | Text** toggle in the Fields section of Element Properties, for every model type that has Fields. Both edit
`elementProperties.fields`. **The text is never stored;** it is written from the fields when shown and read back into
them.

```
command PlaceOrder {
  string orderId @id @derived(generated)       // Assigned when the order is placed
  CartLine[] lines from "Cart View".lines
  Money total from "Cart View".total @secure
  string coupon = "NONE" @optional
}
```

It is the Published Language's field syntax, both forms (`string id` and `id : string`), with these additions:

| Addition | Holds |
| --- | --- |
| `from Element.field` | Mapped From. Quotes when the name has spaces |
| `@id`, `@optional`, `@derived(clock)`, … | Traits, and a Derived field's origin |
| A trailing `//` comment | The field's Description, so comments are kept |

- **It is a separate grammar that shares rules with the Published Language's.** That one is the contract other teams
  read, and traits were deliberately left out of it. A specification pasted from one works here; going the other way,
  the additions are dropped.
- **Only `from` is written.** The "to" side is the same fact seen from the other element. Text could show it as a
  read-only line; storing both would let them disagree.
- **Checking** is live, as in the Published Language editor, with line and column. Beyond syntax: unknown elements and
  fields in `from`, duplicate names, and a default that does not fit its type.
- **Text with errors cannot be saved or switched to the table.** It stays as typed until fixed or discarded.
- **Completion** for types, elements and their fields, since typing a mapping from memory is the hard part.

⚠️ **Field identity is the part to get right.** Each field has a hidden id that other elements' Mapped From points to,
and text has no id. So fields are matched by name when the text is read back. When exactly one name vanished and one
appeared, it is a rename and keeps its id. When several changed at once, the user is asked before any mapping is lost.

**Limits to settle:** the table allows names and types with spaces or punctuation, and rows with no type yet. The text
must show all of them without losing any, by quoting a name and by writing `?` for a missing type.

The same syntax is the natural home for operations and invariants in Phase 5.

## Architecture

```
Context Map ─┐
Event Model* ┼─ assemble ─→ Context Specification ─→ readiness report
Domain Model ┤               (JSON, one per context)      │
Published ───┘                                            ▼
                              generate by rule ─→ Claude writes behavior ─→ tests pass
```

\* or an EventStorming with Threads.

### 1. The Context Specification

One JSON document per Bounded Context: the whole input to generation. It is **compiled, never edited**, and held only in
the CLI's memory (D10). To change it, change a model.

```ts
interface ContextSpecification {
  formatVersion: string
  context: { logicalId: string; name: string; subdomainType?: string }
  sources: { modelId: string; type: string; seq?: number; contentHash: string }[]
  modules: ModuleSpec[]
  aggregates: AggregateSpec[]     // state, members, commands handled, events emitted
  valueObjects: ValueObjectSpec[]
  commands: MessageSpec[]
  events: MessageSpec[]           // internal, or published with a Published Language version
  views: ViewSpec[]               // fields, and the events each is projected from
  policies: PolicySpec[]          // event → command
  automations: AutomationSpec[]   // processor, message listener, process manager, saga
  threads: ThreadSpec[]           // from either model: its name, elements and scenarios
  integrations: IntegrationSpec[] // the other context, the relationship, the contract
}
```

- **Joining is by `logicalId`,** which already travels Event Model → Context Map → Domain Model.
- **Threads of both kinds become the same `ThreadSpec`,** so nothing after the assembler knows which model it came from.
- **A context may use both.** The same Thread modeled in both is reported, and the user picks one.
- **Same name, different `logicalId`:** reported as a likely match for the user to confirm. Never joined silently.
- **Conflicts** (the two models disagree on a type or a Field) are reported. The Domain Model wins for structure, the
  model with the Threads for behavior.
- **Layout is left out:** positions, sizes, colors.
- **Deterministic:** the same models give the same bytes, so the hash in `codeup.json` says whether anything changed.

The assembler is a pure module in DomoModeler, beside the readers it uses, behind one endpoint. The CLI never parses raw
model content, so a change to a model's stored shape cannot break an installed CLI.

### 2. The readiness report

What is missing or ambiguous, by context and Thread, each linked to its element. **Useful before any code exists**, so
it is the first thing to ship.

| Severity | Examples |
| --- | --- |
| **Blocks the Thread** | No element handles the Command. A Command reaches two Aggregates. A Field has no type |
| **Warns** | A Command has no scenario, or no Rejected one. No Field has the ID trait. An Aggregate is an Entity in the Domain Model. A scenario has no example values |
| **Informs** | An element is in one model only |

Information completeness is already checked in Event Modeling (`completeness.ts`); the report includes its results
rather than repeating its rules.

### 3. Generate by rule

No AI. The same specification gives the same files.

- Commands, Domain Events, Value Objects, identities, Views
- Aggregate skeletons, repository and other port interfaces, Policy and Automation skeletons
- Contract types from the Published Language, at the pinned version
- **One test per scenario:** Given replays events, When sends the Command, Then compares the events emitted, or
  expects a rejection and no events. A View's scenario projects the Given events and compares the View.

Names follow the domain, with no pattern suffixes (`Account`, not `AccountAggregate`), as DomoBank's `ddd-naming`
skill has it.

### 4. Claude writes the behavior

A short Claude Code skill, written by the CLI, says that this is a CodeUp! codebase, which files are generated and which
are hand-owned, the conventions, and how to run the tests. It holds no model data. It takes one Thread at a time:

1. Read the Thread's generated code and tests, and the code already there.
2. Write the command handling, state changes and projections in the hand-owned files.
3. Run the Thread's tests and repeat until they pass.

**It may not edit a generated test or type to make a test pass.** The CLI checks the hashes of generated files
afterward. A test that seems wrong is reported as a question about the model.

### 5. Files, ownership and the manifest

| | Generated | Hand-owned |
| --- | --- | --- |
| **What** | Messages, value types, ports, contracts, scenario tests | Aggregate behavior, adapters, wiring |
| **Next run** | Rewritten | Never touched; created once if missing |

There are no protected regions or markers inside files. Generated files live under their own directory.

`codeup.json`, committed with the code, maps each `logicalId` to its files, symbols and content hashes, and records
the hash of the specification it came from. It is what makes a rename a rename: the next run knows `OrderPlaced` became
`OrderAccepted`, updates the generated files, and lists the hand-owned places that still use the old name.

## Microservices or a monolith

**This is a setting in the customer's project, not something modeled.** The same generated context runs either way:

- One module per Bounded Context, and no imports from another context's internals. A generated test enforces it.
- Contexts communicate only through Published Language contracts.
- A monolith connects them with an in-process bus; services use a broker adapter.

The default is a modular monolith. A context can be moved out later without changing its domain code.

| Relationship | What is generated |
| --- | --- |
| Anticorruption Layer | A port in this context's language, and a translator from the upstream contract |
| Open Host Service, Published Language | The published contract, and the endpoint or publisher port |
| Conformist | Upstream contract types used as they are |
| Customer-Supplier, Partnership | A contract, and contract tests on both sides |
| Shared Kernel | One shared module, named as shared |
| Big Ball of Mud | Nothing inside it; an Anticorruption Layer is suggested on the side that faces it |

## What we reuse

| From | Use | Not used |
| --- | --- | --- |
| `domo-tactical`, `domo-actors` | The runtime for D1 | |
| `DomoArchi` | Its directory layout, and its port and adapter vocabulary for three languages | Its DSL, which holds names but no fields; its Aggregate template, which leaves behavior as a TODO |
| Published Language generators | Naming and type mapping per language | One file per language is the wrong shape for a project, so output is split |
| DomoBank skills | Conventions for Claude, and later a Cloudflare target | |
| CodeDig! CLI | Token entry, entitlement check, download, release process | |

⚠️ **Licensing, before Phase 3.** Generated code will depend on `domo-tactical`, whose `package.json` and README say
LGPL while the source file header checked refers to the GPL. Customers will ask. Settle the terms and make the files agree.

## The reference

**Ordering,** for Harborline Goods (dev, Ordering domain). It is familiar, small, and already says something true: its
decision log explains why stock is reserved before payment is taken.

**What the models hold today** (from `scripts/seed-docs-org.mjs`; ⚠️ the live models may since have been edited and
have not been compared):

| Model | Holds | Missing for CodeUp! |
| --- | --- | --- |
| **EventStorming,** Order Fulfillment Flow | One timeline: Place Order → Order Placed → Reserve Stock → Stock Reserved → Capture Payment → Payment Captured → Shipment Dispatched | Subdomains, swimlanes, an Aggregate, a View, Fields. Its Commands belong to three contexts |
| **Context Map** | Ordering, Inventory, Billing, Shipping, Catalog and their relationships | |
| **Domain Model** | Order, Order Line, Money, Shipping Address, Order Status, two events, a policy | Fields; Order Line and the values are not inside Order; no failure events |
| **Hexagonal, ADR Log** | Ports and adapters around Order; three decisions | |
| **Event Model, Domain Story, Published Language** | Nothing | All of it |

**The Threads** (D8):

| Thread | Command → Event | Scenarios |
| --- | --- | --- |
| Place Order | Place Order → Order Placed | Placed. Rejected: no lines |
| Confirm Order | Confirm Order → Order Confirmed, by a Policy on Billing's Payment Captured | Confirmed. Rejected: already canceled |
| Cancel Order | Cancel Order → Order Canceled, by the Shopper, or a Policy on Payment Declined | Canceled. Rejected: already dispatched |
| Record Dispatch | Record Dispatch → Order Dispatched, by a Policy on Shipping's Shipment Dispatched | Dispatched |
| View Order Status | The View, from the four events | One for each status |

That is one Aggregate, rejections, a View, Policies, and an event published to a second context: Order Placed, to
Inventory, which is Phase 4's second context.

**Models to add:** a Domain Story (a shopper buys; the business fulfills), the Event Model, a Published Language for
Order Placed, and design-level EventStorming with the same Threads once Phase 1b allows it. The big-picture
EventStorming stays as it is: it shows where a team starts.

⚠️ The documentation's screenshots come from this organization. New models are added beside the existing ones, and
existing ones are changed by hand or with the seeder's `--only`, since a normal seeder run overwrites every model.

## Phases

Each is useful alone. The order puts the least certain part first.

### Phase 0: the reference, by hand

Complete the models of Ordering described in "The reference", then **write by hand the code CodeUp! should produce,** in
this repository.

**Done when** its tests pass and Vaughn would accept the code in review. Everything later is measured against it.

### Phase 1: assemble and report

The CodeUp! dialogs, their records and the badge ("Where decisions are kept"), then the assembler, the endpoint, and the
readiness report, all in Domo Modeler. The dialogs come first, because the assembler reads what they save. No CLI and no
code generation.

Includes one fix that stands alone: **Published Language sync reads the Fields table.** Today it reads only
declarations written in the Specification Markdown, and `source-elements.ts` drops `fields`. Event Modeling Phase 1
recorded this as "later".

Two pieces of modeling work run beside Phases 0 to 3 and do not block them. Each is useful to people who never
generate code:

- **Phase 1a: Fields as text.** Best first, since writing the reference's Fields will show how well it works. **Done
  when** any set of fields survives table → text → table unchanged, ids and mappings included.
- **Phase 1b: Threads in EventStorming,** in five steps: the two kinds of swimlane, with banners and sync; generating
  Subdomain swimlanes from the big picture; scenarios and the check; reference points within a model; reference points
  to other models. Event Modeling's scenario and completeness code is generalized, not copied.
  **Done when** the reference, modeled again in EventStorming, assembles to the same Threads.

**Done when** the reference assembles with no gaps, and removing any one scenario, Field or link is reported.

### Phase 2: the CLI and rule-based generation

`domo-codeup`, in this repository: `check` (the readiness report), `generate`, and `verify`. Offer `dcu_` keys in
Account › Tools and accept them on the server, with the same live membership and entitlement checks CodeDig! gets, plus View access to every model read.

**Done when** the generated files match the reference's, a second run changes nothing, and hand-owned files survive a
regeneration.

### Phase 3: Claude writes the behavior

The skill, the conventions, and the check that generated files were not altered.

**Done when** the reference's tests pass from an empty hand-owned directory, on several runs in a row, with no person
editing code. Record how often it succeeds and what it costs; that decides whether Phase 4 starts.

### Phase 4: a second context

Integration, the in-process bus, one broker adapter, and the import rule.

**Done when** both contexts pass the same tests as a monolith and as two services.

### Phase 5: operations, invariants and constraints

The missing part of `.ddml`, as properties in the Domain Model: an Aggregate's operations, its invariants, and
constraints on a Field (range, pattern, length). `CodeElementProperties` in `element-properties.ts` is reserved for
this. Phases 0 to 4 will show which of these scenarios cannot express, so design it then.

### Phase 6: release

User documentation (`22-code-up.md`), the download in Account › Tools, and removing "Coming soon" from the four places
that hold it: two sets in `addon-availability.ts`, `COMING_SOON_ADDONS` in `billing.ts`, and the docs. Not advertised
before it ships (`PLAN-POLICIES.md` §9.2).

### Phase 7: afterward, in no set order

- **Java and C#.** A target is a set of templates, conventions and one reference context.
- **Drift.** Compare the manifest with the code. CodeDig! can supply the code side for Java and C#; it mints ids from
  source identity, so the manifest is what connects them to a model's `logicalId`.
- **Architecture links,** so Hexagonal and C4 models join by identity instead of by choice.
- **MCP server,** for reading live models and proposing model changes. Its security requirements are already written.

## Security

- The endpoint authenticates every request and checks access to **each** model it assembles. A model the user cannot
  view is named as missing, and its content is not included.
- Model text is untrusted input to Claude. It reaches Claude as names, tests and comments in the
  code, and the skill says to treat those as data.
- Generated paths and identifiers come from model names, so they are sanitized, and the CLI refuses to write outside
  the project directory.

## Tests

| Part | Test |
| --- | --- |
| Assembler | Unit tests from stored model content: joins, conflicts, missing models, identical output for identical input |
| Endpoint | Real-SQLite handler tests: membership, model access, plan, wrong tool token |
| Fields as text | Round trips over generated field sets: names with spaces, missing types, every trait and origin; renames keep their mappings |
| Threads | The same context as an Event Model and as an EventStorming gives equal `ThreadSpec`s |
| Generator | Compared with the reference, **and compiled and run**. Text comparison alone would accept code that does not build |
| Ownership | Regenerate over edited files; rename an element; delete one |
| Claude step | Repeated runs on the reference, scored by its tests. Not part of the deploy gate: it costs money and varies |

## Not in this plan

- Two-way synchronization of code and model. Differences are reported and a person decides.
- User interface code from Screens and Mockups.
- Infrastructure as code from Cloud diagrams.
- Suggesting Subdomains from a Code Dig, which is separate work recorded in `DomoCodeUp.md`.

## Open questions

1. **Event sourced, or stored state?** Suggested: event sourced for the reference, since scenarios are already written
   as events, with stored state as a later per-Aggregate choice. Harborline's Hexagonal model already names a
   KurrentDB Order Repository, an event store.
2. **Where is that choice recorded?** Settled by D14: a default at the Product level, which a Domain can change for
   one of its contexts. See "Where decisions are kept".
3. **Does the readiness report need the CodeUp! add-on?** Suggested: no, include it wherever Event Modeling is. It
   improves models for everyone and shows what CodeUp! would do.
4. **May one Command change two Aggregates?** The report blocks it, following one Aggregate per transaction. Confirm
   that it should block and not warn.
5. **Can an Event Model and an EventStorming feed one Context Map?** Settled by D14: not through links, which are one to
   one, but both can be selected as sources of Threads. Ordering's Event Model is selected, and stays unlinked.
