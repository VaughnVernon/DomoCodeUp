# CodeUp!

Generate working, tested code for Bounded Contexts from the models in Domo Modeler, deployable as a modular monolith or
as microservices.

**Status (2027-01-01):** Phase 0 is complete. Every required part of Phase 1 is built, and its "Done when" list is still to be run as a whole. Phase 2 is built, except for a run with a real `dcu_` key, a check of a
context with no Domain Model, and packaging. Phase 3 is well along: the last two of four trial runs passed every test. Nothing later has started. **Sagas are decided (D67 to D71), and come before the contracts between contexts.** `DOMO-MODELER-BRIEF.md` has this as a table, with the pieces that are left.
Decisions made are under "Decisions"; the rest are open.

**Where the work is:** this repository holds the CLI, the generator, the Claude Code skill, the reference code, and all
CodeUp! documents. The DomoModeler repository holds the assembler, its endpoint, the readiness report, the keys, and the
editor changes. Paths such as `components/…`, `workers/…`, `scripts/…`, and `docs/user/…` are in DomoModeler.

This plan replaces the pipeline proposed in [`DomoCodeUp.md`](./DomoCodeUp.md). That
document's central idea stands: the models carry intent and structure, and Claude with the project's conventions
carries implementation. Its section on securing a plaintext MCP path also stands, for when there is an MCP server.

## Decisions

| | Decision | Date |
| --- | --- | --- |
| **D1** | The first target is TypeScript on `domo-tactical` and `domo-actors`. Java and C# follow once the pipeline is proven. | 2026-12-24 |
| **D2** | A model with **Threads** is required to generate behavior: an **Event Model** (vertical) or an **EventStorming** (horizontal, one Thread per swimlane, named there). Without one, CodeUp! generates a skeleton only and says so. Arrows join EventStorming Threads for now, as they do an Event Model's (Vaughn, 2027-01-01); a **reference point** may stand for the other end later. See "Threads in EventStorming". | 2026-12-24; changed 2027-01-01 |
| **D3** | Claude is called with the customer's own account, never ours, and customer data does not pass through our servers on the way. The CLI and Claude Code both run on the customer's machine. See "How it runs" and "What is disclosed". | 2026-12-24 |
| **D4** | Fields can be edited as text as well as in the table: two views of one set of data, with syntax checking. See "Fields as text". | 2026-12-24 |
| **D5** | The reference is **Ordering** at Harborline Goods, the sample business in the dev documentation organization. BIAN's Current Account is too complex to start with. See "The reference". | 2026-12-24 |
| **D6** | EventStorming has an Aggregate element, after Entity in the toolbar's Model menu. It is for design level; a big-picture session has little use for it. Right-click Change Type offers it too. | 2026-12-24 |
| **D7** | An Aggregate stays an Aggregate through the Context Map to the Domain Model, from EventStorming and Event Modeling, and back. What it contains stays in the Domain Model. | 2026-12-24 |
| **D8** | The five Ordering Commands and the Order Status View, with their rejections, are what the reference code has to do. See "The reference". Revised: Record Reservation and Record Payment replaced Confirm Order, and the View has five Threads (D24). | 2026-12-26 |
| **D9** | CodeUp! has its own repository, `DomoCodeUp`, as CodeDig! does. | 2026-12-25 |
| **D10** | The CLI holds the model data in memory and never writes it to disk. Claude Code works from the generated codebase and a small skill. The decisions and the Glossary are documents, and are written (D51). See "What is disclosed". | 2026-12-25 |
| **D11** | EventStorming has two kinds of swimlane: plain, and Subdomain. No Subdomain box may be inside a Subdomain swimlane. See "Subdomain swimlanes". | 2026-12-25 |
| **D12** | A banner runs across the top of its swimlane by default, or up the left side with the existing Name position menu. | 2026-12-25 |
| **D13** | Every Subdomain swimlane is a Thread, with no separate step to mark it. Plain swimlanes are organization only. | 2026-12-25 |
| **D14** | EventStorming and Event Modeling are both sources of Threads, and the user selects the models CodeUp! uses. The selection and the other decisions are kept in Domo Modeler, at the Domain and Product levels; the CLI only reads them. See "Where decisions are kept". | 2026-12-25 |
| **D15** | Decisions are made in the dashboard, never inside a model: a Product's defaults in a dialog, and a Domain's in its CodeUp! artifact (revised by D30). Selected models get a CodeUp! badge. See "Where decisions are kept". | 2026-12-25 |
| **D16** | An Aggregate **stores its current state** by default, and still emits its Domain Events. Event sourced is the other choice, in the Product's and Domain's settings. The reference is stored state. See "Stored state". | 2026-12-25 |
| **D17** | A Command that reaches two Aggregates **blocks** its Thread. It is not a warning. | 2026-12-25 |
| **D18** | An order's stages are the live models' own: Placed, Reserved, Captured, Dispatched, Canceled. "Confirmed" is not a stage: it already means the shopper's own confirmation. | 2026-12-25 |
| **D19** | Each context names its own fact. Shipping emits **Shipment Dispatched**; Ordering then emits **Order Dispatched**. No two contexts emit an Event of the same name. | 2026-12-25 |
| **D20** | Money is an amount in cents, in US dollars, with no currency until the future. The models and the Published Language agree. | 2026-12-25 |
| **D21** | **The domain model recognizes a repeated message,** not the edge of the context. A Value Object in the model's own language knows what has already been done, and a Command for it is ignored: nothing changes and no Event is emitted. In Ordering that is Order Status, which knows the stages reached. There is no deduplication or resequencing in adapters. | 2026-12-25 |
| **D22** | An Order Line holds a **Product:** SKU, description, and price, from the Catalog Context, as they were when the Order was placed. **The browser sends each line's SKU, quantity, and the price that the shopper saw, which is only compared** (changed 2026-12-27). The official price comes from the Catalog, which answers Ordering's query with a set of Views, one for each SKU: a use of a View that is not for a screen. When any price differs, whether it changed while the shopper waited or was altered in the request, the Order is rejected and says what each price is now (D54). | 2026-12-25 |
| **D23** | **In an Event Model, another context's Event has its own Thread in its own Subdomain,** just left of the Thread that listens for it. A Message Listener there receives it. The source's Thread may show only the Event, or outline how it comes about. | 2026-12-25 |
| **D24** | **In an Event Model, a View is shown again just right of each Event that updates it,** in a Thread of its own, named for the View and the stage. It is one View, not several: CodeUp! joins its Threads by the View's `logicalId`, generates one projection, and takes each Thread's scenarios as its tests. This is for clarity, and is not required: one Thread that receives every Event means the same. | 2026-12-26 |
| **D25** | **No payment is drawn while a line is back-ordered.** Billing authorizes the full amount first (Payment Authorized), which holds it without drawing it; it is captured once the back-ordered lines are ready to ship. Inventory's Back-Order Filled tells Ordering that they are (D43). | 2026-12-26 |
| **D26** | **A refused Command returns its reason; it is not thrown.** `domo-actors` treats a throw as a fault, and suspends and restarts the actor. An ignored Command succeeds with no Events. | 2026-12-26 |
| **D27** | **Enum** is a Domain Model element with a name and a list of values. A Field uses it as its type, by `logicalId`, as it does any element. It is a type and not a Trait: a Trait says how data is used, and has no name or values to give. A Published Language still publishes it as `string`. | 2026-12-26 |
| **D28** | **A Field holds One, a List, or a Set** of its type. This replaces Array, and is never an element of its own. `[]` means List, so existing Fields keep their meaning. In text: `List<OrderLine>`, `Set<Stage>`. No collection holds a collection. A Published Language publishes a Set as an array. | 2026-12-26 |
| **D29** | **CodeUp! never guesses.** What the models do not say is not generated; the readiness report names it instead, with a suggestion where it can, such as "this description seems to list fixed values". If generating the code would need a guess, a modeling feature is missing, and it must be built. | 2026-12-26 |
| **D30** | **CodeUp! is an artifact in the dashboard,** one per Domain, with its own record, as a Published Language has. It holds each Bounded Context's choices, and later its readiness report. The defaults stay with the Product. Replaces the Domain's dialog in D15. | 2026-12-26 |
| **D31** | **A Domain Event carries the individual Fields of the Command that caused it,** not the Aggregate as one Field. What the Aggregate itself decides is added. Order Placed therefore carries the buyer and the order lines from Place Order, and the order's id, number, and total from the Order. | 2026-12-26 |
| **D32** | **Ordering holds no shipping address.** A user identity service has it, by the buyer's id. One address for each user is supported for now; later, a shopper could choose among several registered with their account. | 2026-12-26 |
| **D33** | **A shopper may cancel or follow only their own order.** Cancel Order, Order Canceled, and the Order Status View carry the buyer. Anyone else is told "There is no such order", as for an order that does not exist. When Billing declines a payment, no shopper is asking, and the buyer is empty. **A shopper must give a reason for canceling** (Vaughn, 2026-12-31), as the contract of Order Canceled requires. | 2026-12-26 |
| **D34** | **Id is a Field type,** like `string`, and choosing it checks the ID Trait. A Published Language publishes it as `string`. | 2026-12-26 |
| **D35** | **Events are flat:** their own fields are scalars and strings, such as `buyerId`, and not data types to navigate, such as `buyer.id`. A Message Listener is then easier to write. Commands, Aggregates, and Value Objects stay as they are. The Published Language's docs show both designs, since both integrate equally well. A list of structures keeps one type, which is flat too: Order Line. The reference, the Domain Model, the Event Model, and the contract drafts follow this. | 2026-12-26 |
| **D36** | **A product is identified by its `sku`,** which is Harborline's own and assigned in the Catalog. A manufacturer's code can clash with another's, so it is never the identity. If products come in variations later, the Catalog can group their SKUs under a product id, and Ordering does not change. (What identifies an Order is D61's.) | 2026-12-26 |
| **D37** | **An Order Line stays an Entity,** and `backOrdered` is the only one of its Fields that can change. **A Command never holds an Entity.** Place Order holds the flat Ordered Line, as Order Placed does. It has no `backOrdered`, so no caller can set that. | 2026-12-26 |
| **D38** | **ReadOnly is a Field Trait:** the Field is given its value when the element is created, and never changes. **Every Field of a Command, Domain Event, Value Object, or Record is always ReadOnly,** by rule: nobody has to check it, and a missing Trait there is never a gap in the model. The Trait is for an Aggregate or Entity, whose Fields can otherwise change. On a List or Set, nothing is added or removed, but an Entity in it can still change its own Fields. The generated Field cannot be assigned again (`readonly` in TypeScript, `final` in Java). The ID Trait does not imply it, since a Field such as a payment id can be filled in later. | 2026-12-26 |
| **D39** | **CodeUp! generates everything that the models can supply, in the normal directories, and the user's code goes in `handlers`** (`handler` in Java, `Handlers` in .NET), a subdirectory, package, or namespace of whatever calls it. A generated method calls the user's handler and applies what it decides. CodeUp! creates a handler that is missing, and otherwise never touches that directory. A handler that the user deletes is created again, clean. See "Files, ownership, and the manifest". Replaces a separate directory for generated files. | 2026-12-26 |
| **D40** | **The Domain Model can declare functions** on a Value Object, Entity, or Aggregate: a name, parameters, a return type, and a description, but no body. CodeUp! generates the method, and it calls the user's handler (D39). Moved from Phase 5 to before the CodeUp! artifact, so that generated types get their behavior back and the assembler can read functions from the start. Invariants and constraints stay in Phase 5; handlers cover them until then. | 2026-12-26 |
| **D41** | **On a screen's Field, a Mapped From together with a Session origin means that the two must match.** The Order Status Screen's `buyer` comes from the View's `buyer` and from the session, so the View is shown only to its own Buyer; anyone else is told what they would be told if it did not exist. CodeUp! generates that check, on the server. **A Command still takes the person from the session only,** never from a screen, since a browser could send someone else's id. | 2026-12-26 |
| **D42** | **A Field can have more than one Mapped From,** each from a different element. The View finds the order that each Event is about by that Event's `orderId`, and Cancel Order's Fields come from the screen or from the Payment Declined listener. Without this, CodeUp! would have to guess. | 2026-12-26 |
| **D43** | **Inventory says when back-ordered lines have stock,** with its Event Back-Order Filled, which names those lines. Ordering records it with Record Back-Order Fill, and emits Back-Order Fill Recorded, which also names any lines still back-ordered. The Order stays Reserved. When none is left, Billing captures the payment, once (D44). **The Order ships whole for now;** shipping the lines in stock first is ADR-0003, still only proposed. A repeat is recognized by the lines themselves (D21). | 2026-12-26 |
| **D44** | **Replaced by D67, 2027-01-01.** The reference, the live models, and the generator still follow it until Sagas are built. **A Policy between contexts is fulfilled by a Message Listener in the context that acts** (Vaughn). A Policy in a big-picture EventStorming says what must follow an Event; the listener is how that is done, and its Definition names the Policy it fulfills. Inventory's Order Placed Listener issues Reserve Stock. Billing's Reservation Recorded Listener issues Capture Payment, or its Back-Order Fill Recorded Listener does when lines were back-ordered; each does nothing while any line still is. So Ordering announces facts and asks nothing of either, and publishes Reservation Recorded and Back-Order Fill Recorded. Replaces an earlier D44, where Ordering's Policies issued those Commands. | 2026-12-26 |
| **D45** | **Anyone, on any plan, can configure a CodeUp! artifact and see its readiness report.** Only generating code needs Pro and the CodeUp! add-on: the CLI, its keys, and the specification it reads. The server checks the purchase, not only the plan. | 2026-12-26 |
| **D46** | **The readiness report helps; it never sells and never scares.** It is short, says what is ready first, and fixes what it can with one click. It is the same on every plan, and what a plan lacks is never one of its items. See "The readiness report". | 2026-12-26 |
| **D47** | **Partial shipments come later, as a test of regeneration.** For now an order ships whole, and Inventory keeps the lines it holds while any other is back-ordered (added to ADR-0001). Once CodeUp! can generate and regenerate Ordering, the change is made in the models, with the user's handlers already written. See "Partial shipments". | 2026-12-26 |
| **D48** | **What a Policy becomes** (Vaughn). *Between contexts,* a rule of a Saga (D67). Until Sagas are built, a Message Listener where the action is (D44). Within one, its tag says which kind it is. **No tag:** a reaction, from an Event to a Command, with a handler that says whether to act. **Rule:** a business rule, which covers a constraint and a Specification too, since those differ in how the rule is written, not in what is needed. It can declare functions, such as `isSatisfiedBy(order: Order): boolean`, and is then a class of its own beside the Aggregate, with a handler for each; without any, it is a rule that the Command's own handler carries out. **Projection:** how Events become a View's Fields. The View's Mapped Froms already say so, so drawing one is optional, and adds its name and Definition to the generated projection. | 2026-12-26 |
| **D49** | **Code is generated from a contract's newest version that isn't Deprecated,** a Draft included, since contracts and code are often written together (Vaughn). **A Draft brings a friendly reminder to publish,** and never blocks: in the readiness report, at the end of `generate`, and in the comment on the generated contract. | 2026-12-26 |
| **D50** | **The specification holds only Threads that are ready,** so the CLI never meets anything unfinished. The others are named, and what was generated for one earlier is kept. | 2026-12-26 |
| **D51** | **The Domain's ADR Logs and Glossary are written into the codebase** (Vaughn), as Markdown in `docs/adr/` and `docs/glossary/`, so that people and Claude Code know why the code is as it is and what its words mean. The artifact selects them: a linked one is selected to start with, and can be taken out. They are generated files, so a change is made in Domo Modeler. Every decision is there with its status, and only an Accepted one is to be followed. | 2026-12-26 |
| **D52** | **An Aggregate's Commands and functions can be mixed, but one action is not declared twice** (Vaughn; until experience says otherwise). A function named as a Command that the Aggregate handles, ignoring case, is that Command, and the Command wins: its Fields' sources, scenarios, and Events depend on it. If the parameters agree, being the Command or its Fields in order, the report suggests removing the function. If they disagree, the Thread waits until the user keeps the Command's, changes the Command, or renames the function. A function that changes the Aggregate and has no Command is suggested as one. The editor notes it and never blocks. The generated method takes the Command, so a new Field doesn't change its signature. | 2026-12-26 |
| **D53** | **A context stays as it was when a Thread generated for it before is no longer ready** (Vaughn). Its files hold several Threads' code together, so one Thread's can't be kept while the others change. The run names the Thread, and the context's other changes wait until it is ready. Refines D50. | 2026-12-26 |
| **D54** | **An Aggregate can ask a Domain Service while it decides on a Command** (Vaughn). Order calls `OrderPricing.confirmPricing(orderLines)`, which queries the Catalog, and the answer decides between Order Placed and **Order Rejected.** The interface is generated in the `model`; the user writes what it does in `infrastructure/handlers`. A Domain Service is given to the handlers of the Commands whose Aggregate has an arrow to it, wherever the service is drawn (changed the same day, when Vaughn gave Order Pricing a Thread of its own), and its answer is always waited for. **Order Rejected is an Event,** and the Order is saved at the stage Rejected, so that it is known how often this happens; any other refusal is still only returned (D26). A Command with more than one way to turn out tells whoever asked which Events it led to. The Order asks before Order Placed, so that Inventory and Billing never act on a price that isn't confirmed. | 2026-12-27 |
| **D55** | **Who may see a View depends on who asks for it** (Vaughn). *A screen shows it, and the Domo models say whose it is:* the check is generated (D41). *A screen shows it, and the Domo models don't say:* the user writes the check in an access handler, and requests fail until then. *No screen shows it:* there is no person to check, so it has neither a way for one to ask nor an access handler. Another context may still query it, as Ordering does the Catalog's product pricing; then what is checked is the calling service. That is generated once queries between contexts are. | 2026-12-27 |
| **D56** | **Behaviors can be declared in EventStorming and Event Modeling too** (Vaughn), on an Aggregate, a Domain Service, and a Policy, since many users won't make a Domain Model. They are the same functions, on the same element, wherever it is drawn. Not in Domain Storytelling or Flow Architecture yet, since no Threads come from those. Extends D40. | 2026-12-27 |
| **D57** | **A Domain Model is optional** (Vaughn). Without one, CodeUp! uses **conventions:** the same for every model, documented, and stated in the readiness report. A convention isn't a guess, which would be about one model (D29). See "Without a Domain Model". | 2026-12-27 |
| **D58** | **Commands with no Aggregate decide from a stream** (Vaughn), and a Command Handler does the reading and saving. The scenarios say which Events are in it, and which Field says which one. The user names it once. Its state is a generated Record of what its Events say. | 2026-12-27 |
| **D59** | **Stored state and event sourcing are both supported, with and without an Aggregate** (Vaughn), by the context's setting; neither is a special default. **A Command's handler is given the state and the Command, and returns the new state and the Events.** The new state is what is stored, or when event sourced, a snapshot if it is time for one. **A View's projection** is given the View as it is, the Event, and the new state. See "Writing and reading". | 2026-12-27 |
| **D60** | **Auto-fill** (Vaughn): a setting of an EventStorming or Event Model that fills in an Aggregate's and a View's Fields from the Commands and Events around them. It only adds, what was deleted stays deleted, and what a person edits is theirs. What it adds is in the Domo model, where it can be seen and corrected, so nothing is left to a convention in the generator. Never called "derive": the Derived Trait means a value with no source in another element. See "Auto-fill". | 2026-12-27 |
| **D61** | **An identity is a generated UUIDv7, and what people read is another Field** (Vaughn). Order has `orderId`, which can't be guessed and is unique everywhere, and `orderNumber`, which the Domain Service Order Number Provider gives an accepted Order. An Order is never found by its number. **Each Event also has an id of its own,** a UUIDv7 as well, since a journal needs one for each entry and an Aggregate's id would repeat through its stream. ⚠️ A UUIDv7 sorts by time only roughly, across servers, so **order comes from the stream's version and the journal's global position,** never from an id. A natural key, such as a `sku`, can still be an identity (D36). | 2026-12-27 |
| **D62** | **The Enrichment Trait means that a Field isn't necessarily mapped any further** (Vaughn). So the completeness check doesn't say "Nothing maps from…" about it. It still needs a source, and it isn't Optional: a value has to be there unless it has that Trait too. | 2026-12-27 |
| **D63** | **Domo Modeler fills in what it can know, and asks only what only the user knows** (Vaughn). Nobody has to remember a detail that isn't critical to delivering the product. **Where a Field's value comes from is one question with set answers,** asked in the editor, and only when nothing leads to the Field. The readiness report has the same question for any that was left. Traits follow from the answer, and from the Fields that it is mapped from. See "Traits and origins". | 2026-12-29 |
| **D64** | **Example data fills itself in, from one end of a model to the other** (Vaughn). Choosing an element for a scenario fills in its values, changing one changes every value that comes from it, and nobody types JSON. What a rule decides or calculates is never made up, since the generated tests would then expect it. See "Example data". | 2026-12-29 |
| **D65** | **What a person is comes from where the person is.** The session belongs to the Screen, so a Command mapped from it takes it from the session, and the browser is never asked for it. A Message Listener has no session. | 2026-12-29 |
| **D66** | **Time can start a Thread, and a Thread can end on purpose** (Vaughn). A **Timer** is a kind of Automation that always begins its Thread and leads to an Event. With no arrow into it, it repeats; with one, from an Event in another Thread, it is a deadline. An **End** says that the chain stops here, for a process that only works in the background; it has no Fields, is never required, and generates nothing. Piece 30 in the brief adds both to Domo Modeler, and Phase 3b generates the Timer. | 2026-12-31 |
| **D67** | **A process that runs across contexts is one Saga** (Vaughn). It is a Saga Participant, an Adapter (a Message Translator), and a Content-Based Router at once: its rules say what each message leads to. `OrderSaga` has all nine of Harborline's. It runs in one context, which is Ordering's by default, since most of its Commands go there. Every context that takes part, that one included, has a `SagaParticipant`, which hides the messaging technology, and **always listens:** that is a rule, and not a setting. Each process has one topic, such as `ordering-process`. A model may still have several Sagas with one rule each. Replaces D44, and what D48 says of a Policy between contexts. See "Sagas". | 2027-01-01 |
| **D68** | **A process has one controlling state by default, and never more than two** (Vaughn). The default is the Aggregate that records its progress, as Order does in `status`, and the Saga then saves nothing. A message counts as handled only after its Command is sent, so none is lost. Only where no Aggregate records progress, or a rule needs what it doesn't know, does the Saga have a stream of its own, by **Message Sourcing:** every Command, Query, Event, and answer that it receives or issues, appended together for each step. Nothing else is kept for a process: no list, no count, and no record of ticks. | 2027-01-01 |
| **D69** | **The controlling state says when a process is stuck** (Vaughn), and a repeated signal wakes the Saga to check. What is overdue has its latest Event sent again, so the same rule issues the same Command, with the same `id`. To begin with, one minute and three retries, both in the configuration; then it is reported as stuck. **A participant that ignores a repeat sends its original Event again,** or a lost answer could never be recovered. The domain model still only ignores it (D21). | 2027-01-01 |
| **D70** | **A participant that refuses a Command sends `CommandRefused`,** with the Command's `id` and the reason (D26), since nobody waits for an answer on a topic. With no rule for it, it is reported to the people who run the system. | 2027-01-01 |
| **D71** | **One element, Saga / Process, in EventStorming and Event Modeling.** It takes the place of Event Modeling's Message Listener, Process Manager, and Saga. Processor stays, only for working through a to-do list. A Saga / Process says where it runs, its controlling Aggregate, the Field that holds the progress, and which values end it. Piece 33 in the brief adds this. | 2027-01-01 |

### How it runs

**CodeUp! is not between Claude Code and Domo Modeler.** Those two never connect. The CLI runs first and leaves a
codebase behind; Claude Code then works on that codebase.

| Step | Where | What happens |
| --- | --- | --- |
| 1. Get the key | Domo Modeler, Account › Tools | Download the CLI and create a CodeUp! key (`dcu_…`). It is shown once; only its hash is stored |
| 2. `domo-codeup generate` | The user's own terminal, not Claude Code | Asks for the key, fetches the specification into memory, writes the code, tests, manifest, and skill, and exits |
| 3. `/codeup Place Order` | The user's own Claude Code, in the project | Claude reads the generated code, writes the behavior, and runs the tests. **`/codeup` alone** writes every Thread that has something unwritten, one at a time |
| 4. `domo-codeup verify` | Anywhere, including by Claude | Checks that no generated file was altered. Needs no key and no network |

**CodeUp! never starts Claude Code** (Vaughn, 2026-12-27). It was just given a key, it is the user's account and cost, and some will write the
handlers by hand. So when there are new handlers, **`generate` ends by saying what comes next:** "Those 16 files are yours to write. To have Claude Code
write them, run `claude` in shop, then `/codeup`, or `/codeup` and the name of a Thread."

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
| Names of the context, Aggregates, Commands, Events, Views, and Fields | Type, member, and file names |
| Field types and traits; values that are fixed or defaulted | Types and code |
| Scenarios, with their example values and rejection reasons | The tests |
| Which Event leads to which Command | Policy and Automation skeletons |
| Description and Specification text of a generated element | Comments on that element. A rule that no scenario covers has nowhere else to go |
| The selected ADR Logs and Glossary, in full (D51) | Markdown in `docs/` |
| Model element ids, names, and hashes | `codeup.json`, which is what makes a rename a rename |

**Not in the codebase:** the specification, the diagrams and their layout, contexts that were not generated (except a
name or contract this one integrates with), tags, comments, people, and the Domo key.

- **Claude Code sends what it reads** to Anthropic or the customer's cloud provider, under the customer's account. So the
  names, Fields, scenarios, and comments above are disclosed to that provider. This is inherent in having Claude write
  the code, and is no more than any codebase it works on.
- **A decision can say more than code does,** such as a cost, a supplier, or a person's name that someone wrote in it. So the artifact says
  that whatever is selected goes into the codebase, and a log or glossary can be left out.
- **Domo never receives** the customer's source code, prompts, or Claude credentials.
- **Without Claude:** stop after step 2 and write the behavior by hand. Nothing goes to Claude.
- **The account matters.** Team, Enterprise, and API data is not used for training unless the customer opts in; on Free,
  Pro, Max, and Ultra it is when that setting is on ([Data usage](https://code.claude.com/docs/en/data-usage), read
  2026-12-25). The user documentation recommends a commercial account.

## What changed since the first documents

| Then | Now |
| --- | --- |
| The Domain Model is a placeholder | It exists, with containment rules, relationships, and sync with a Context Map |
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
| State-transformation functions, such as `transactDeposit` | Handlers, which the user owns (D39). A Value Object's `Functions` are declared in the Domain Model (D40) |

## What each model contributes

| Model | Contribution |
| --- | --- |
| **Context Map** | The Bounded Contexts to generate, and how each pair integrates |
| **Event Modeling** | Behavior. Each Thread's scenarios are its tests |
| **EventStorming** | Behavior, where its swimlanes are Threads with scenarios. Otherwise discovery, giving a skeleton |
| **Domain Model** | Structure: Modules, Aggregates and what they contain, Entities, Value Objects, Domain Services |
| **Published Language** | The versioned contracts between contexts |
| **Hexagonal, C4** | Hints: ports, adapters, technologies. Read by a person's choice, since they have no link to the others yet |
| **ADR Log, Glossary** | Documents in the codebase (D51). No code is generated from them |
| **Domain Storytelling** | Discovery. It reaches CodeUp! through the Context Map; alone it gives a skeleton |
| **Code Dig** | Drift detection, later (Phase 7) |

### Why the Domain Model is not the only source

The first document made it the "compilation target" that every other model feeds. The sync that feeds it does not
carry behavior:

- The Context Map's behavior model is lists of named entries with their properties. It has no arrows.
- An Aggregate arrives as one (D7), but not what it contains, nor the Commands it handles.
- Specifications, Command Handlers, and Application Services do not sync, by design (`event-modeling/model/sync-source.ts`).
- A seeded Domain Model starts with no relationships (`seed-from-context.ts` returns `edges: []`).

That is right for those models. It means CodeUp! reads the Event Model or EventStorming directly and joins it to the
Domain Model.

### Without a Domain Model

What CodeUp! does by convention (D57), each stated in the readiness report:

| What the Domo models have | What is generated |
| --- | --- |
| An Aggregate with Fields, in an Event Model or EventStorming | The same as with a Domain Model: its Fields are its state |
| No Aggregate | A Command Handler that decides from a stream (D58) |
| A Field with a primitive type | That type |
| A Field with a type that is defined nowhere, such as `Money` | Nothing until it is settled. The report offers a primitive type, or a small Domain Model started from what is there |

**Which stream** (D58). A Command's Given is the history that it decides from, so the scenarios answer it:

- **Commands and Events that share scenarios share a stream.** A View's scenarios don't count, since one View can read several.
- **Its identity** is the Field whose example value is the same in every Event and Command of each scenario that has a history. A Command
  with no such Field, such as Place Order, starts a new one.
- **Mapped From is a second check, not the source.** See below.
- **The user names it once:** "These six Commands share `orderId`. What is the name of the state that they change?" The answer is kept in the
  artifact. It is the name of an Aggregate that nobody has drawn, so the report also offers to add it.

**What the report asks when the scenarios don't settle it** (Vaughn, 2026-12-27). It never picks an answer. The words are in the brief's piece 12:

| When | It asks for |
| --- | --- |
| No Field is found yet that the Commands share | The name of the state that they change, listing the Commands by name |
| The scenarios join Commands that were given different names | Which of those names is right |
| Two Fields are the same throughout, as an id and a readable number could be | Which one says which Order it is |
| No scenario has a history to show the identity | Whether the one Field that could be it is |
| A Command has no scenario | A scenario, since nothing else says whether it starts a new one |

**What Mapped From adds** (Vaughn, 2026-12-27). It never picks an answer, names a stream, or joins Commands:

- **When it disagrees with the scenarios,** the report asks which is right: they point to different Fields, or a Field is mapped and no scenario
  has the same example value in both.
- **When a question is asked anyway,** it can add what it suggests, and the user still answers.
- **When it isn't there, that means nothing,** since it stops where a value comes back from another context. Record Dispatch's `orderId` comes back from
  Shipping, for example.
- **When no scenario has a history, it suggests nothing.** A Command that starts something new passes all its Fields on to its Event, so any of them
  could be suggested.

**The artifact keeps,** for each stream: an id that a rename doesn't change, its name, and its Commands. It also keeps the name of the Field chosen as its
identity, and the user's own Record, Struct, or Type for its state, when there is one.

Tried on Ordering, with the Order taken out (2026-12-27): 28 scenarios gave one stream, with all six Commands and all seven Events. Only
its identity was the same throughout (`orderNumber` then, and `orderId` since D61). Mapped From alone lost Record Dispatch and Record Back-Order Fill.

The assembler, as built, finds that same one stream from the scenarios. It also keeps two kinds of stream apart, in a small model made for its tests.
⚠️ Two in a real model are still to be tried.

**Its state** is a generated Record, `OrderState`:

- **One Field for each name and type** that its Events have, and the latest Event's value. The same name with two types is for the user to settle.
- **Not what is about the Event itself:** its own `id`, `namespace`, and `occurredOn`.
- **Which Events have happened** is kept too. No Event says that an order is canceled, except by having happened.
- **How an Event is applied is generated, and the user can replace it,** one Event at a time. "The latest" is wrong for a List that adds up.
- **The user's own Record, Struct, or Type** is used instead, when a Domain Model has one.

### Auto-fill

What D60 fills in:

| Target | From |
| --- | --- |
| **A View's Fields** | The Events with an arrow to it, each Field mapped from its Event |
| **An Aggregate's Fields** | Its Events say **which,** since what an Event reports is likelier to be kept than what a Command carries. Its Commands say **what type,** since Events are flat (D35): `Buyer`, and not `buyerId` |
| **An Aggregate's Behaviors** | The Commands that it handles, **shown and not stored,** since a Command is already its behavior (D52) |

- **What is about the Event itself is left out:** its own `id`, `namespace`, and `occurredOn`.
- **It is a first draft, for the user to trim.** Ordering's Events have 12 such Fields, and its Order has six. One of those, `status`, is in no Event,
  so a status is suggested and never added.
- **Streams are still needed** (D58), for a model that has no Aggregate at all.

### Traits and origins

There are nine Traits and seven origins (D63). Ordering showed what that costs: one Command, issued by a Screen and by a Message Listener, had "Derived (Session)" on its `buyer`, though
a listener has no session. Nothing in the editor could have told anyone to set it, and the report said "ready" without it.

**One question, "Where does this come from?", with set answers.** It is asked only of a Field that nothing leads to:

| Answer | Kept as | Offered on |
| --- | --- | --- |
| Another element | Mapped From | Anything but a Screen that shows nothing |
| The person enters it | Nothing: a Screen's Field needs no source | A Screen |
| The signed-in person, or their organization | Session | A Screen |
| The date and time now | Clock | What decides or emits |
| A new identity | Generated | What decides or emits |
| Worked out from other values | Calculated | What decides or emits, and a View |
| Decided by a rule | Decided | What decides or emits, and a View |
| Looked up in what is stored | Loaded, with where | A Command |
| Another service answers it | External, with which | What decides or emits |

**The Traits then follow, and nobody sets them by hand unless they want to:**

- **By rule:** an Event's `id`, `namespace`, and `occurredOn`; ReadOnly on a Command, an Event, and a Value Object (D38); and Derived, from any answer that is an origin.
- **From its source:** Secure, Status, and Tag go wherever the value goes. Optional does too, and a Field is also Optional when one of the elements that lead to it has no value for it.
- **Never copied:** ID, since an Order's identity isn't the identity of the Event that carries it; Derived, which is only for where a value is first known; and Enrichment, which is about one receiver.

### Example data

Ordering's Event Model has 40 scenarios with 412 example values, and only 61 are different for their Field. The other 85% are repeats, and 137 are JSON that someone typed (D64).

**Choosing an element fills in its values,** from the first of these that has one:

1. **The same scenario,** by following Mapped From through whatever is between, such as a Screen and a View. Cancel Order's `orderId` is Order Placed's.
2. **The model's other scenarios,** so that there is one Buyer and one order throughout.
3. **The type and the name,** for the first of its kind.

**It is a domino effect:** changing a value changes each one that comes from it. A value that a person typed is theirs, and stays.

**What is decided, calculated, or answered by another service is not made up.** It can come from another scenario with the same values. Otherwise it is left for the user, and the scenario says so: "Only you know this
one: total." A wrong total would become a generated test that expects the wrong total (D29).

### Writing and reading

The same shape for both settings, with or without an Aggregate (D59):

| | Is given | Returns | The generated code then |
| --- | --- | --- | --- |
| **A Command's handler** | The state, and the Command | The new state and the Events, or ignored, or refused | Saves, and then publishes |
| **A View's projection** | The View as it is, the Event, and the new state | The View as it is now | Saves the View |

- **The reference's handlers already return both:** `accepted(order, new PaymentRecorded(...))`.
- **Stored state:** the new state is saved with its Events in one write.
- **Event sourced:** the Events are appended. The new state is a snapshot, when snapshots are used and it is time for one.
- ⚠️ **When event sourced, the new state and the Events must agree,** or a snapshot would differ from the stream that it stands for. So applying
  Events is a generated function that a handler can use to make its new state, and a generated test checks, for every scenario, that
  applying the Events gives the state that the handler returned.
- **A View is generated from its Mapped Froms.** An Event's Fields come first. A Field mapped from the Aggregate is read from the new state. What no
  Mapped From says is a handler, as `OrderStatusViewStatusHandler` is.
- **Another context's View is made from Events only,** and never from this one's state.
- **`domo-tactical` 0.5.1 has what this needs:** `SourcedEntity` can take and restore a snapshot, and a `Projectable` carries state, Events, or both.

**Open:** when it is time for a snapshot. Off until someone needs it, since a short stream gains nothing.

## Where decisions are kept

**In Domo Modeler, at the Domain and Product levels (D14). The CLI only reads them.** Everyone on the team then
generates from the same decisions, they are covered by the access that already exists, and they can be reviewed before
any code is written.

| Level | Decisions | Why there |
| --- | --- | --- |
| **Domain** | For each Bounded Context: the models that supply its Threads (EventStorming, Event Modeling, or both), its Domain Model, and its Published Language. Where it differs from the Product: deployment, language, and event sourced or stored state | The Context Map belongs to a Domain, and so do its contexts |
| **Product** | Defaults: target language, monolith or services, event sourced or stored state | Choices for the whole system, which span its Domains |

- A context uses the Product's default unless its Domain says otherwise. **One Domain can have both** (Vaughn, 2026-12-27): some contexts
  together in a monolith, and others each a service. Only a service can have its own language; a monolith is one application, in the
  Product's.
- Linked models are suggested, and the user can change the selection. A selected model needs no link to the Context Map:
  elements that share no `logicalId` are matched by type and name, with nothing to confirm (Vaughn, 2026-12-28). Selecting both models for
  one context is what relates them. The user is asked only when that doesn't settle it.
- `codeup.json` records what was used: the decisions, the models, and their hashes. It is a record, not a place to
  decide.
- What concerns one machine or one run, such as the output folder, stays with the CLI.

**Storage (D30):** separate records that belong to a Product or a Domain, in the tenant database. Not columns on
`products` and `domains`, and not a new model type. Published Languages already work this way: a record owned by a
Domain, with its source models in a table of their own.

| Record | Belongs to | Holds |
| --- | --- | --- |
| Product settings | A Product, at most one | The defaults |
| CodeUp! artifact | A Domain, at most one | Its name, the Context Map its contexts come from, and the ADR Logs and Glossary to include |
| Context settings | The artifact, one per Bounded Context, by the context's `logicalId` | Whether to generate it, the Domain Model, the Published Language, and what differs from the defaults |
| Context sources | Context settings, one per model | A model that supplies Threads |

No record means nothing has been decided yet, so existing Products and Domains need no change.

### How the user sets them

In the dashboard, never inside a model (D15). Whoever can edit a Domain can add and change its CodeUp! artifact, and
whoever can edit a Product can change its defaults. Saving writes the records above and nothing in any model.

**The Product's dialog,** from its **⋯** menu, has the three defaults: language, monolith or services, event sourced or stored state.

**The Domain's artifact** is listed in the dashboard with the Domain's models and Published Languages. Opening it shows
every Bounded Context at once:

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
  adds the artifact, checks it, and saves.
- The user changes what is wrong or missing, such as adding an unlinked Event Model.
- A context can also differ here from the Product's deployment, language, and event sourced or stored state.
- The readiness report runs by itself on this page, and shows beside each context to generate: "Ready", or how many things it still
  needs. Clicking that opens the report there. It checks the saved choices, and the dashboard shows no result (Vaughn, 2026-12-27).

**The badge:** each selected model's row in the dashboard has a small CodeUp! badge. Hovering lists the contexts that use
the model, and clicking opens the Domain's artifact. It shows the selection and is not a switch, since one EventStorming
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
| **Banner** | Solid white, with the name | The same, and Event Modeling's Subdomain heading: icon, name, and type |
| **Subdomain boxes inside** | Yes, as today | No. The lane is the Subdomain |
| **Sync with the Context Map** | Only through the boxes in it, as today | Its elements belong to that Subdomain's Bounded Context |
| **To CodeUp!** | Organization only | A Thread |

- In an EventStorming, each lane shows its own Subdomain (Vaughn, 2027-01-01). In a Flow, neighboring lanes in the same Subdomain share one heading.
- The menu sets the starting point. A lane's Subdomain can be added, changed, or removed later. Adding one to a lane that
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
- Position gives the order: left to right in a row, inside one Subdomain box. An arrow is needed only where position can't tell, such as a branch or another row (Vaughn,
  2026-12-31). The lanes get an arrow from each element to the next, since CodeUp! reads a Thread by its arrows.
- One lane for each way through a seed, so a Policy with two outcomes gives two. A seed ends after an Event, and a View starts another. A Rule also has a lane of its
  own. Piece 14 of the brief has the rules, and the 24 lanes for Harborline's 24 Threads. Same-named Subdomains along the timeline are combined.
- An arrow that crossed Subdomains is drawn between the lanes (Vaughn, 2027-01-01). Reference points may replace those later.
- The lanes are in the order of the flow, not grouped by Subdomain, and each shows its own Subdomain. What the big picture lacks is suggested, with `(?)` after its name until
  a person confirms it (Vaughn, 2027-01-01). The second half of piece 14 has the details.
- Running it again adds what is new and never changes or removes a lane someone has worked on.

### Threads

A Subdomain swimlane is a Thread:

- It has a status, scenarios, and the completeness check.
- **Arrows can join one Thread to another, for now,** and mean what they do between an Event Model's Threads (Vaughn, 2027-01-01). An Event that one Thread emits leads to
  what reacts to it or shows it in another. Until then the plan was that no arrow crossed into or out of a Thread.
- Existing models keep their arrows. Giving a swimlane a Subdomain changes none of them.
- The Aggregate element says which Aggregate handles the Command. Where a Thread has only an Entity, that is read as
  the Aggregate and the report says so, unless the Domain Model already settles it.

### Reference points

**Later, if at all** (Vaughn, 2027-01-01): arrows are drawn between Threads for now. Another model's Thread can only be reached this way.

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

The same syntax is the natural home for functions (D40), and for invariants in Phase 5.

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
the CLI's memory (D10). To change it, change a model. `docs/SPECIFICATION-FORMAT.md` describes it, and
`src/specification/ContextSpecification.ts` defines it.

- **Joining is by `logicalId`,** which already travels Event Model → Context Map → Domain Model.
- **Threads of both kinds become the same `ThreadSpec`,** so nothing after the assembler knows which model it came from.
- **A context may use both.** The same Thread modeled in both is reported, and the user picks one.
- **No shared `logicalId`:** joined by type and name (Vaughn, 2026-12-28): with the Domain Model's elements in the Bounded Context that was
  chosen there, and, for an Event, with a contract that isn't another Event's. When two could be it, the report asks which.
- **Conflicts** (the two models disagree on a type or a Field) are reported. The Domain Model wins for structure, the
  model with the Threads for behavior.
- **Layout is left out:** positions, sizes, colors.
- **Deterministic:** the same models give the same bytes, so the hash in `codeup.json` says whether anything changed.

The assembler is a pure module in DomoModeler, beside the readers it uses, behind one endpoint. The CLI never parses raw
model content, so a change to a model's stored shape cannot break an installed CLI.

### 2. The readiness report

What each context's Threads have, and what they still need, before code can be generated. **Useful before any code exists**, so
it is the first thing to ship, and for everyone (D45).

**It is there to help** (D46). Someone who has never bought CodeUp! should finish reading it with a better model and the feeling
that they are close:

- **What is ready comes first:** "4 of 6 Threads are ready", then what the others need, one Thread at a time.
- **Only what matters.** An item is there because the generated code would be missing something or would be wrong. If CodeUp! can do
  without it, it isn't listed. A healthy model has an empty list, and the report says so.
- **One item for each cause,** however many places it shows. One Field on five copies of an element is one item.
- **Each item says what to do,** in a sentence, and what it makes possible. It doesn't grade the model, and has no score and no red.
- **Nothing about plans among the items.** Where generating would start, one quiet line says what it needs.

| Kind | Examples |
| --- | --- |
| **Needed,** before this Thread can be generated | Nothing handles the Command. A Command reaches two Aggregates (D17). A Field has no type |
| **Suggested:** it can be generated, and this would make it better | A Command has no scenario, or none where it is refused. A scenario has no example values. A contract is still a Draft (D49) |

**It fixes what it can.** Each item offers the most that is certain, since CodeUp! never guesses (D29):

| When | The item offers | Examples |
| --- | --- | --- |
| There is one right answer | **Fix,** and **Fix all** for every such item | A type typed by name that matches one element: link it. An Aggregate that the Domain Model has as an Entity: change its type. A Field with one likely source: map it |
| There are a few | **The choices,** each one click | No Field has the ID Trait: which one identifies it? |
| Only a person knows | **Open it,** at the right place, with what can be filled in already there | A Command with no refused scenario: a new one opens with its Given and When, and the reason left empty |

- **A fix shows what it will change first, and can be undone.** Nothing is changed by opening the report.
- **It needs Edit access to that model.** With View access, the item says what to change and who can.
- **A suggestion can be dismissed,** as a completeness warning can.

**The reminder about Drafts** (D49) is one item, however many there are. It says who relies on them, and puts what others are made from
first, since a contract should not be published before what it uses:

> Ordering's code uses 6 contracts that are still Drafts. When your team is happy with them, publish Order Line, then Order Placed,
> Reservation Recorded, Back-Order Fill Recorded, Order Dispatched, and Order Canceled. Billing and Inventory receive some of these,
> and can count on them once they are published.

It opens the Published Language. It has no Fix, since publishing is the team's decision and can't be taken back.

Information completeness is already checked in Event Modeling (`completeness.ts`), with suggestions, Map all, and Undo. The report
includes its results and uses its fixes, rather than repeating either.

### 3. Generate by rule

No AI. The same specification gives the same files.

- Commands, Domain Events, Value Objects, identities, Views
- Aggregates, repositories, Policies, Message Listeners, translation to the Published Language, and wiring, complete except
  for what each handler decides (D39)
- Contract types from the Published Language, at the pinned version
- **One test per scenario:** Given brings the Aggregate to that point (see "Stored state"), When sends the Command, Then compares the events emitted, or
  expects a rejection and no events. A View's scenario projects the Given events and compares the View.

Names follow the domain, with no pattern suffixes (`Account`, not `AccountAggregate`), as DomoBank's `ddd-naming`
skill has it.

#### Stored state

What D16 means for the generated code (`domo-tactical` 0.5.1, read 2026-12-25):

- **Events are still the output.** Accepting a Command changes the state and emits the Events. Both are saved in one write:
  `DocumentStore.write(id, type, state, version, sources)` takes them together and checks the version. Policies,
  Views, and Published Language contracts work the same as when event sourced.
- **Given cannot replay events,** since the Aggregate has nothing that applies them. The test sends the Commands that
  lead to the Given events instead, and an event from another context goes to its Policy. The readiness report blocks a
  scenario whose Given event no Command or Policy in the context produces.
- **A Command's scenario with an empty Then, and not Rejected, means "ignored"** (D21): the test expects no Events, no
  error, and unchanged state. The editor has no words for this yet; the scenario's name says it.
- **`domo-tactical` has no base class for this.** It has `EventSourcedEntity` and `CommandSourcedEntity`; `EntityActor`
  leaves restoring to the class that extends it. The reference includes a small one. Once accepted, it belongs in
  `domo-tactical`, so that generated projects do not each carry a copy.

### 4. Claude writes the behavior

**The skill is written, and not yet tried** (2026-12-27): `src/generator/typescript/skill.md`, which the CLI writes to `.claude/skills/codeup/SKILL.md`. It is
CodeUp!'s, so each run rewrites it, and `verify` checks it.

A short Claude Code skill, written by the CLI, says that this is a CodeUp! codebase, which files are generated, that
`handlers` is the user's, the conventions, and how to run the tests. It holds no model data. It takes one Thread at a time:

1. Read the Thread's generated code and tests, the code already there, the Accepted decisions in `docs/adr/`, and the Glossary.
2. Write the Thread's handlers, and whatever functions they need, in `handlers`.
3. Run the Thread's tests and repeat until they pass.

**Only an Accepted decision is followed.** A Proposed one isn't settled, and a Deprecated or Superseded one is history. When a
decision and a scenario disagree, the scenario is what the tests check, so Claude says so instead of choosing.

**It may not edit a generated test or type to make a test pass.** The CLI checks the hashes of generated files
afterward. A test that seems wrong is reported as a question about the model.

### 5. Files, ownership, and the manifest

**In `handlers`, everything is the user's. Outside it, everything that CodeUp! generated is CodeUp!'s** (D39). There are no
protected regions or markers inside files. A file the user adds elsewhere isn't in the manifest, so CodeUp! leaves it alone.

| | Generated | The user's, in `handlers` |
| --- | --- | --- |
| **What** | Messages, value types, Aggregates, repositories, Policies, listeners, contracts, wiring, scenario tests | What the models can't fully supply: see below |
| **Next run** | Rewritten. If its hash shows that someone edited it, CodeUp! stops and says so | Never touched; created if missing |

| Handler | Beside | Example in the reference |
| --- | --- | --- |
| One for each Command | `model` | `RecordPaymentHandler` |
| One for each Policy or listener that has to decide whether to act | `model`, `application` | None in Ordering: its listeners always act. In Billing, the Reservation Recorded Listener waits while a line is back-ordered (D44) |
| One for each Derived Field of a View | `model` | `OrderStatusViewStatusHandler`: the models don't say which stage each Event sets. `OrderStatusViewFilledLinesHandler`: it adds up over several Events. The rest of the View is generated from its Mapped Froms |
| One for each function on a Value Object, Entity, or Aggregate (D40) | `model` | `MoneyPlusHandler`, called by the generated `Money.plus` |
| Each Domain Service (D54) | `infrastructure` | `OrderPricingHandler` queries the Catalog |
| Making a Command that needs what no screen gives, where a Field is Loaded | `application` | None in Ordering |
| Who may see a View that a screen shows, unless D41 says it (D55) | `application` | None: the Order Status View's check is generated |
| What stands in for a Domain Service in the scenarios' tests | `tests` | `OrderPricingStandIn`: a scenario can't say yet what one answers |

**How a Command is handled:**

- **One handler for each Command,** in its own file: `RecordPaymentHandler.handle(order, command)`. A single class for the
  Aggregate would be off limits once created, so a new Command could not be added to it.
- **It is given the state and the Command,** and also the Aggregate's identity when the Command does not carry it, as with Place
  Order. A Field added to the Command does not change the signature.
- **It returns accepted,** with the next state and the Events; **ignored** (D21); **or refused,** with the reason (D26). It does no I/O.
- **The state is a copy.** The generated method saves before anything counts as changed, so a handler can change what is not
  ReadOnly (D38), and neither a refusal nor a failed save leaves a trace.
- **A new handler throws "not written yet"** and lists its scenarios in a comment. Its scenario tests fail until it is written.
  One that decides who may see something therefore shows nothing until then.

**When the model changes:** a handler whose Command was renamed or removed is reported, never moved or deleted. When a type
changes, the compiler points to the handlers that need attention.

`codeup.json`, committed with the code, maps each `logicalId` to its files, symbols, and content hashes, and records
the hash of the specification it came from. It is what makes a rename a rename: the next run knows `OrderPlaced` became
`OrderAccepted`, updates the generated files, and lists the handlers that still use the old name.

## Microservices or a monolith

**This is a setting in the customer's project, not something modeled.** The same generated context runs either way:

- One module per Bounded Context, and no imports from another context's internals. A generated test enforces it.
- Contexts communicate only through Published Language contracts. **In a process, they do so as Saga Participants on its topic** (D67).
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

**What the live models hold** (dev, all 22 models of the organization read through the API 2026-12-25, some while being
edited; the seeding script is out of date):

| Model | Holds | Missing for CodeUp! |
| --- | --- | --- |
| **EventStorming,** Order Fulfillment Flow EventStorming | The timeline in Subdomain boxes, with an Order Aggregate and almost no arrows | It is big picture: no Threads, Views, or Fields |
| **EventStorming,** Order Fulfillment Flow Lanes | Plain lanes User, Application, and Processing, with two mockups and two Views joined by arrows. One Event has no name | It is an Event Model turned sideways, so its lanes are not Threads |
| **Context Map** | The five contexts, their Subdomains and relationships. Linked to the Domain Model | |
| **Domain Model** | Order containing Order Line, Order Status, and (until D32) Shipping Address; Money; four Events; a Policy; a repository. Every one has a purpose and definition | Fields, the Commands, and the Events of two Threads |
| **Published Language,** Ordering PL (`HarborlineGoods.Orders`) | Thirteen schemas at 1.0.0, Order Placed among them, with Buyer, Order, Order Line, and Money | Order Canceled and Order Dispatched held only an id; each now has a fuller 1.1.0 draft. For D22, drafts of Product 1.0.0, and of Order Line, Order, and Order Placed 2.0.0 |
| **Hexagonal,** Ordering Slice | Orders Resource, Orders, Order, Order Repository, PostgreSQL | The reference follows this one (D16) |
| **ADR Log, Glossary** | Three decisions; every Domain Model term | |
| **Event Model,** Ordering Event Model | Nineteen Threads: Ordering's six Commands, one of them with a second Thread for Order Rejected (D54); View Order Status after each of their Events (D24); and six in Inventory, Billing, and Shipping (D23, D44). With Fields, Mapped From, and 31 scenarios with example values. Made 2026-12-25; approved 2026-12-26 | |
| **Domain Story,** Ordering Domain Story | Ten sentences, from placing an order to following its status. Made 2026-12-25; to be reviewed | |

**The Threads** (D8):

| Thread | Command → Event | Scenarios |
| --- | --- | --- |
| Place Order | Place Order → Order Placed, by the Shopper | Placed. Rejected: no lines; a quantity below one; a product that the Catalog doesn't have |
| Record Reservation | Record Reservation → Reservation Recorded, from Inventory's Stock Reserved | Reserved. Reserved with some lines back-ordered. Rejected: a back-ordered line that isn't in the Order; already canceled. Ignored: already reserved, even once canceled |
| Record Back-Order Fill | Record Back-Order Fill → Back-Order Fill Recorded, from Inventory's Back-Order Filled (D43) | The last line filled. One of two filled. Rejected: a line that isn't in the Order; not yet reserved; already canceled. Ignored: already recorded |
| Record Payment | Record Payment → Payment Recorded, from Billing's Payment Captured | Captured. Rejected: not yet reserved; a line back-ordered; already canceled. Ignored: already captured |
| Record Dispatch | Record Dispatch → Order Dispatched, from Shipping's Shipment Dispatched | Dispatched. Rejected: payment not yet captured. Ignored: already dispatched |
| Cancel Order by Shopper | Cancel Order → Order Canceled, by the Shopper | Canceled. Rejected: someone else's order; already dispatched; the order was rejected. Ignored: already canceled |
| Cancel Order for Payment Declined | Cancel Order → Order Canceled, from Billing's Payment Declined, with no buyer (split from the one above, 2026-12-29) | Canceled |
| View Order Status: Placed, Reserved, Back-Order Filled, Captured, Dispatched, Canceled | The one View, after each of the six Events (D24) | One in each Thread, for its stage. Back-Order Filled has a second, for back-orders filled in turn |

- **Another context's Event arrives through a Message Listener,** until Sagas are built (D67). It translates it into Ordering's Command. It was a
  Policy here before; Event Modeling expects a Command to come from a screen or an Automation. The Event is in its own
  context's Thread (D23): Reserve Stock (Inventory), Capture Payment and Decline Payment (Billing), and Dispatch Shipment
  (Shipping). CodeUp! generates nothing for those when it generates Ordering, except what Ordering needs to receive them.
- **Until Sagas are built, Inventory and Billing act on Ordering's Events** (D44), in the order ADR-0001 gives: Inventory reserves on Order Placed, and
  Billing captures once every line is held. The Policies that say so are in the EventStorming, and each listener names its own.
- **Names confirmed** (Vaughn, 2026-12-25): Reservation Recorded and Payment Recorded. They say what Ordering knows; Stock
  Reserved and Payment Captured stay the facts of Inventory and Billing. Each sets the stage in D18.
- **Back-ordered lines** are marked on the Order Line and do not change the stage, as the Domain Model says. Splitting
  the shipment is left out: ADR-0003 is only proposed.
- **Left out:** the 15 minutes after which a reservation expires, and keeping it while a line is back-ordered, which belong to Inventory; and releasing stock or
  refunding after a cancelation, which Inventory and Billing do on Order Canceled.

That is one Aggregate, rejections, a View, listeners in both directions, and Events published to other contexts.
Inventory is Phase 4's second context: it receives Order Placed and answers with Stock Reserved.

**Models to add:** design-level EventStorming with the same Threads once Phase 1b allows it. The big-picture
EventStorming stays big picture: it shows where a team starts.

### An Orders Interchange Context

**Now a later setting** (D67): a Saga runs in the context that it names, or in an Interchange Context. Moving it there changes no participant.

- **For it:** the process isn't inside any one context that takes part. Partial shipments (D47) would make that worth more.
- **Against it:** one more context, and one more thing that every step depends on. It needs no state of its own while an Aggregate has the process's progress (D68).
- **Pricing could have been its first use** (Vaughn, 2026-12-27): on Order Placed, the Saga sends Check Pricing to the Catalog, takes
  the answer to Ordering as Confirm Pricing, and Order Confirmed starts the rest, all within a second or two. A Command, unlike a query,
  also lets the Catalog record something, such as for analytics. The first implementation queries instead (D54).
- **To keep straight:** only Ordering writes order state (ADR-0002). The Saga reads how far the process got from there, and keeps no copy.

### Partial shipments

**A draft of the model changes** is in `docs/working/PARTIAL-SHIPMENTS-DRAFT.md`, for Vaughn to review later, perhaps for a video.

For later (D47). The shopper chooses, when placing the order, whether it ships together or as its lines become available. What that
changes, and so what the test covers:

- **Each shipment has its own stage,** so an Order can be partly dispatched.
- **Payment is captured for each shipment,** so Capture Payment needs an amount.
- **A repeat is recognized by its payment or shipment id.** Order Status can't do it, since a second payment is no longer a repeat.
- **Cancel Order applies only to what has not shipped.**
- **The payment and dispatch Events name the lines they cover,** so the published Order Dispatched changes too, in a new version.

To settle first: whether Billing's payment provider allows several captures against one authorization, and for how long; and
ADR-0003, which is still proposed, says there is no second delivery charge, and doesn't mention the shopper's choice.

### Changes to the live models

**Made on dev 2026-12-25,** and read back: the Domain Model (with a second Policy, Capture On Reservation), both
EventStormings, the Glossary's introduction, and the Overview Flow and Cloud, Ordering Service Architecture, and the Ordering PL. In the Cloud, the existing line between the
Ordering Service and Harborline Events now has an arrow at both ends.

The Glossary is refreshed from the Domain Model. Ordering has its own copy of the Overview Cloud, *Ordering Cloud
Architecture*, because an Architecture document draws only on models in its own Domain. The two are the same today and
have to be kept in step by hand.

**Still to do:** publish four draft contracts in the Ordering PL, Order Line first, then the three Events, all
2.0.0 (not the older drafts: Buyer 0.1.0, Order 2.0.0, and Order Canceled and Order Dispatched 1.1.0); refresh the Architecture document once the image
capture fix is deployed. The Event Model is approved, and its five Commands are in the Domain Model (2026-12-26).

**Changed for D21 and D22:** Order Line has a Product in place of its own description and price; Order Status has the
stages reached. The Published Language follows in drafts: a Product contract, Order Line holding it, and Order without
`reference` and `description`. Order Placed 2.0.0 names Order Line 2.0.0, so that a consumer cannot be given the new shape
under an old version.

**Changed for D31 to D33** (2026-12-26): Buyer and Order Number are Value Objects in the Domain Model, and Shipping Address is
gone from both models. The Order Placed 2.0.0 draft has the order number, buyer, order lines, and total. **For D35 and
D36:** the Domain Model's Events are flat, with a Record, Ordered Line, for their lines. Order Line and the three Events have
flat 2.0.0 drafts. The Product draft is deleted. Buyer, Money, Order, Order Number, Order Status, and Shipping Address 1.0.0
are Deprecated, since a published release holds them and they cannot be deleted. Id stays Published while Payment Captured and
Payment Confirmed use it. **To refresh:** the Glossary (done 2026-12-26), then the
Architecture document.

**Changed for D37:** Place Order holds Ordered Lines in the Domain Model and in the reference. The Event
Model follows, and maps the lines from Place Order to Order to Order Placed. Its five Events are flat,
and the View builds its Value Objects from their Fields.

| Model | Change | Why |
| --- | --- | --- |
| **Domain Model,** Order Dispatched | Move it into the Ordering Context. "Emitted by Ordering when Shipping reports that the shipment has left" in place of "Emitted by Shipping" | D19 |
| **Domain Model** | Add Shipment Dispatched, Stock Reserved, and Payment Declined outside the context, beside Payment Captured. Add Reservation Recorded and Payment Recorded inside it | D8 |
| **Domain Model** | Add Fields to Order, Order Line, the values, and the Events | A Field with no type blocks a Thread |
| **Domain Model,** Order Canceled | None to the definition: it already says that others react to it | |
| **Glossary** | Regenerate it from the Domain Model, then correct the introduction: "`Order Dispatched` event is owned by **Shipping**" | D19 |
| **Architecture document** | Regenerate its glossary section, which copies the same text | D19 |
| **EventStorming,** both | Order Shipped becomes Shipment Dispatched, in Shipping | D19 |
| **Ordering PL** | Order Canceled and Order Dispatched have a 1.1.0 draft with the Domain Model's Fields: namespace, occurred on, order number, and the reason or the shipment id. The Domain Model gained `namespace` on both, to match Order Placed. Payment Captured and Payment Confirmed are there to show that Ordering depends on them. **Open:** how to show that; see "Open questions" | Contracts belong to the context that emits them |
| **Ordering Service Architecture** | PostgreSQL in place of KurrentDB, which is for event sourcing. Events reach Ordering through the `harborline` topic and an events subscriber, in place of a KurrentDB stream. Order Filled becomes Order Dispatched | D16, D19 |
| **Architecture Overview,** Flow | Reserve stock before capturing payment. Rename Order Shipped to Shipment Dispatched. Add Stock Reserved, Payment Captured, and Shipment Dispatched returning to Ordering | ADR-0001, D8, D19 |
| **Architecture Overview,** Cloud | Add a line from Harborline Events to the Ordering Service | Ordering has to hear from the others |

- **The Flow's script is corrected too,** `scripts/seed-harborline-tidy-models.mjs`, which replaces the model each time it
  runs. Its Cloud still has the arrow at one end only.
- **The database is PostgreSQL** (Vaughn, 2026-12-25), in Ordering Slice and Ordering Service Architecture; the Cloud's
  relational Orders DB agrees. The C4 model, Orders Processor Flow, and the architecture document now say PostgreSQL too.
  All fit stored state, and the domain code is the same for each. The reference tests use the in-memory store.

⚠️ The documentation's screenshots come from this organization. New models are added beside the existing ones, and
existing ones are changed by hand or with the seeder's `--only`, since a normal seeder run overwrites every model.

## Phases

Each is useful alone. The order puts the least certain part first.

### Phase 0: the reference, by hand

Complete the models of Ordering described in "The reference", then **write by hand the code CodeUp! should produce,** in
this repository.

**Complete 2026-12-26,** in `reference/`; its README says what is where. Vaughn reviewed it the same day, before functions (D40),
back-orders (D43), and the generated View (D42) were added, and again after. Then D44 took Ordering's Policies out.
Pieces 4, 9, and 10 of the brief were built for it.

**Done when** its tests pass and Vaughn would accept the code in review. Everything later is measured against it.

### Phase 1: assemble and report

**Started 2026-12-26. Every required part is built (2026-12-31); the "Done when" list, below, is still to be run as a whole.** The pieces are those of `DOMO-MODELER-BRIEF.md`.

| Part | Piece | State |
| --- | --- | --- |
| The specification format, its checks, and the Ordering samples | here | **Done 2026-12-26** |
| Enum, List, and Set | 1 | **Built 2026-12-26** |
| The CodeUp! artifact, the Product's defaults, each context's own settings, and the badge | 2 | **Built 2026-12-27** |
| Functions on a Domain Service | 18 | **Built 2026-12-27** |
| Behaviors in EventStorming and Event Modeling | 20 | **Built 2026-12-27** |
| Auto-fill | 21 | **Built 2026-12-29** |
| The assembler | 12 | **Built 2026-12-27.** It needs migration 0020, for the names of streams |
| The readiness report and its endpoint | 13 | **Built 2026-12-28** |
| The CLI's endpoint and its keys | 19 | **Built 2026-12-28** |
| An Event with no contract, in the report; its Fixes for scenarios and for models that disagree; and its agreement with the generator | 24, 25, 28 | **Built 2026-12-29 to 2026-12-31** |
| Where a Field comes from, example data that fills itself in, and Mapped From as a shortcut | 26, 27, 29 | **Built 2026-12-30 and 2026-12-31** |
| A Policy's kind and its functions | 11 | Built 2026-12-31, and being deployed and tested |
| Published Language sync reads the Fields table | 15 | **Built 2026-12-29** |
| *Beside it, 1a:* Fields as text | 16 | Not started. Independent |
| *Beside it, 1b:* the two kinds of swimlane | | **Built 2026-12-25** |
| *Beside it, 1b:* generating Subdomain swimlanes from the big picture | 14 | Not started. Independent |
| *Beside it, 1b:* scenarios and the check in EventStorming | 17 | Not started |
| *Beside it, 1b:* reference points, within a model and then to others | | Not started. No piece yet |

The format is written and checked: a trial assembled Ordering from its live models, with its 6 Commands, 6
Events, and 31 scenarios (34 since D54, 36 since 2026-12-28, and 39 since 2026-12-29), all as the reference has them. The trial found these, for the assembler and the report:

- **A context has different elements in each model.** The Context Map's Ordering and the Domain Model's Ordering Context share no
  `logicalId`, and an Event Model has only a Subdomain. So the artifact records which box in the Domain Model is which context.
- **Order Placed's contract isn't linked to its Event,** though the names match. It is matched by type and name, with
  nothing to confirm (Vaughn, 2026-12-28).
- **The models agree** on every type they share. They differ only in Traits, so both models' Traits count.

The CodeUp! artifact, the Product's defaults, their records, and the badge ("Where decisions are kept"), then the assembler, the endpoint, and the
readiness report, all in Domo Modeler. These come first, because the assembler reads what they save. They and the
Enum, List, and Set (D27, D28) are described for the Domo Modeler session in `DOMO-MODELER-BRIEF.md`. No CLI and no
code generation.

Includes one fix that stands alone, built as piece 15: **Published Language sync reads the Fields table.** Before it, sync read only
declarations written in the Specification Markdown.

Two pieces of modeling work run beside Phases 0 to 3 and do not block them. Each is useful to people who never
generate code:

- **Phase 1a: Fields as text.** Best first, since writing the reference's Fields will show how well it works. **Done
  when** any set of fields survives table → text → table unchanged, ids and mappings included.
- **Phase 1b: Threads in EventStorming,** in five steps: the two kinds of swimlane, with banners and sync; generating
  Subdomain swimlanes from the big picture; scenarios and the check; reference points within a model; reference points
  to other models. Event Modeling's scenario and completeness code is generalized, not copied.
  **Done when** the reference, modeled again in EventStorming, assembles to the same Threads.

**Done when** the reference assembles with nothing needed, removing any one scenario, Field, or link is reported, and each of those that
has one right answer is put back by its Fix.

### Phase 2: the CLI and rule-based generation

**Started 2026-12-26, and not complete:** the table has what is left. The generator is built, and measured against `reference/`:

| Part | State |
| --- | --- |
| Generating one context in TypeScript, stored state (`src/generator/`) | Built. Its output is the reference's, byte for byte, outside `handlers` |
| Writing into a project, `codeup.json`, and `verify` (`src/project/`, `src/cli/`) | Built |
| `check` and `generate` from the command line, with a `dcu_` key | Built 2026-12-29, on Domo Modeler's endpoint (piece 19). Tested against stand-ins, and against dev with a key that it refuses. Not yet run with a real one |
| Domain Services, and Place Order's prices from the Catalog (D22, D54) | Built, from the live models |
| An Aggregate without a Domain Model (D57) | To check, now that the assembler can give one. The generator already reads only the specification |
| `dcu_` keys, and the entitlement check | Built in Domo Modeler (piece 19) |
| Packaging and release | Not started |

**It stops, and says why,** instead of guessing (D29), for: Java and C#, event sourcing, a Command with no Aggregate (Phase 3a), Timers (Phase 3b), Processors, Process Managers, and Sagas (D67, until they are built), a
scenario that starts from another Aggregate's Event, and a name that generated code already uses, such as `Promise`.

**When it stops, the readiness report was wrong,** since only what the report calls ready is generated (Vaughn, 2026-12-29). So `check` tries to generate too, and both commands say plainly that the report and the
generator disagree, what was found, and that it is a gap in CodeUp!, not something that the person missed. `check` then exits with 1. For contracts, `samples/contract-cases.json` holds the two to the same rules: this repository's
tests and Domo Modeler's (piece 28) both run it. A new rule starts there.

**Settled while building it, for Vaughn to confirm:**

- **`--domain` takes the address of the Domain's CodeUp! page,** or its id, and is needed only the first time. `codeup.json` keeps the Domain's id and name.
- **A project is one Domain's, for now.** Another Domain is refused, since its documents would replace the first one's.
- **The key is asked for, or is in `DOMOMODELER_TOKEN`.** There is no flag for it, as CodeDig! has, because that would show in the shell's history and the process list.
- **`check` and `generate` exit with 1 when something is needed or couldn't be read,** so that a build can tell. A suggestion alone is 0.
- **Only a Purpose's first paragraph becomes a comment.** A Definition goes to the handler that carries it out, and a `domo` block in a
  Specification is left out, since it repeats the Fields.
- **`package.json`, `tsconfig.json`, `vitest.config.ts`, and `.gitignore` are the user's:** created when missing. If `package.json` lacks
  what the generated code needs, the run says what to install. **`package-lock.json` is too,** and only comes with a new `package.json`, since it fits no other (2026-12-28).

`domo-codeup`, in this repository: `check` (the readiness report), `generate`, and `verify`. Offer `dcu_` keys in
Account › Tools and accept them on the server, with the same live membership and entitlement checks CodeDig! gets, plus View access to every model read.

⚠️ **The entitlement check must look at the purchase** (D45). `can(env, orgId, "codeup")` in Domo Modeler reads `plan_features` only, so
it is true for every Pro organization, whether or not it bought the add-on. What was bought is in the subscription's `addons`.
Nobody can buy it yet: it is "coming soon" in `addon-availability.ts` and `COMING_SOON_ADDONS`, which are emptied when CodeUp! ships.

**`generate` ends with a line about any Drafts** (D49), after what it wrote: "Ordering uses 6 Draft contracts. Publish them when your team is
ready." It exits normally. `codeup.json` records each contract's version and status, so a Draft that changed or was published since
the last run is mentioned too.

**User acceptance testing starts when this phase is complete.** What it can cover, phase by phase:

| After | A user can try |
| --- | --- |
| Phase 1 | The artifact and the readiness report, in the dashboard. No CLI |
| **Phase 2** | **The CLI, against their own models:** `check`, `generate`, regenerate after a change, and `verify`. One context at a time, in TypeScript, with stored state. They write the handlers |
| Phase 3 | The same, with Claude Code writing the handlers from the skill. The first complete experience |
| Phase 3a | Event sourcing, and models with no Aggregate |
| Phase 3b | Background processes that time starts |
| Phase 4 | Several contexts: a monolith, services, or both together |

**Done when** the generated files match the reference's, a second run changes nothing, handlers survive a regeneration, and a
deleted one is created again.

### Phase 3: Claude writes the behavior

The skill, the conventions, and the check that generated files were not altered.

**Done when** the reference's tests pass from newly created handlers, on several runs in a row, with no person
editing code. Record how often it succeeds and what it costs; that decides whether Phase 4 starts.

**Runs so far.** The results are in `docs/marketing/CODEUP-LOW-COST-SOLUTION-PROVIDER.md`, for use outside too.

| Run | Generated tests | The reference's `ordering.test.ts` | Time | Cost |
| --- | --- | --- | --- | --- |
| 1: 2026-12-28, Claude Opus 5.6 at high effort, `/codeup` with no Thread named | 36 of 36 | 24 of 25 | 2 min 23 s | $1.15 |
| 2: the same, from 36 scenarios | 38 of 38 | 24 of 25 | 2 min 20 s | $1.24 |
| 3: as run 2 | 38 of 38 | 25 of 25 | 2 min 1 s | $1.05 |
| 4: as run 2 | 38 of 38 | 25 of 25 | 2 min 0 s | $1.10 |

What run 1 found:

- **A product that the Catalog doesn't have** had no scenario, which is the one test that failed. Place Order is refused (Vaughn, 2026-12-28), in scenario 35.
- **A payment could be recorded while a line was back-ordered,** against D25, in the reference too. Record Payment is refused (Vaughn, 2026-12-28), in scenario 36.
- **`npm install` fails in a new project** with npm 10.9 (tried 10.9.0 and 10.9.11), because of how it resolves vitest 4.1. It works with npm 11, or with a lock file.
  So a new project gets a `package-lock.json` (Vaughn, 2026-12-28).
- **The View's `filledLines` showed only the latest fill.** Runs 2 to 4 asked about it too. It shows every fill (Vaughn, 2026-12-29), in scenario 38. The Field is
  Derived now, since no one Event carries it, so it has a handler: a Mapped From always replaces. Back-Order Fill Recorded's `filledLines` has the Enrichment Trait (D62), since nothing maps from it any longer.

What runs 2 to 4 found:

- **Run 2 asks the Catalog once for each product,** where the reference asks once for all, which is the one test that failed. Order Pricing's Definition
  now says once for all (Vaughn, 2026-12-29).
- **A back-ordered line that isn't in the Order** is dropped without a word, so payment could go through. Runs 2 and 4 asked what should happen. Record Reservation
  is refused (Vaughn, 2026-12-29), in scenario 37. So is a fill that names one, even beside a line that it does fill, in scenario 39.

These last three were made in the Domo models, and regenerating did as it should: one new handler, named as unwritten, and no existing one touched.

**Then change the business:** add partial shipments to Ordering's models (D47), and regenerate. **Done when** the generated files follow, no
handler is lost or overwritten, and the ones that need attention are named.

### Sagas, before the contracts between contexts

The design is `SAGA-DESIGN.md`, accepted by Vaughn on 2027-01-01 (D67 to D71). Piece 14 is built, so the first step can start. It comes before the contracts between contexts, and needs part of them: a contract for each of the
eight Commands that `OrderSaga` issues. Until a context publishes its own, types made from Ordering's models stand in, marked PROVISIONAL.

| Step | What it is | Where | State |
| --- | --- | --- | --- |
| **1. By hand** | `OrderSaga` with no state, the channel in one process, the signal, and `OrderingParticipant`, with small stand-ins for Inventory, Billing, and Shipping. It settles the specification format | `reference/` | Not started |
| **2. Storage** | The reader for `document_sources`, and finding what hasn't changed | `domo-tactical-storage` | Not started |
| **3. The models** | Saga / Process, with what it runs in and its controlling Aggregate | Piece 33, its first half | Not started |
| **4. The specification** | The format, the assembler, and the readiness report | Piece 33, its second half, after step 1 | Not started |
| **5. Generate** | The generator writes what was written by hand. The nine listeners' generated code is replaced | Here | Not started |
| **6. Harborline** | The nine listeners become `OrderSaga` in the live models | The live models | Not started |
| **7. Later** | The Kafka protocol and the Interchange Context setting, with Phase 4. A message-sourced Saga, and the journal reader that it needs, when a model first has one | Here, and `domo-tactical-storage` | Not started |

**Ordering's listeners keep working until step 6.** No step before it changes what an unchanged model generates.

**Done when** the design's "Done when" list passes.

### Contracts between contexts, before Phase 4

How one context uses another's Events, Commands, and Queries, with contracts on both sides. **It is at least 80% of the reason to have a schema registry** (Vaughn, 2026-12-29), and Phase 4
can't be finished without it. The design is a draft, in `PUBLISHER-CONSUMER-CONTRACTS.md`. Nothing in it is decided or built, and its "Prefer Events" has to change: within a process, a Saga sends Commands (D67). **On hold until Vaughn takes it up** (Vaughn, 2026-12-29).

| Step | What it is | State |
| --- | --- | --- |
| **1. Decide** | Vaughn answers the design's 14 decisions. Each has a suggestion. The answers become decisions here, with the next free numbers, and open question 6 is closed | Waiting |
| **2. Find out** | What is under "Not checked" in the design: which contexts have a Published Language, whether one can be read from another Domain, how one that serves several contexts says which publishes what, which plan has it, and whether Payment Confirmed is Payment Captured | Not started |
| **3. By hand** | Ordering and Inventory in `reference/`, connected in one process, as in Phase 0. It settles the specification format | Not started |
| **4. Build** | The rest of the design's section 12: pieces for the DMT brief, the generator, delivery, Queries, and Commands | Not started |
| **5. Finish** | The design's "Done when" list passes, and the user docs cover it | Not started |

**When it comes** is decision 14: the suggestion is before Phase 3a. Either way, it comes before Phase 4, which uses it.

**Done when** all five steps are, and no question in the design is still open: each is answered, or moved to "Open questions" here with a reason.

### Phase 3a: event sourcing, and Commands with no Aggregate

Both settings, with and without an Aggregate (D58, D59). The specification format has streams already. First a reference by hand, as in Phase 0:
Ordering with its Order event sourced, and Ordering with no Order at all.

**Done when** Ordering's scenarios pass in all four arrangements, the handlers are the same in both settings, and two kinds of stream in
one context are told apart.

### Phase 3b: Timers

Time starts a Thread (D66). It needs piece 30, for a Timer in the models, and it comes after Phase 3a, since a Timer's Event isn't caused by a Command and may belong to no Aggregate.

| Step | What it is |
| --- | --- |
| **1. By hand** | A repeating Timer in `reference/`, as in Phase 0. It settles what the specification format says of a Timer |
| **2. Repeating** | The generated Timer emits its Event, with its Clock Fields, and what follows the Event is as for any other. `domo-actors` has a scheduler for it |
| **3. Deadlines** | "24 hours after Order Placed". What is due is stored when the Event that starts it is, so that a restart loses none |

**To settle first:**

- **How "when" becomes a schedule.** The model has it in words, and CodeUp! doesn't guess (D29). The suggestion is a setting in the user's code, with the model's words beside it as a comment, and a clear failure at the start when it isn't set.
- **Several copies of one service.** Each has its own scheduler, so one of them has to be the one that emits.
- **What was missed while the service was down:** whether a repeating Timer catches up or waits for the next time. A deadline that has passed is always acted on.
- **What a Timer's Event belongs to,** when it is about no Aggregate (D58).
- **How a test makes time pass,** so that none waits for a real clock.

**Done when** a Thread that a Timer starts is generated, and its test passes without waiting; a deadline that came due while the service was stopped is acted on once, after it starts again; and `check` no longer says that a Timer can't be generated.

### Phase 4: a second context

Integration, the in-process bus, one broker adapter, and the import rule. It needs "Contracts between contexts", above, which builds most of the first three.

**Done when** both contexts pass the same tests as a monolith and as two services, and a third arrangement works: two contexts in a
monolith, and one as a service.

### Phase 5: invariants and constraints

What is still missing of `.ddml`, as properties in the Domain Model: an Aggregate's invariants, and constraints on a Field
(range, pattern, length). Its functions moved earlier (D40). A generated method can then check the invariants before and
after it calls the handler. Phases 0 to 4 will show which of these scenarios cannot express, so design it then.

### Phase 6: release

User documentation (`22-code-up.md`), the download in Account › Tools, and removing "Coming soon" from the four places
that hold it: two sets in `addon-availability.ts`, `COMING_SOON_ADDONS` in `billing.ts`, and the docs. Not advertised
before it ships (`PLAN-POLICIES.md` §9.2).

### Phase 7: afterward, in no set order

- **Java and C#.** A target is a set of templates, conventions, and one reference context.
- **Drift.** Compare the manifest with the code. CodeDig! can supply the code side for Java and C#; it mints ids from
  source identity, so the manifest is what connects them to a model's `logicalId`.
- **Architecture links,** so Hexagonal and C4 models join by identity instead of by choice.
- **MCP server,** for reading live models and proposing model changes. Its security requirements are already written.

## Security

- The endpoint authenticates every request and checks access to **each** model it assembles. A model the user cannot
  view is named as missing, and its content is not included.
- Model text is untrusted input to Claude. It reaches Claude as names, tests, and comments in the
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
| Ownership | Regenerate over an edited generated file, which stops; over edited handlers, which are untouched; after deleting a handler; rename an element; delete one |
| Claude step | Repeated runs on the reference, scored by its tests. Not part of the deploy gate: it costs money and varies |

## Not in this plan

- Two-way synchronization of code and model. Differences are reported and a person decides.
- User interface code from Screens and Mockups.
- Infrastructure as code from Cloud diagrams.
- Suggesting Subdomains from a Code Dig, which is separate work recorded in `DomoCodeUp.md`.

## Open questions

1. **Event sourced, or stored state?** Settled by D16: stored state.
2. **Where is that choice recorded?** Settled by D14: a default at the Product level, which a Domain can change for
   one of its contexts. See "Where decisions are kept".
3. **Does the readiness report need the CodeUp! add-on?** Settled by D45: no.
4. **May one Command change two Aggregates?** Settled by D17: no, it blocks the Thread.
5. **Can an Event Model and an EventStorming feed one Context Map?** Settled by D14: not through links, which are one to
   one, but both can be selected as sources of Threads. Ordering's Event Model is selected, and stays unlinked.
6. **How does a context show the Events it depends on from another context?** Open (Vaughn, 2026-12-25). `PUBLISHER-CONSUMER-CONTRACTS.md` suggests an answer to each, and
   "Contracts between contexts" in Phases says when they are settled. Payment Captured
   and Payment Confirmed are in Ordering's Published Language to show that Ordering depends on them, but Billing emits
   them. To settle:
   - whether a Published Language can hold another context's contracts, marked as consumed, or refers to them where
     they are published;
   - where the version a consumer uses is pinned, and what tells it that a newer one exists;
   - what CodeUp! generates on the consumer's side: the contract type, a translator into Ordering's own terms, and the
     subscriber;
   - how this agrees with the Context Map's relationships, such as Conformist and Anticorruption Layer;
   - whether Billing has both Events, or Payment Confirmed is another name for Payment Captured.
7. **How do the published Order and Order Line follow D22?** Replaced by D35. Settled first on 2026-12-25: Product 1.0.0, and Order Line, Order, and
   Order Placed 2.0.0, in draft.
8. **How does Shipping learn the shipping address?** Settled 2026-12-26 by D32: it asks the user identity service, by the
   buyer's id, which Order Placed publishes. That service is only pretended for now: a stand-in that answers with one of 5
   to 10 fake addresses, chosen at random. It is built with Shipping, which is what calls it (Phase 4).
9. **What happens when a back-ordered line becomes ready to ship?** Settled by D43. Whether the lines in stock ship first is ADR-0003.
10. **What the reference code found missing in the models.** Open:
    - Settled 2026-12-26: scenarios now say that a quantity is at least one, and that a dispatch reported for a canceled
      order is refused.
    - A scenario compares Events only, so it cannot see a change that no Event shows.
    - Settled by D44, and then by D67: `OrderSaga` asks Inventory, Billing, and Shipping, and Ordering's domain model knows nothing of them.
    - Settled 2026-12-27 by D22 and D54: what Ordering asks of the Catalog is the Domain Service Order Pricing. **Order Rejected has its
      own Thread,** "Place Order: Rejected", since a cell holds one element. Its three warnings, that nothing maps from its Fields yet, are
      true: no View shows a rejected Order, and the shopper is told in the answer to Place Order.
    - A scenario can't say what a Domain Service answers, so the user writes a stand-in for the tests.
    - The rest is in `reference/README.md`, under "What the models do not say yet".
11. **What `domo-tactical` and `domo-actors` need.** Open:
    - `StoredStateEntity`, now in `reference/`;
    - a reader for the Events that the document store saves with the state (`document_sources`), so that none is lost
      between saving and delivery. **Every Saga needs it** (D67), so it goes in `domo-tactical-storage`;
    - a way to find documents that haven't changed for a while, by `updated_at`, for what is stuck (D69);
    - a journal reader that saves its position only after sending, and doesn't pass a transaction still open, for message-sourced Sagas (D68);
    - `domo-actors`: after `stage().close()`, the root supervisor is not created again, so an actor that faults later
      stays suspended.
12. **What identifies a product, and what is `pimId`?** Settled 2026-12-26 by D36: `sku`, and `pimId` is gone.
