# Brief for the Domo Modeler session

Thirty-two pieces of work for CodeUp! in `Domo Modeler`. The decisions are in `CODEUP-PLAN.md`, beside this file; its
numbers are given here. **Pieces 1, 2, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 24, 25, 26, 27, 28, and 29 are built.** Phase 1 has started
(Vaughn, 2026-12-26). Piece 15 was finished on 2026-12-29, at 15:31, and checked against its "Done when" list. Piece 24 was checked the same way; what it left was piece 28, finished on 2026-12-30. **The CLI can now be tried with a `dcu_` key** (piece 19).
**The order of what is left is 5, 23, 16, and 30** (Vaughn, 2026-12-31). 32 and 33 have no place in it yet. Suggested: 33's first half next, now that 17 is built; its second half waits for `DomoCodeUp`.
Follow that repository's own `CLAUDE.md` and conventions.

Generating code is not part of this.

## Where CodeUp! is: pieces and phases

**Update this section whenever a piece is completed,** along with the list of built pieces above. As of 2027-01-01.

A **piece** is work in Domo Modeler, described below. A **phase** is a stage of CodeUp! as a whole, described under "Phases" in `CODEUP-PLAN.md`. Most pieces belong to Phase 1. **Phase 2 is being finished, and Phase 3 is well along.**

| Phase | Where it stands | Pieces left |
| --- | --- | --- |
| **0. The reference, by hand** | Complete | None |
| **1. Assemble and report** | Every piece that it requires is built. Its whole "Done when" list hasn't been run yet, to close it | None required. 16 runs beside it, and blocks nothing. 32 corrects the report |
| **2. The CLI and generation** | Built. Left: a run with a real `dcu_` key, a check of a context with no Domain Model, and packaging | None |
| **3. Claude writes the behavior** | The skill works: four trial runs, and the last two passed every test. Left: the partial shipments change, whose draft waits for Vaughn's review | None. 23 puts the trial results in the user docs |
| **Sagas** | Decided 2027-01-01 (D67 to D71), and not started. They come before the contracts between contexts | 33 |
| **Contracts between contexts** | On hold, waiting for Vaughn's 14 decisions | Not written yet. 5, the docs on flat and rich contracts, is independent |
| **3a. Event sourcing, and no Aggregate** | Not started | None yet |
| **3b. Timers** | Not started. It comes after Phase 3a | 30 |
| **4. A second context** | Not started. It needs the contracts work | None yet |
| **5 to 7. Invariants, release, and what comes after** | Not started | None yet |

Piece 7, Change Type in the other editors, belongs to no phase. It helps everyone who models.

## 1. Enum, List, and Set (D27, D28): built 2026-12-26, 09:32

**Enum,** a new Domain Model element.

- It has a name, the usual purpose and definition, and an ordered list of values. A value has a name and an optional
  description. Names are unique within it.
- Its box shows its icon, its name, and its values, with no «enum» (Vaughn, 2026-12-26).
- A Field picks it as its type like any element, through `elementLogicalId`, so a rename follows
  (`components/shared/model/field-element-options.ts`, `DM_TYPE_KINDS`).
- **Decided:** EventStorming and Event Modeling don't pick an Enum from the Domain Model; it is too fine-grained for them
  (Vaughn, 2026-12-26). So the Order Status View names its stage's type as text.
- **Decided:** it isn't sent to the Context Map, and it can be placed inside an Aggregate.

**One, List, or Set,** in place of Array on a Field.

- Stored on the Field's type (`components/shared/model/element-fields.ts`, `FieldType.isArray`). A stored `isArray: true`
  must still read as List, with no migration of model content.
- `canonical` in that file decides whether a Field changed, so it has to see the difference between List and Set.
- Everything that compares types must too, such as `sameType` in Event Modeling's `completeness.ts`.
- It shows as `Stage`, `List<Stage>`, or `Set<Stage>`. It is never an element or a box, and never nested.
- The Published Language's grammar does not change. An Enum goes there as `string`, and a List or Set as an array.

**Done when** Order Status can be modeled as `code: Stage` and `stagesReached: Set<Stage>`, saved, copied, exported, and
read back unchanged, and every existing Field with Array reads as List.

## 2. The CodeUp! artifact (D14, D15, D30): built 2026-12-27, 14:41, and its additions, 15:20

Read "Where decisions are kept" in the plan: it has the levels, the records, the layout, and the badge.

- **One artifact per Domain,** in the dashboard, with its own record. It is not a model.
- **Nearest example:** `published_languages` and `published_language_sources`, a record owned by a Domain and a table of
  the models it draws from. For something that belongs to a Product or a Domain, see `external_tools`.
- **Product defaults:** target language, monolith or services, event sourced or stored state.
- **Which box is the context** (added 2026-12-26). The Context Map's Ordering and the Domain Model's Ordering Context are different
  elements, with different `logicalId`s and names, and one Domain Model can hold several contexts. So a context's settings
  also hold the `logicalId` of its Bounded Context in the Domain Model. Suggest the one with the same `logicalId`, or else the same
  name, with or without "Context" at the end. The user can change it.
- **Confirmed matches** (added 2026-12-26). Elements that share no `logicalId` are matched by type and name, with nothing to confirm (Vaughn, 2026-12-28): a Thread's with the Domain Model's in the Bounded Context that was chosen there, and an Event with its contract. The user is asked only when that doesn't settle it.
  Leave a place in the context's settings for pairs of ids. Piece 13 fills it; for example, the Order Placed contract isn't linked
  to its Event.
- **ADR Logs and Glossary** (D51, added 2026-12-26). The artifact itself, not a context, selects any number of ADR Logs and Glossaries of
  the Domain. Linked ones are selected to start with. Beside them it says: "These are written into the generated codebase, for
  your team and Claude Code to read."
- **The badge** on each selected model names the contexts that use it, and opens the artifact.
- **Deleting a model** takes its selection with it and leaves the artifact. Deleting a Domain takes the artifact.
- **Access, at every endpoint:** signed in, a member of the organization, and access to that Domain or Product, at edit
  level to change anything. Every selected model must belong to the same Domain, checked on the server.
- **A model that the viewer cannot open** must not have its name revealed by the artifact.
- It needs a migration, which Vaughn runs.

- **Who can use it** (D45): anyone, on any plan, Guest included, with the access above. Don't check the plan or the add-on
  here; only generating code needs those, and that comes later. An artifact isn't a model, so it doesn't count toward a
  plan's number of models.
- **Its readiness report comes next** (D46), so leave room for it beside each context.

**Done when** Ordering's artifact can select its Event Model, Domain Model, and Published Language, and the choices are
still there after a reload, for another member, and after a selected model is deleted.

**Decided** (Vaughn, 2026-12-27):

- **Nothing is stored until Save.** A new artifact opens with the linked models selected.
- **When two people save,** the second is refused and can reload, so neither overwrites the other.
- **An Interchange Context is a Bounded Context,** so it gets a row. A Big Ball of Mud doesn't.
- **A context removed from the Context Map** keeps its choices until the user removes them.
- **Java, C#, and event sourced can be chosen now,** though they aren't generated until they are supported.
- **A selected Published Language has the badge too.**
- **A context can also differ in its deployment and its language,** not only in its state. Its own language applies only when it is
  deployed as a service: in a monolith it has the Product's, whatever was chosen. `contextSettings` in
  `components/codeup/codeup-types.ts` decides, and the assembler must use it. The format needs no change, since each context's
  specification already has all three.

## 3. Id as a Field type (D34): built 2026-12-26, 11:30

- `Id` is offered by name with the types that every Field can use, such as `string` (`KNOWN_FIELD_TYPES` in
  `components/shared/model/element-fields.ts`).
- **Choosing it checks the ID Trait.** This holds for a List or Set of Ids too, and wherever a type can be chosen or typed.
- **Decided:** the Trait can then be unchecked. An existing Field of type `Id` gains it only when its type is chosen again, so
  reading a model never makes it look changed.
- The Published Language's grammar does not change. An Id goes there as `string`.

**Done when** a new Field given the type `Id` has the ID Trait without a second step, and saves and reads back that way.

## 4. Mapped From a Field inside another (D35): built 2026-12-26, 14:51, and its addition the same day

Events are flat, but Commands and Aggregates hold Value Objects. So Order Placed's `buyerId` comes from the `id` inside the
Order's `buyer`. Before this, Mapped From named a whole Field, and `sameType` in `completeness.ts` reported the two types as an
error, so a flat Event could not say where its values come from.

- Mapped From can name a Field within the source Field's type, such as `Order.buyer.id`, to any depth. It is stored by
  Field id at each step, so a rename follows.
- Completeness compares the types at the end of the path.
- **A list of one structure can come from a list of another** (D37). Place Order and Order Placed hold `List<OrderedLine>`,
  which is flat, and Order holds `List<OrderLine>`, which has a Product inside. So the mapping goes both ways: Order's
  lines are made from the Command's, and the Event's from Order's. Each Field of the one names its source in the other,
  such as `OrderedLine.sku` from `OrderLine.product.sku`. A Field with no source needs a default, such as `backOrdered`.
- **Decided:** an Event Model looks up types such as `Buyer` by name in every Domain Model of its Domain, and only reads them.
  If two have a type of that name, the older model's is used. If one can't be read, completeness warns and reports no error.
- **Decided:** a path does not go through a List or Set. Those are mapped Field by Field, in `mappedFrom.parts`.

**Done when,** in an Event Model with no completeness error, `buyerId: Id` maps from `Order.buyer.id`, and `orderLines` maps
from Place Order to Order to Order Placed.

**Tried on Ordering's Event Model, 2026-12-26.** The order lines work both ways. The five Events are fully flat too, since the
addition below was built. Its three one-click mappings for the View were all right, and completeness has no errors.

**Added: a Value Object from flat Fields.** Whatever receives a flat Event builds its own types. The Order Status View
has `buyer: Buyer`, `orderNumber: OrderNumber`, and `total: Money`, but a flat Order Placed has `buyerId`, `orderNumber: string`,
and `totalInCents`. Completeness reported each as two different types. Making the View flat too only moved the problem: Cancel
Order's `orderNumber: OrderNumber` then comes from the screen's `string`.

- A Field whose type is a structure can be made from **separate Fields of the source element,** one for each Field that the
  structure needs: `buyer.id` from `OrderPlaced.buyerId`, and `total.cents` from `OrderPlaced.totalInCents`. A structure with
  two Fields, such as a Money with a currency, takes two.
- For a list, each `parts` source is inside the one Field that `mappedFrom.fieldId` names. Here there is no `fieldId`, and each
  one names its own Field.
- The rest is as for lists: likely sources are suggested, and each Field needs a source, a default, or the Derived or
  Functional Trait.

**Done when** all five of Ordering's Events are flat in its Event Model, the View and Cancel Order keep their Value Objects, and
there is no completeness error.

## 5. Published Language docs: flat and rich contracts (D35)

In `docs/user/19-published-language.md`, show the same Event designed both ways, side by side:

- **Flat:** the Event's own fields are scalars and strings, such as `buyerId` and `totalInCents`. A Message Listener, which
  adapts and maps, is easier to write.
- **Rich:** the Event holds data types that the consumer can navigate, such as `buyer.id` and `total.cents`.

Say that both integrate equally well with standard serialization, and that flat is the likely preference. A list of
structures, such as order lines, still needs one data type in either design. Keep the rich example: it shows that the
feature exists.

## 6. One list of Field types: built 2026-12-26, 13:57

Typing `Sta` in a Field's type offers nothing, even when the model has an Enum named `Stage`. The list that opens while
typing holds only the built-in types; the model's own are behind the **…** button, which people don't think to open. So
they type `Stage` in full. It looks right, but it is only text: it has no `elementLogicalId`, and a rename doesn't follow.

- **One list holds every type:** the built-in types first, such as `string` and `int`, then a divider line, then the
  model's own types, such as `Money` and `Stage`, each with its kind.
- Typing narrows both groups. The divider shows only when both have something to offer.
- The arrow keys and `Enter` move through both groups as one list. Choosing one of the model's own types links it, as the
  **…** button does today.
- **Typing a name in full links it too,** when exactly one of the model's types has that name and no built-in type does.
  Otherwise the trap remains for anyone who types without choosing.
- It is the same table in every editor that has Fields (`components/shared/modals/element-fields-table.tsx`:
  `knownTypes` and `modelTypes`), so the change reaches them all.
- **Decided:** the **…** button is gone, since the one list does all that it did. An existing Field with an unlinked name is
  linked only when its type is chosen or typed again, so reading a model never makes it look changed.
- **Decided:** the list opens at the type that the Field has, and checks it. A name that is only text has nothing checked.
- **Decided:** a typed name links in any case, and with or without spaces, so `order stage` links to `OrderStage`.
- `docs/user/12-domain-model.md` tells people to pick an Enum from the **…** button, so it changes too.

**Done when** typing `Sta` offers `Stage` below the divider, and both choosing it and typing it in full leave a linked
type that follows a rename.

## 7. Change Type in the other editors: built 2026-12-31, 19:57, and in a Flow, 22:24

**As built** in the Domain Model, Event Modeling, and EventStorming, where it decides something that the items leave open, or adds to them:

- **It asks before anything is lost,** and lists it: Fields, when something becomes an Enum; an Enum's Values; Behaviors that the new type can't have; a Kind, such as Rule; and a mockup's drawing. When nothing would be lost, it doesn't ask.
- **A type is shown, and can't be chosen, when another element of that type has the same name** in the same place, since the two would become one element.
- **In the Domain Model,** a Bounded Context, a Module, and a Note don't change type, and an Aggregate that holds others can't until they are moved out.
- **In an Event Model,** the lane of every copy has to accept the type. So a Domain Event never changes type, and neither do a Thread's Specifications, or an element that a scenario uses.
- **EventStorming** now changes every copy, where it changed only the one that was clicked.
- **The Context Map keeps the type that it has.** An Entity that becomes an Enum in the Domain Model isn't offered back to it as missing.

**A Flow gets it too** (Vaughn, 2026-12-31). Any type in its palette can be chosen, in the palette's groups. A Code Dig Update gives
its elements their detected types again. **The others don't get it,** each for a reason:

- **Context Map:** each kind of context has its own properties and sync links.
- **C4:** the type is the level, which decides what it can contain.
- **Domain Story and Cloud:** an element's icon is what it is, so this would be choosing another icon.
- **Hexagonal:** the type decides the zone that it is in.
- **Mind Map and UI Mockup:** topics have no comparable types, and widgets have little in common to keep.

The code is in `components/shared/model/change-type.ts`, and in a `change-type.ts` for each editor.

What was asked for:

Only EventStorming has Change Type in an element's context menu
(`components/event-storming-model/context-menu/submenus/change-type-submenu.tsx`). Elsewhere, people have to delete the
element and add another. That gives it a new `logicalId`, so every Field that uses it as a type loses its link, and its
connections go with it. **Do the Domain Model first:** choosing between an Entity and a Value Object is a decision that people
often change.

- **The element stays the same one:** its `logicalId`, name, properties, Fields, position, and connections are kept, along with
  every Field elsewhere that has it as a type.
- **It is one step to undo,** and it is not offered to someone who can only view.
- **Only types allowed where the element stands** are offered. `canContainChild` decides that in the Domain Model. An
  Aggregate or Module that holds others cannot become something that can't hold them.
- **Nothing is lost silently.** An Enum has values where others have Fields, so changing to or from one that has any needs a
  warning, or is not offered.
- **An element drawn more than once** changes everywhere, not only where it was clicked.
- **Then look at each of the others:** Event Modeling, Context Map, Domain Story, C4, Flow, Cloud, Hexagonal, Mind Map, and UI
  Mockup. Add it where one kind of element can sensibly become another, and note where it can't and why. In Event
  Modeling, for example, the lane limits what an element can be.
- Share the submenu instead of copying it. `docs/user/` needs it for each editor that gains it.

**Done when** an Entity can become a Value Object, and a Field that has it as a type still links to it after a reload.

## 8. ReadOnly, a Field Trait (D38): built 2026-12-26, 12:49, and its addition, 13:57

An Order Line is an Entity, but only its `backOrdered` may change. Nothing in the model could say so before.

- **Add `readOnly` to `FIELD_TRAITS` and `TRAIT_INFO`** (`components/shared/model/element-fields.ts`). Label: "Read Only".
  Meaning: "Given its value when the element is created, and never changed."
- **On a List or Set,** it means that nothing is added or removed. An Entity in the list can still change its own Fields.
- **ID does not imply it.** An ID Field is often another element's identity, such as a payment id, and can be filled in later.
- **It matters on an Aggregate or Entity.** Value Objects, Records, Commands, and Events never change anyway.
  See the addition below for those.
- **Decided:** when Map ↑ or Map ↓ copies a Field to another element in an Event Model, the copy doesn't have this Trait. It says
  how the first element treats the Field, as Derived does, and Derived is left behind.
- Existing Fields stay as they are: without the Trait, a Field can change.
- **Deploy it before any model uses it.** `readFields` drops a Trait that it doesn't know, so an older open tab would remove it
  on the next save.
- The Published Language's grammar does not change, since Traits are not part of it. `docs/user/` needs the new Trait
  wherever it describes Traits.

**Done when** Order Line's `id`, `product`, and `quantity` can be marked Read Only, `backOrdered` left as it is, and all of it
saved, copied, exported, and read back unchanged.

**Built 2026-12-26, 13:57: Commands, Domain Events, Value Objects, and Records are always Read Only.** All of their Fields are, by rule, so the editor should say so
instead of offering a choice.

- In the Traits list of those four, **Read Only is shown checked and cannot be unchecked,** in every editor that
  has those elements. Its tooltip says why: "Always so on a Command, Domain Event, Value Object, or Record."
- **Work it out from the element's type; don't store it.** Then no model has to be converted, opening one never makes it look
  changed, and an element whose type is changed doesn't keep a Trait that it was never given. A stored `readOnly` there is
  harmless.
- **Decided:** the Traits button's text shows it on every named Field of those elements, as "Read Only" or "ID, Read Only"
  (Vaughn, 2026-12-26). This replaces leaving it out.
- `ElementFieldsTable` isn't told the type of the element it is editing, so it needs a new prop.
- `docs/user/04-editor-basics.md` says that Read Only "matters most on an Aggregate or Entity". Add the rule there.

**Done when** a new Field on any of the four shows Read Only checked and fixed, with nothing stored for it, and one on an
Aggregate or Entity can still be checked or not.

## 9. Functions in the Domain Model (D40): built 2026-12-26, 17:05

A Value Object, Entity, or Aggregate can hold data in the model but not say what it can do. So the reference's `reach` and
`hasReached` are plain functions in the user's code, when they belong to Order Status. `.ddml` could declare them: its Money has
`Boolean greaterThan(Money money)`.

- **Functions on those three only,** in their Properties, beside Fields. Each has:
  - a name, unique on that element, ignoring case;
  - parameters, in order, each with a name and a type;
  - a return type, and an optional description.
- **There is no body.** What a function does is the user's code.
- **Types are chosen as a Field's are:** the same list, linked by `elementLogicalId`, with One, List, or Set. Share that part of
  `ElementFieldsTable` instead of copying it. Traits, defaults, and Mapped From do not apply.
- **No return type means that the function changes its own element.** Only an Entity or Aggregate can do that. On a Value Object,
  which never changes, a missing return type is marked as a problem.
- **An Aggregate's Commands are not functions.** They are Command elements already, so don't ask for them twice.
- Stored as `elementProperties.functions`, with a stable `id` for each function and parameter, as Fields have. `enum-values.ts` and
  `merge-properties.ts` show what adding `values` needed: reading, comparing, copying, and syncing.
  `CodeElementProperties` was reserved for this; use it or remove it.
- **Deploy it before any model uses it,** for the same reason as piece 8.
- **Decided:** the box doesn't show functions, as it doesn't show Fields. In Properties they are under **Show Behaviors**, which
  counts them. Each is still called a function, and they are still stored as `functions`.
- **Decided:** Save is refused for a Value Object's function with no return type, a repeated name, a function or parameter with
  no name, or a parameter with no type. `CodeElementProperties` was removed.
- **Decided:** Change Type (piece 7) warns before it drops functions, when the new type can't have them. To be built with piece 7.
- They are not sent to a Published Language, which describes data. `docs/user/12-domain-model.md` needs a section.

**Done when** these can be declared in Ordering, and are saved, copied, exported, and read back unchanged, following a rename of
any type they use:

| Element | Function |
| --- | --- |
| Order Status | `hasReached(stage: Stage): boolean` |
| Order Status | `reach(stage: Stage): OrderStatus` |
| Order Line | `total(): Money` |
| Money | `plus(other: Money): Money` |
| Money | `times(quantity: int): Money` |

## 10. More than one Mapped From (D42): built 2026-12-26, 17:56

**Checked in Ordering's Event Model:** all ten sources were suggested and added, with no errors, and the seven warnings are gone.

**Since then,** D44 replaced Capture On Reservation with listeners in Billing, so its row below is history.

**Corrected 2026-12-26, 20:31: "Could also come from" suggested two that were wrong,** and **Add all** would have added them:

- Order's `buyer` from Cancel Order. That buyer is whoever asks to cancel, not who placed the order.
- Order Status View's `buyer` from Order Canceled. That is empty when Billing declines, and `buyer` decides who may see the View (D41).

In both, the source is Optional and the Field is not. **Decided:** a source like that is not suggested. It can still be mapped by hand.

A Field can name one source, but some have several. In Ordering's Event Model this leaves seven warnings, "Nothing maps from …
yet", each for a Field that is in fact used:

| Field | Mapped from today | Also comes from |
| --- | --- | --- |
| Order Status View's `orderNumber` | Order Placed | Reservation Recorded, Back-Order Fill Recorded, Payment Recorded, Order Dispatched, and Order Canceled |
| Order Status View's `backOrderedLines` | Reservation Recorded | Back-Order Fill Recorded |
| Capture On Reservation's `orderNumber` and `backOrderedLines` | Reservation Recorded | Back-Order Fill Recorded |
| Cancel Order's `orderNumber` and `reason` | The Order Status Screen | The Payment Declined listener |

- **A Field can have a Mapped From for each of several elements,** one at most for each. Each is of any kind there is now: a whole
  Field, one inside another, or parts.
- **They are alternatives, not combined.** Whichever element the value arrives from supplies it. Separate Fields of one element that
  make one value are `parts`, as in piece 4.
- **On a View's ID Field,** each source also says how the View that an Event updates is found.
- **Completeness checks every one,** and each counts as a destination for its source. When an Event that has an arrow into a View, or a
  listener into a Command, has a Field of the same name and type, suggest it as another source.
- **In the table,** show the first with a count of the others, and list them all when it is opened.
- **Map ↓** adds a source when the Field already has one from another element. Today it can only add a Field or map an unmapped one.
- **A Command can be mapped from a Policy.** Ordering no longer needs it, since D44 changed, but it stays right for a Policy within one context. The check accepts it today where an arrow joins them, but the table of sources in
  `docs/user/22-event-modeling.md` and `MAPPING_SOURCES` don't list it, and the Command's hint doesn't mention it. Add it to all three.
- **Decided:** the first source stays in `mappedFrom`, and the others are a list in `alsoFrom`, each stored as `mappedFrom` is. The
  list is absent when there are none, so a model with one source reads back unchanged, and doesn't look changed when opened.
- **Deploy it before any model uses it,** for the same reason as piece 8.
- `docs/user/22-event-modeling.md` and `04-editor-basics.md` need it.

**Done when** the Fields above have all their sources in Ordering's Event Model, with no completeness error, and those seven
warnings are gone.

## 11. A Policy's kind and its functions (D48): built 2026-12-31, 17:23

**Kind.** A Policy is a plain one, a **Rule**, or a **Projection,** chosen in its Properties, wherever a Policy can be drawn.

| Kind | Meaning to show |
| --- | --- |
| Policy | Whenever an Event happens, a Command follows |
| Rule | A business rule or constraint that has to hold, such as a Specification |
| Projection | How Events become the Fields of a View |

- **It is stored as a tag alone,** `Rule` or `Projection`, and a plain Policy has neither. A tag travels by name to the Context Map
  and the Domain Model, as an Automation's kind does (`AUTOMATION_KIND_TAG` in `event-modeling/model/elements.ts`). Don't also store the
  kind on the element, since the two could come to differ.
- Choosing a kind swaps its tag and leaves the others, as `withAutomationKind` does. A Policy has at most one of the two.
- No tag for Constraint or Specification: Rule covers both. A user can still add their own.
- An Event → Projection → View arrow is a suggested one in Event Modeling.

**Functions,** in the Domain Model, as a Value Object has (piece 9), such as `isSatisfiedBy(order: Order): boolean`. Every one returns
something (`canHaveFunctions` and `mustReturn` in `components/shared/model/element-functions.ts`).

**Done when** a Rule with a function made in the Domain Model reads back the same, a Policy made a Rule in an Event Model or
EventStorming arrives as one in the Context Map and the Domain Model, and every existing Policy reads as a plain one.

**As built:**

- **Every reader goes through `policyKindOf`** (`components/shared/model/policy-kind.ts`), the assembler included. A Policy that has both tags is a Rule. A Policy that someone had already tagged by hand is that kind.
- **Only a Rule is offered Show Behaviors,** in the Domain Model, EventStorming, and Event Modeling, since the specification has functions only for a Rule. One that is changed to another kind keeps and shows what it has.
- **Event → Projection → View counts as Event → View:** for Auto-fill, for "Where does this come from?", for the completeness check, and for the report's `projectedFrom`.
- When a sync brings a kind to the Domain Model, it takes the place of the one there.

## 12. The assembler: built 2026-12-27, 23:00

Turns the models that a context's artifact selects into its Context Specification. Read `docs/SPECIFICATION-FORMAT.md` in this
repository first; it is the contract.

- **A pure module,** beside the readers it uses: model contents and settings in, `AssembledContext` out. It reads Fields, scenarios,
  functions, and contracts with the code that the editors already use, never with its own.
- **Copy `ContextSpecification.ts` and `problems.ts` as they are,** with a note of where they came from. A change starts here.
- **Joining:** by `logicalId`, then by a confirmed match. Then by type and name (Vaughn, 2026-12-28): with the Domain Model's elements in the chosen Bounded Context, and, for an Event, with a contract that isn't another Event's. No feature links an EventStorming or Event Model to a Domain Model without a Context Map, so selecting both for one context is what relates them. When two could be it, the report says so. A Field's type typed as
  text that matches exactly one element of the context is that element.
- **`services`** (added 2026-12-27, D54): each Domain Service in this context's Threads, with its functions from the Domain Model.
  **`commands` follow the arrows, not the Thread:** for each Aggregate with an arrow to the service, the Commands in that Aggregate's
  Thread. Order Pricing is in a Thread of its own, and serves Place Order. A Domain Service with no functions makes those Threads unready.
- **The Domain Model is optional** (D57, 2026-12-27). An artifact with none selected is not a problem. The Aggregate's Fields, and the functions
  on it and on a Domain Service, are then read from the model with the Threads. A type that is defined nowhere makes its Threads unready.
- **`streams`** (D58, 2026-12-27) are for Commands that no Aggregate handles, which no longer makes a Thread unready. "Without a Domain
  Model" in the plan has the rules, and the format has the shape. **Never pick a stream or name it for the user:** until the artifact has the
  answer, those Threads are unready, with an item that asks.
- **The artifact needs a place for that answer,** in the context's settings beside `matches`: for each stream, a stable id, its name, and its
  Commands' `logicalId`s. It needs a migration, which Vaughn runs. A Command added later joins a stream by its scenarios, without asking again.
- **What the user is asked about a stream** (Vaughn, 2026-12-27). It asks for a name, since "What are they about?" was too open-ended:
  - **Its name:** "These six Commands share `orderId`. What is the name of the state that they change?" When no shared Field is found yet:
    "No Aggregate handles CancelOrder and PlaceOrder. What is the name of the state that they change?"
  - **Which name,** when the scenarios join Commands that were given different ones: "The scenarios put Close and Open together, but they were
    said to change Account and Closing. Choose the one that they change."
  - **Which Field identifies it,** when the scenarios leave more than one: "Which Field says which Account it is: accountId or branchId?" When
    no scenario has a history to show it: "Is accountId what says which Account it is?"
  - **A scenario,** for a Command that has none, since nothing else says whether it starts a new one.
- **Mapped From is a second check on streams, never the source** (Vaughn, 2026-12-27). It never picks an answer, names a stream, or joins
  Commands. A mapping that isn't there means nothing, since it stops where a value comes back from another context. One that is there is used so:
  - **It says something else than the scenarios:** needed. "Which Field of Close says which Account it is about: account or by? The scenarios
    suggest by, and Mapped From suggests account. Correct the one that is wrong." Or, of the Events' Fields: "Which Field says which Account it
    is: accountId or branchId? The scenarios suggest branchId, and Mapped From suggests accountId."
  - **It is mapped, and no scenario has the same value in both:** needed. "accountId is mapped from Close's account, and no scenario has the same
    example value in both. Correct the example values, or the Mapped From."
  - **The scenarios leave more than one Field:** the question adds "Mapped From suggests accountId." when it points to just one.
  - **A Command has no scenario:** the item adds "Mapped From suggests that its account says which." It still asks for the scenario.
  - **No scenario has a history:** no suggestion. A Command that starts something new passes every Field on to its Event, so any could be suggested.
- **Two optional parts of the stored answer,** added while building: `identity`, the Field chosen by that question, and `type`, the
  `logicalId` of the user's own Record, Struct, or Type for the state.
- **As built:** `assembleContext` and `assembleDocuments`, in `components/codeup/assembler/`. `assembleContext` gives `{ specification?, readiness }`, with
  no specification while the Product has no defaults. Tenant migration 0020 has the `streams` column.
- **Order Placed's contract has no `logicalId`,** so it is matched by type and name, as the Published Language's own Sync does (Vaughn, 2026-12-28). Before that, the match had to be confirmed once.
- **`settings`** (2026-12-27) come from `contextSettings` in `codeup-types.ts`, never from the columns, since a context in a monolith has the
  Product's language whatever its own says. If one is still null, nothing was decided: the context isn't ready, and the item opens the
  Product's defaults.
- **A Thread's context** is its Subdomain's, which the Context Map names on each Bounded Context.
- **Deterministic:** compare by code unit, not by locale. Hash what was read, without positions.
- **Never a guess** (D29). What can't be worked out makes that Thread unready, with an item that says why.

**Done when** Ordering's live models give exactly `samples/ordering.specification.json`, except for the hashes; the same models with
their nodes and edges shuffled give the same bytes; and `problemsIn` finds nothing for any model in the tests. Also, with the Order removed and
its stream named, all six Commands and seven Events are in one stream, by `orderId`, as `tests/specification/streams.test.ts` has it; and two
Aggregates' Commands, with both Aggregates removed, are in two.

**The Domain's documents** (D51) are assembled beside it, as `DomainDocuments`: see "The Domain's documents" in the format. Use
`adr-markdown.ts` and `glossaryToMarkdown`, so that there is one export. `decisionToMarkdown` and `decisionLogToIndex` always write a
date, so make it optional, and leave it out here. Leave out a Glossary's `generatedAt` too,
and give it the Type column by name alone, since a `domo-icon:` image is broken anywhere else. **Done when** Ordering's log and Glossary give exactly `samples/ordering.documents.json`.

## 13. The readiness report (D45, D46): built 2026-12-28, 14:04

Read "The readiness report" in the plan. It is short, puts what is ready first, and offers a fix wherever there is one right answer.

**How someone reaches it** (Vaughn, 2026-12-27). There is nothing to activate: it runs by itself on the artifact's page.

- **A Readiness column** in the Bounded Contexts table, for each context marked Generate: "Checking…", then "Ready", or how many things are
  needed, such as "3 things needed". Suggestions alone still say "Ready".
- **Clicking the result opens the report on the same page:** what is ready, then what is needed, then suggestions.
- **"Open it" opens the model in a new tab,** at the right place.
- **It checks again** after a Save, after a Fix, and when the user comes back to the tab. There is a **Check again** button too.
- **It checks the saved choices.** With unsaved changes, it says "Save to check these choices."
- **The dashboard shows no result,** since finding one means reading every selected model each time a Domain is expanded.
- **When it can't check,** it says so, and never "Ready".
- `docs/user/24-codeup.md` needs it.

**What it does:**

- **One endpoint,** for the browser: the report alone. **It never returns the specification,** which is only for the CLI, with a key and
  the purchase. That endpoint comes in Phase 2.
- **Access:** signed in, a member, and View access to the Domain **and to every model that is read**. If one can't be opened, the answer
  is that something selected isn't available, without its name. Any plan, Guest included.
- **It includes Event Modeling's completeness results** and uses their fixes. A warning dismissed there stays dismissed here.
- **Draft contracts** (D49) are one suggestion for the context, never needed: "The reminder about Drafts" in the plan has the words. Order
  them so that a contract comes after those it uses, and name the contexts that receive them. It opens the Published
  Language and has no Fix. Dismissed, it comes back only when another contract is a Draft.
- **What is done by convention** (D57) is one quiet line for the context, not an item: "No Domain Model is selected, so Order's Fields are its
  state." There is nothing to fix.
- **A stream with no name** (D58) is needed, once for each stream: "These six Commands share `orderId`. What is the name of
  the state that they change?" It takes the name
  there, or adds an Aggregate with that name to their Threads. When the scenarios don't say which stream a Command belongs to, it lists
  those there are.
- **A type that is defined nowhere** is needed, once for each type: choose a primitive type, or start a Domain Model with it.
- **A function that is a Command already** (D52), on an Aggregate, by name and ignoring case:
  - *parameters agree* (the Command itself, or its Fields' names and types in order): a suggestion. Its Fix removes the function, and
    gives the Command its description if the Command has no Definition.
  - *parameters disagree:* needed, with three choices: keep the Command's, open the Command to change it, or rename the function.
  - *no such Command, and the function returns nothing,* so it changes the Aggregate: a suggestion. Its Fix makes the Command, with
    the parameters as its Fields, and removes the function.
- **A selected Glossary that no longer matches its Domain Model** is a suggestion, and its Fix is the Glossary's own refresh. Ordering's
  was one until 2026-12-26: it still listed Shipping Address and two Policies that were gone. Terms with no Purpose or Definition are
  one suggestion too, as the Glossary's own warning is. Nothing about a document is ever needed.
- **Nothing is changed by opening it.** A fix shows what it will change, needs Edit access to that model, and can be undone.

**Done when** Ordering reports nothing needed, removing any one Field or link that something needs is reported once, and each of those that
has one right answer is put back by its Fix. Removing a scenario is reported only when its Command has no other.

**Decided, and as built:**

- **Matched by type and name** (Vaughn, 2026-12-28). A Thread's element and the Domain Model's, and an Event and its contract, need no
  confirmation when both agree. A quiet note says which elements were matched that way.
- **A Field that only the Domain Model has** is a suggestion, and holds up no Thread: add it to the Event Model, or mark it Derived if it is
  determined at runtime (Vaughn, 2026-12-28).
- **One item for each cause,** however many Threads are waiting for it.
- **A Fix is worked out on the server,** from the models as they are at that moment. The page sends which item, which answer, and the words
  it showed. If they no longer agree, nothing is changed and the report checks again.
- **A Fix changes every model it names, or none.** It is refused while someone else is editing the element.
- **Fix all** lists every change first. **Undo** takes back the last Fix, or the whole of the last Fix all, until the page is left. It
  changes nothing if someone has since changed the same thing.
- **A dismissed suggestion** is kept in the artifact for each context, for everyone, and can be restored. It needs Edit access to the Domain.
- **When a function and its Command disagree,** the report offers to keep the Command's, or to open the Command. To rename the function, open
  the Aggregate.
- **What a Fix leaves to the user:** a Field whose type has parts, such as `OrderId`, when each part needs a source of its own; and what
  comes after a Command that a Fix made, such as its Event.

**Also, in the Domain Model** (D52): under Show Behaviors, an Aggregate's function with the name of a Command in the same context has a
quiet note, "Place Order is already a Command." It never stops a Save, since either one may have been made first.

## 14. Generate Subdomain swimlanes from the big picture: built 2027-01-01, 02:11, its second half, 10:18, and its badges, 13:19

**The second half is at the end of this piece: "Lanes that tell the story."** It changes some of what is here (Vaughn, 2027-01-01): the order of the lanes, what
is in each, and arrows between them. How the big picture is read into ways through stays as it is.

In an EventStorming that has Subdomain boxes, make the Subdomain swimlanes below them: a design-level copy, ready for
detail. "From big picture to design level" in the plan has the reasons.

- **Started by a person,** from the menu, and undone in one step. It first shows the lanes that it would make.
- **It copies.** The big picture isn't changed. A copy keeps its `logicalId`, so a rename reaches both, and the Context Map sees one
  element.
- **Position gives the order, and an arrow is needed only where position can't** (Vaughn, 2026-12-31). A big picture is drawn with few arrows, so the lanes can't
  depend on them. "Reading the order" and "From the order to lanes," below, are the rules.
- **What makes a lane:** a way through with a Command, Domain Event, Policy, Saga, View, Query, Aggregate, or Domain Service. Anything else that is alone, such as a
  User Role, makes none, and is listed.
- **Hotspots, Opportunities, Problems, and Notes stay in the big picture.** They aren't copied, and an arrow to one doesn't join two seeds.
- **The elements in a lane** are in order, **with an arrow drawn from each to the next,** even where the big picture has none. CodeUp! reads a Thread by its arrows, and so do
  Auto-fill and "Where does this come from?". An arrow that the big picture has keeps its label. A Policy is copied as it is. What fulfills it is added by a person.
- **A lane's name** is its Command's, or else its Domain Event's, or else its first element's. When two would be the same, each adds what
  differs: its Event, or else what starts it. When nothing does, as with the six for Order Status, they are numbered. Each name can be changed before the lanes are made.
- **Subdomain boxes with the same name are one Subdomain,** so their lanes are together, under one heading. In it they are in the
  big picture's order: left to right, then top to bottom.
- **An arrow between boxes joins nothing and isn't drawn,** even when both boxes have the same name. It is listed when the lanes are made, since
  reference points don't exist yet.
- **Running it again adds only what is new.** A lane remembers the big-picture elements that it was made from, by node id, and which were first and last. A `logicalId`
  can't tell, since both Place Order lanes have the same ones. A way through that holds both the first and the last element of a lane is that lane, and what was added to
  it since is listed. Any other is new when its start or its end has no lane. A Rule's own
  lane counts only for the Rule, and never for a way through that the Rule is on. A lane that exists is never changed, moved, or removed.

### Reading the order

Inside one Subdomain box, for the elements other than Hotspots, Opportunities, Problems, and Notes:

1. **An arrow says what comes next,** in the direction that it is drawn. One with its arrowhead at the start points back, as in `arrowsOf` in `readings.ts`.
2. **Position says the rest.** An element that no arrow comes into follows the nearest element to its left in the same row. Two are in one row when they overlap by at least half of
   the shorter one's height.
3. **An arrow from another box counts as coming in,** so position doesn't also join that element to its left.
4. **A Command can also be started from its own row.** When the arrows into it come only from other rows, it follows the nearest element to its left too, if that one leads
   nowhere else. `CancelOrder` needs this when only its Shopper has an arrow: without it, the Policy beside it would start nothing. (As built.)

**Distance doesn't matter.** Harborline has gaps of 225 inside one seed, and of 60 between two, so no limit would be right. What the elements are says where a seed ends.

### From the order to lanes

**A seed ends:**

- **After a Domain Event.** What follows it is a reaction, or reads it, and is a seed of its own.
- **Before and after a View.** A View and the User Roles that follow it are a seed. When a Command follows such a User Role, the User Role also starts the Command's seed.

An External System beside a Command stays with it, and is never where a way through ends.

**A seed has one lane for each way through it that adds something:**

- A way through goes from a start, which nothing comes before, to an end. Take the starts from top to bottom, then left to right, and for each start, the end nearest to its own row first.
- It is a lane when its start or its end isn't in a lane yet. Otherwise it is listed.
- So one Policy with two outcomes gives two lanes, and so does one Command with two starts. What they share is copied into each.

**A Rule also has a lane of its own.** A Policy between a Command and its Event stays in that lane. When its Kind is **Rule** (`policyKindOf`), it gets another
lane with only itself, where its functions can be designed. A plain Policy there doesn't.

### What isn't in it yet

- **When EventStorming has scenarios** (here or in piece 17), give them to Auto-fill: `useAutoFill` takes `scenariosOf`, which Event Modeling passes and EventStorming doesn't yet. Until then an Aggregate's Field there is never
  "May be needed".

### Harborline's 24

Harborline is to show that EventStorming's lanes can express everything that the Event Model's Threads do (Vaughn, 2026-12-31). So its big picture
says enough to start each Thread, and no more. **The live model is ready** (Vaughn, 2027-01-01): Harborline's
"Order Fulfillment Flow EventStorming", with its Subdomain boxes. Test with a fixture made from this table, then try the live model.
A name in quotation marks is a Policy.

| Subdomain | Lane | The Thread in the Event Model |
| --- | --- | --- |
| **Ordering** | Shopper → `PlaceOrder` → "Is order data valid?" → "Sell only at the Catalog's current price" → "Every order gets a number that people can read" → `OrderPlaced` | Place Order |
| | The same as far as "Sell only…", then → `OrderRejected` | Place Order: Rejected |
| | "Sell only at the Catalog's current price", a Rule | Confirm Order Pricing |
| | "Every order gets a number that people can read", a Rule | Order Number |
| | "When stock is reserved, update the order" → `ReservationRecorded` | Record Reservation |
| | "When a back-order is filled, update the order" → `BackOrderFillRecorded` | Record Back-Order Fill |
| | "When payment is captured, update the order" → `PaymentRecorded` | Record Payment |
| | "When the shipment leaves, update the order" → `OrderDispatched` | Record Dispatch |
| | Shopper → `CancelOrder` → `OrderCanceled` | Cancel Order by Shopper |
| | "When payment is declined, cancel the order" → `CancelOrder` → `OrderCanceled` | Cancel Order for Payment Declined |
| | `OrderStatusView` → Shopper, six times | View Order Status: Placed, Reserved, Back-Order Filled, Captured, Dispatched, and Canceled |
| **Catalog** | `ProductPricing`, a View | Query: GetProductsPricing |
| **Inventory** | "When an order is placed, reserve stock" → `ReserveStock` → `StockReserved` | Reserve Stock |
| | "When an order is placed, reserve stock" → `ReserveStock` → `ProductBackOrdered` | Reserve Stock: Back-Ordered |
| | `BackOrderFilled` | Fill Back-Order |
| **Billing** | "When every line is held, take payment" → `CapturePayment` → `PaymentCaptured` | Capture Payment |
| | "When the last back-order is filled, take payment" → `CapturePayment` → `PaymentCaptured` | Capture Payment: Back-Orders Filled |
| | "When every line is held, take payment" → `CapturePayment` → `PaymentDeclined` | Decline Payment |
| **Shipping** | "When payment is recorded, ship the order" → `ShipOrder` → `ShipmentDispatched` | Dispatch Shipment |

**In the fixture:**

- Place Order is one row in one Ordering box, with arrows only from "Sell only…": to `OrderRejected`, which is lower, and to `ProductPricing`, in a Catalog box above.
- `ReserveStock` is there once, with an arrow to `StockReserved`, "reserved", and one to `ProductBackOrdered`, which is lower, "not enough stock". One order can have both, and each still has its own lane.
- `CancelOrder` and its `OrderCanceled` are there once. The Policy is to the left in its row. The Shopper is higher, with an arrow to `CancelOrder`, and is in the same row as the
  `OrderStatusView` for Captured, to its left. That View has an arrow from `PaymentRecorded`, so position doesn't join the two.
- `CapturePayment` and `PaymentCaptured` are there twice, in two rows, and `PaymentDeclined` once, between them, with an arrow from each `CapturePayment`.

**Done when,** with that big picture:

- It gives 24 lanes, one for each Thread in the table: 16 in Ordering, 1 in Catalog, 3 in Inventory, 3 in Billing, and 1 in Shipping. No two have the same name in one Subdomain, and
  each holds what its row says, joined by arrows from first to last, and nothing else. The names needn't be the Event Model's.
- The way from "When the last back-order is filled, take payment" to `PaymentDeclined` is listed and makes no lane.
- With an arrow also drawn between every two elements that position joins, the lanes are the same. So are they with the gaps doubled.
- With the two Rules made plain Policies, there are 22.
- A Hotspot joined to `StockReserved`, and an arrow from `StockReserved` to "When stock is reserved, update the order", change none of this. The arrow is listed.
- A second run changes nothing. With one new seed, it adds one lane, and the others stay as they are, a renamed one included.
- One undo takes them all away.
- A synced Context Map is the same before and after.

### Its second half: lanes that tell the story

**Why** (Vaughn, 2027-01-01): the first half gives the big picture again, in smaller pieces. The lanes are to be the equivalent of the Event Model's Threads,
shown horizontally: a design-level model that tells the whole story, Thread by Thread.

**Decided by Vaughn:**

1. **Every lane shows its Subdomain,** with names across the top or up the left side. One heading no longer spans neighbors. EventStorming only; a Flow is as it was.
2. **The lanes are in the order of the flow,** not grouped by Subdomain.
3. **A Policy that reacts to an Event becomes a Saga / Process.** That is a type of its own, so it needs no Kind.
4. **A Screen is a User Interface element** (or a UI Mockup). A View is above it, with an arrow down to it, so that no arrow points back:
   `User Role → Screen`, and the View above the Screen.
5. **Arrows are drawn between lanes, for now,** as between an Event Model's Threads. Reference points may replace them later.
6. **What the big picture doesn't have is suggested, always with a hint for its name:** `RecordReservation (?)`. Nothing is left blank.

**Proposed, for Vaughn and the CodeUp! team to check:**

- **The order.** A lane comes after the lane whose Event leads to it, by the big picture's arrows, across Subdomains. After a lane come its other outcomes, then its Rules,
  then the Views of its Event, then what reacts to it. Where no arrow decides, the big picture's order does: left to right, then top to bottom.
- **A lane that changes something:** `User Role → Screen → Command → Aggregate → Domain Event`, or `Saga / Process → Command → Aggregate → Domain Event`. Policies between the
  Command and its Event stay, before the Aggregate. Where the big picture has a Screen, its place there is kept.
- **A lane that shows something:** `User Role → Screen`, with the View above the Screen.
- **A Rule's own lane** has a Domain Service in place of the Policy, as Confirm Order Pricing and Order Number do in the Event Model, with an arrow to it from the Aggregate. The Policy stays in
  the lanes that it is on.
- **Arrows between lanes** are the big picture's own, from an Event to the Saga / Process or the View that it leads to. Where an end has copies in several lanes, the nearest lane above is used.
- **Hints,** the first that there is:

  | Missing | Its hint comes from | Harborline |
  | --- | --- | --- |
  | Aggregate | The one that the linked Domain Model or Event Model uses, or else the thing that the Subdomain's Commands and Events name most | `Order (?)`, `Stock (?)`, `Payment (?)` |
  | Command | Its Event | `ReservationRecorded` → `RecordReservation (?)` |
  | Domain Event | Its Command | `ShipOrder` → `OrderShipped (?)` |
  | Screen | Its View, or else its Command | `OrderStatusView` → `OrderStatusScreen (?)` |
  | Saga / Process | The process's Aggregate: the one that most of the Commands issued by Policies go to. Every lane that starts with a Saga / Process has the same one, a copy. Each Policy's words become a line of its Purpose | `OrderSaga (?)`, in all nine |
  | Domain Service | The Rule's words, which become its Purpose | |

- **`(?)` means not confirmed.** Taking it out of the name confirms the element. Until then it doesn't go to the Context Map, and the readiness report lists it. Lanes seeded from a Flow use the same mark, in
  place of "? " in front.
- **Running it again** puts a new lane in its place in the flow. Those below move down with their elements, and nothing else about them changes. (The first half puts it last.)
- **The Context Map** is the same until a suggestion is confirmed. Each Saga / Process is then new there, beside the Policy.

**Two questions for the CodeUp! team, answered 2027-01-01:**

1. **Can CodeUp! generate a simple Saga / Process?** It can't generate any Saga yet, so a design like this one would have to wait. One that reacts to one Event and
   issues one Command keeps nothing between steps, and could be generated as a Message Listener is, or as a Policy is when the Event is the context's own. One that waits for several Events would still wait.
   **Not yet, and it won't be generated as a listener or a Policy.** A process is one Saga with all its rules, `OrderSaga`, and every kind of Saga is generated the same way (D67). Until then the report is right to say that a Saga can't be
   generated yet, and Event Modeling's Message Listeners still are. The lanes need no change for it. See piece 33.
2. **Does the plan change?** "No arrow crosses into or out of a Thread," under "Threads" in the plan, and "An arrow that crossed Subdomains becomes a pair of reference points" no longer hold for now.
   **Yes, and it has.** Arrows can join one Thread to another, and reference points come later, if at all.

**Done when,** with Harborline's big picture:

- Its lanes are in the Event Model's order, except where the big picture has no arrow to say so, and each has the elements of its Thread, or a hint for each that the big picture lacks.
- No arrow points back, and the arrows between lanes are the Event Model's between its Threads, where the big picture has them.
- No lane has only a Policy, or only a View and a User Role.
- Nothing with `(?)` is in the Context Map or the generated code, and each is listed in the report.
- The rest of the first half's list still holds.

**As built** (Vaughn confirmed it, 2027-01-01). What was settled while building:

- **Who starts a Command isn't suggested.** An Event alone gets a Command and an Aggregate, and no User Role.
- **Left as they are:** a View used by something other than a person, a Projection, a Query, a lone Aggregate or Domain Service, and a lone Policy whose words don't start with "When".
- **Aggregate hints** come from the Domain Models and Event Models of the same Domain, the best fit by name first.
- **A lane is named** for its Command, a suggested one too. A View's lane is named for the Event that leads to it.
- **Suggestions with one name in one Subdomain are one element.** Two Policies that issue one Command share one Saga / Process.
- **Position alone** joins an Event only to a Policy, Saga / Process, or View, in the same row of the same Subdomain box. Across Subdomains, an arrow is needed.
- **A loop** doesn't change the order of the lanes.
- **Arrow labels have room:** at least 15 pixels of line at each end. Lanes made before that keep their spacing.
- **Lines between lanes are badges** (Vaughn). Each end names the other, as in `→ Reserve Stock` and `← Order Placed`, and a click goes there, with a way back. The line is drawn
  while an element at either end is hovered or selected, or always, with "Show long lines". It stays in the model, so nothing changes for CodeUp!. An Event Model does the same for
  an arrow past the next Thread.
- **Until piece 33's first half is built, don't sync the Context Map after confirming a Saga / Process that has copies in several Subdomains.** It would be in the context of each, and it runs in only one.

## 15. Published Language sync reads the Fields table

Today sync reads only declarations written in the Specification Markdown, and
`components/shared/schema-registry/sync/source-elements.ts` leaves out `fields`. So a contract for an Event with Fields has to be
typed again.

- Fields are the source when there are any. Otherwise the Markdown is read as it is today.
- `Id` is written `string`, an Enum `string`, and a List or Set an array. A structured type refers to its contract, or is
  inlined as piece 5 decides.
- It only ever proposes a Draft. A Published version never changes.

**Done when** syncing Ordering's Order Placed proposes what its 2.0.0 draft says, and a model with no Fields syncs as before.

### Its second half, from the first real sync (Vaughn, 2026-12-29): items 1 to 7 built 2026-12-29, 14:21, and item 8, 15:31

**As built,** where it decides something that the items leave open:

- **Whose an Event is:** the Domain Model does say, by the Bounded Context box that it is in. A box that holds only Events is another context's when some other box holds more. Its Events aren't offered, and a
  note names their context. One that was given Fields is offered, unchecked.
- **Unchecked isn't declined.** What started unchecked and was left that way is offered again. "Don't offer again" declines it.
- **An accepted rename** also updates the Drafts that refer to the old name. The dialog names any Published version that can't follow.
- **The match by use holds only while the Fields are identical.** If `OrderedLine` gains a Field, Sync can offer `OrderLine` the Entity's Fields again, unchecked, showing what it would remove.
- **The dialog names its source** and what it changes, such as Ordering Domain Model and Ordering Published Language (Vaughn, 2026-12-29).
- Vaughn synced the live Ordering again, which made `ReservationRecorded` 1.1.0, `BackOrderFillRecorded` 1.1.0, and `OrderCanceled` 2.1.0, with a default for `buyerId`. Each was read back and is right, and Sync then
  had nothing to offer.

Vaughn synced Ordering on dev, and accepted all 20 changes. One was wrong. The contract `OrderLine` 2.0.0 has the Fields of the Record `OrderedLine`, which is what
Order Placed carries. Its `logicalId` is that of the Entity `OrderLine`, so Sync replaced its Fields with the Entity's. `OrderPlaced` 2.0.0 was already Published and
uses `OrderLine` 2.0.0, so a Published contract changed its meaning, and 12 of Ordering's 15 Threads were no longer ready. In the same plan, `keptReference` had kept
Order Placed's reference, because `OrderLine` still had `OrderedLine`'s Fields then. Vaughn has restored `OrderLine`, and published it.

1. **Match by use, before `logicalId` and name.** When an Event's contract uses another contract for a Field, that contract belongs to the type of the Event's Field, whatever
   it is named and whatever its `logicalId`. This holds while it has exactly that type's Fields, as `keptReference` decides now, and continues through what that contract
   uses in turn. Then:
   - Sync doesn't offer it the Fields of another element, as an update or as a new version. `OrderLine` is `OrderedLine`'s contract, not the Entity's.
   - Sync doesn't offer a second contract for the same type, such as `OrderedLine`.
   - Its stored `logicalId` stays as it is.
   - A quiet note says why: "OrderLine 2.0.0 is what Order Placed uses for its Ordered Lines, so it was left as it is. The Order Line Entity is internal to Ordering."
   - One plan is never at odds with itself: nothing in it changes a contract that it kept a reference to.
   - A Draft that a Published version uses is never updated without saying which one, and that its meaning would change. It starts unchecked.
2. **Check only what this context publishes.** Its own Events, and the contracts that they use, start checked. Commands, Aggregates, Entities, Value Objects, and other Records are
   still offered, and start unchecked: an Event is flat (D35), and most of these never leave the context.
   - **Another context's Event isn't offered.** The sync added empty Drafts of `PaymentAuthorized`, `PaymentDeclined`, `StockReserved`, `BackOrderFilled`, and `ShipmentDispatched`,
     which Billing, Inventory, and Shipping publish. Vaughn has marked them Removed.
   - **To check first:** nothing on those elements in the Domain Model says whose they are; only the text of their Purpose does. The assembler knows, from the Threads (`consumed` in
     `assemble.ts`). Where Sync can't know, an Event with neither Fields nor declarations starts unchecked, and says that it may be another context's.
3. **Publishing a version says when it uses a Draft.** This is one version going from Draft to Published in the editor, not a Release Package, which already refuses a Draft
   (`publishBlockers`). `publishRefusal` checks only the specification itself. Name the Drafts, and offer to publish them first, each after what it uses. Publishing anyway is
   still possible.

**The next four are the changes that your session suggested** (Vaughn, 2026-12-29). Build 1 before them: without it, 4 would offer `OrderLine` 3.0.0, made from the Entity.

4. **A checkbox for a new Draft version** when the newest version is Published and the model differs, such as "Add ReservationRecorded 1.1.0 (Draft)". It replaces the report that the version is frozen.
   - The number follows the existing rules: minor for an added Field, and major for a breaking change.
   - The Published version stays untouched, and so does every contract that names its exact version.
   - CodeUp! uses the newest version, Drafts included (D49), so generated code follows the new Draft before anyone publishes it, unless another contract names an exact version. The checkbox says so
     when a CodeUp! artifact selects this Published Language.
5. **The Field changes under each checkbox,** for an update and for a new version: what it adds, removes, and changes, such as "adds reservationId", "removes sku", or "changes quantity from int to long".
6. **What removes or changes a Field starts unchecked,** so that a contract written by hand is never replaced by default. With 2, a change starts checked only when both are true:
   - It is for one of this context's Events, or for a contract that one of them uses.
   - It only adds: a new contract, or new Fields in one that exists.

   Everything else that is offered starts unchecked, a rename included.
   - **What starts unchecked is shown openly** (Vaughn, 2026-12-29): in the same list, with its Field changes or its old and new names in view. Nothing offered is inside something that has to be
     expanded first. Only what was declined earlier stays folded, as now.
   - **A summary above the list calls out what is unchecked,** and new Fields above all, such as "3 changes are unchecked: 1 rename, and 2 updates that add 3 Fields and remove 1."
   - If a rename can't be shown openly, it starts checked instead.
7. **A quiet "Nothing to do" note, not a warning,** for a contract whose newest version is Deprecated, and for one that is no longer in the model. The notes from 1 go there too.
8. **An Optional Field doesn't become a required one without saying so** (Vaughn, 2026-12-29, found by running the built Sync on the live Ordering). In a specification, a field without a default is
   required, and the exported JSON Schema lists it in `required`. Sync writes `OrderCanceled` 2.1.0 with `buyerId: string`. In the models, `buyerId` is Optional: it is there when the shopper cancels, and not
   when Payment Declined does. CodeUp! then leaves it out of the message, which breaks its own contract.
   - **Under the checkbox, say it:** "buyerId is Optional in the model, and would be required here. Order Canceled can be published without it."
   - **What contains such a Field starts unchecked,** even when it only adds. This is an exception to 6, and is the same for a new contract, an update, and a new version.
   - **Offer to give it a default,** which makes it optional, such as `buyerId: string = ""`. It is never written without asking: an empty string, a 0, or `false` can mean something of its own.
     Once it is there, later syncs keep it, and don't offer to take it out because the model has none.
   - **A Field that refers to another contract can't have a default,** so the note says that it can't be optional, and offers to leave it out.
   - **A List or a Set needs no note.** A missing one is published as empty, so it is always there: `backOrderedLines` is Optional, and is right as it is.
   - **A contract that already has the problem** is under the quiet notes, once, and what is Published isn't changed.
   - **To decide, later:** whether the grammar should have a way to say that a field is optional, without a default.

**Done when,** with Ordering's Published Language as it was before that sync (the `published-language.json` fixture) and its six contracts published:

- Sync leaves `OrderLine` 2.0.0 alone and says why, and doesn't offer `OrderedLine`. The same is true when `OrderLine` is still a Draft.
- `ReservationRecorded` 1.1.0, `OrderCanceled` 2.1.0, and `BackOrderFillRecorded` 1.1.0 are offered as Drafts, each showing the Field that it adds. The Published versions don't change.
- The first and the third start checked. `OrderCanceled` 2.1.0 starts unchecked, says why, and offers the default. With the default, its JSON Schema doesn't require `buyerId`.
- `backOrderedLines` has no note.
- An update or a new version that removes or changes a Field says which, and starts unchecked.
- A renamed element's change starts unchecked, and shows both names without anything being expanded. The summary counts it, and says how many new Fields are in what is unchecked.
- `OrderStatus`, `OrderNumber`, `Buyer`, and `ShippingAddress` are under "Nothing to do", and none is a warning.
- `OrderRejected`, `PaymentRecorded`, and `PriceDifference` start checked. The Commands, `Order`, `OrderId`, `Product`, and `RequestedLine` start unchecked. The five Events of other contexts are not offered, or start
  unchecked with their note.
- Accepting everything that starts checked leaves all 15 Threads ready.
- Publishing `OrderPlaced` while `OrderLine` is a Draft names `OrderLine`, and offers to publish it first.

`docs/user/19-published-language.md` needs it. **Then Vaughn syncs the live Ordering again,** which is how the three new versions are to be made.

## 16. Fields as text

Read "Fields as text" in the plan, which has the syntax and the rules.

**Done when** any set of Fields survives table to text to table unchanged, ids and mappings included.

## 17. Scenarios and the completeness check in EventStorming: built 2027-01-01, 17:33, and who has the scenarios open, 18:53

A Subdomain swimlane is a Thread, so it has a status, Given/When/Then scenarios, and the completeness check, as "Threads in
EventStorming" in the plan describes. Generalize Event Modeling's `specifications.ts` and `completeness.ts`; don't copy them.
Reference points come after this, as pieces of their own.

**Done when** Ordering, modeled again in swimlanes, has the same scenarios as its Event Model, and the check finds the same things.

**As built** (Vaughn confirmed it, 2027-01-01):

- **The swimlane holds them:** `SwimLane.status` and `SwimLane.scenarios`, in `components/shared/model/swimlane.ts`. There is no Specifications element. The swimlane's banner has its status and
  its scenarios, which open in Event Modeling's own dialog.
- **Only what is in a Subdomain swimlane is checked,** and the check never suggests an element of the big picture. `threadElementOf` reads an element of either model.
- **Example data fills itself in,** and Auto-fill knows what the scenarios compare, as in an Event Model.
- **CodeUp! reads them** for the specification, the completeness check, and its questions. An Entity that is a Thread's only one, with no Aggregate, is read as the Aggregate, with a suggestion to change its type.
- **Ordering, redrawn in swimlanes, is the test.** It has the same scenarios and findings. What is different is that a Message Listener is drawn as a Saga / Process, which can't be generated yet, so those Threads wait for piece 33.
- **One person at a time changes a Thread's scenarios.** Anyone else who opens them sees who has them, with the lock badge, and can change them once they are free.

## 18. Functions on a Domain Service (D54): built 2026-12-27, 15:35

`canHaveFunctions` in `components/shared/model/element-functions.ts` allows a Value Object, an Entity, and an Aggregate. **Add
`domainService`.** It declares what an Aggregate can ask of it, and has no Fields, so functions are all that it says.

- Everything else is as piece 9 has it. A function with no return type is allowed: it asks for something to be done.
- **Ordering's Domain Model already has one,** stored through the API on 2026-12-27: Order Pricing, with
  `confirmPricing(orderLines: List<RequestedLine>): Set<Product>`. Order Number Provider has one too, since 2026-12-27: `nextOrderNumber(): OrderNumber`. Properties doesn't show them until this is built. Make sure that nothing
  drops it before then: saving Order Pricing's Properties, Change Type, copying, and syncing.
- `docs/user/12-domain-model.md` says which elements can have functions.

**Done when** Order Pricing's function shows under Show Behaviors, and is saved, copied, exported, and read back unchanged, following a
rename of Requested Line or Product.

## 19. The CLI's endpoint and its keys (D10, D45): built 2026-12-28, 14:51, and complimentary plans, 15:07

`domo-codeup check` and `generate` were waiting for this.

- **One endpoint for the CLI,** with a `dcu_` key: for a Domain, its CodeUp! artifact's contexts to generate, each as an
  `AssembledContext`, and its `DomainDocuments`. The CLI says which major of the format it reads. If the server can't answer in that one,
  it says plainly that the CLI needs an update.
- **It is the only one that returns a specification.** Piece 13's, for the browser, never does.
- **Every request checks, on the server:** the key, the member's current membership, the purchase of the add-on, and View access to the
  Domain and to every model that is read, with the same answer as piece 13 when one can't be opened.
- ⚠️ **Check the purchase, not only the plan.** `can(env, orgId, "codeup")` and `verifyToken` in `workers/api/lib/domo-tools-tokens.ts` both
  read plan features, which are true for every Pro organization. The purchase is in the subscription's `addons`.
- **Testing before it can be bought:** the add-on is "coming soon", so nobody has bought it. An organization on a complimentary Pro plan has it
  (Vaughn, 2026-12-28), which is how it is tested.
- **Keys:** the server can already mint `dcu_` keys (`TOKEN_PREFIX`). Offer them in Account › Tools, to those organizations only until release.
- **Never store or log what is returned,** and answer with `Cache-Control: no-store`. Limit how often it can be asked, as Code Dig imports are.

**Done when** a `dcu_` key gets Ordering's specification, equal to the sample except for its hashes, and each of these is refused: no key, a
`dcd_` key, a revoked key, a former member, Pro without the add-on, and a member who can't open one of the models.

**Decided, and as built:**

- **The request:** `GET /api/v1/codeup/domains/<domainId>?format=1`, with `Authorization: Bearer dcu_…`. `format` is the major that the CLI
  reads. The Domain's id is in the address of the artifact's page. The answer is never stored (`Cache-Control: no-store`).
- **The answer:** `{ formatVersion, domain: { id, name }, contexts, documents }`.
  - `contexts` has one entry for each context marked Generate: `{ context: { logicalId, name }, specification, readiness: { ready, items } }`.
    `specification` is `null` until the context's settings are chosen. Dismissed suggestions are left out.
  - A context that can't be read has `problem: { code, message }` instead of both, and the others are still answered. `documents` can be a
    `{ problem }` too. The codes are `unavailable`, `not-now`, and `no-context-map`.
- **A refusal** is `{ error, code }`, and `error` can be shown as it is:

  | Status | Codes |
  | --- | --- |
  | 400 | `FORMAT_MISSING` |
  | 401 | `TOKEN_MISSING`, `TOKEN_UNKNOWN`, `TOKEN_REVOKED` |
  | 403 | `TOKEN_WRONG_TOOL`, `TOKEN_NOT_A_MEMBER`, `TOKEN_NOT_ENTITLED`, `SUSPENDED` |
  | 404 | `DOMAIN_NOT_FOUND`, `NO_ARTIFACT` |
  | 409 | `CLI_TOO_OLD`, `CLI_TOO_NEW` |
  | 429 | `RATE_LIMITED`, with `Retry-After: 60` |
  | 503 | `TENANT_NOT_MIGRATED` |

- **At most 10 requests a minute for each person.**
- **View access to a Domain covers its models,** so someone who can't open them is refused at the Domain.
- **Keys** are made in Account › Tools, by choosing CodeUp! there. It is offered only to an organization that has the add-on.
- **Before it goes on sale,** the purchase is tested on dev with an organization that isn't complimentary (Vaughn, 2026-12-28). An existing
  subscriber can't add or remove the add-on yet, and that has to be built first.

## 20. Behaviors in EventStorming and Event Modeling (D56): built 2026-12-27, 18:18

Many users won't make a Domain Model, so what an element can do must be declared where they work.

- **Show Behaviors in Properties,** as in the Domain Model (pieces 9 and 18), for an Aggregate, a Domain Service, and once piece 11 is
  built, a Policy. Use the same table, rules, and `elementProperties.functions`. Don't make a second kind of function.
- **It is one element,** so its functions are the same in every model that has it, as its Fields are. Check that they travel by sync in each
  direction, and that a model that doesn't show them never drops them.
- **Types** are chosen from what that model's Fields can already use.
- **An Aggregate's Commands are not functions** (D52). In these models the Commands are right beside it, so say so where it is empty: "Its Commands are
  already its behavior. Add a function only for something else that it can do."
- **Not in** Domain Storytelling or Flow Architecture, until Threads can come from those.
- `docs/user/` needs it for both editors.

**Done when** Order Pricing's function can be made in an Event Model with no Domain Model, is the same in an EventStorming and a Domain
Model that have Order Pricing, and survives an edit to its Properties in each.

**As built:**

- Functions go one way: from EventStorming or an Event Model, to the Context Map, to the Domain Model, where the user reviews them.
  Nothing comes back from the Domain Model to the first two, so the models can differ.
- An Entity or a Value Object in EventStorming doesn't show functions, and keeps any that it has.
- In an Event Model, a type that isn't drawn there, such as `Product`, is only a name. What it holds isn't known without a Domain Model.

## 21. Auto-fill (D60): built 2026-12-29, 22:24, and what each Field is needed for, 23:17 and 23:41

**As built,** where it decides something that the items leave open, or adds to them:

- **The mark** is a sparkle and a light teal row (Vaughn, 2026-12-29). The element has a sparkle too, until each Field that was added is accepted, changed, or deleted.
- **It is off for new models too.**
- **A Field knows its sources and what was filled in** (`ElementField.autoFill`). Any difference, made in any way, makes it the user's. The element remembers each source that was handled (`elementProperties.filledFrom`), so what was deleted stays deleted.
- **An Aggregate's Field that no Command carries is marked Derived,** with its Event's origin if it has one.
- **A Field goes away when its arrow does,** and comes back with it, until it is accepted or changed.
- **Only the editor of the person who made the change adds Fields,** in the same undo step. An element that someone else is editing waits.
- **What is available isn't all needed, and it says so** (Vaughn, 2026-12-29). **Used by** an element is a fact. **May be needed** means that a scenario has the same value before and in its Command, which is a hint. **Not used yet** means that nothing points to it. Readiness needs only the used ones. **Delete unused** deletes the last kind.
- **On Ordering as it was,** it offered 10 Fields, and none was needed for readiness.
- **The Commands that an Aggregate handles** are listed whether or not Auto-fill is on.
- The code is in `components/shared/model/auto-fill.ts` and `use-auto-fill.ts`.


Read "Auto-fill" in the plan: it has what is filled in, and from what. In EventStorming and Event Modeling.

- **A setting of the model,** shared by everyone who edits it, and off for every model that exists. Turning it on first shows what it would add.
  Turning it off adds nothing more and removes nothing.
- **It only adds.** It never changes, reorders, or removes what a person wrote. A Field that is there already, by name and ignoring case, isn't added.
- **What was deleted stays deleted,** so remember it by its source, and not by its name. There is a way to bring it back.
- **Edited means the user's.** Until then, a Field that it added follows its source: a new name, a new type, or its removal.
- **What it added looks different** until it is accepted or edited. How is for Vaughn to choose.
- **Each Field is mapped from its source,** so the completeness check has nothing to say about it.
- **It can be undone in one step,** and two people editing at once must not both add the same Field.
- **Behaviors:** list the Commands that an Aggregate handles above its functions, read-only, each opening its Command. Store nothing.
- **A status is suggested,** and never added, for an Aggregate with several Events and no Field with the Status Trait.
- Build on what the completeness check has for carrying a Field to a neighbor, mapping it, and undoing that (`event-modeling/model/completeness.ts`).
- **Never call it "derive"** in the UI or the docs: Derived is a Trait with another meaning.
- `docs/user/` needs it for both editors.

**Done when,** on a copy of Ordering's Event Model with the Order's and the Order Status View's Fields removed, turning it on gives the Order the 12
Fields that its Events report, and maps every one of the View's that an Event has; a deleted one doesn't come back; an edited one no longer follows its
source; and turning it on again changes nothing.

## 22. Enrichment means not necessarily mapped further (D62): built 2026-12-27, 21:48

- **No "Nothing maps from…" for a Field with the Enrichment Trait.** In `event-modeling/model/completeness.ts`, the condition for `no-destination`
  exempts only Functional.
- **It still needs a source,** unless it is also Derived or Functional. That doesn't change.
- **Its meaning,** in `TRAIT_INFO` and `docs/user/04-editor-basics.md`, says "not required" now, which reads as Optional. Suggested: "Useful to whatever
  receives it, and not necessarily mapped any further."
- A warning already dismissed on such a Field stays dismissed if the Trait is removed later.

**Done when** Reserve Stock's `orderLines`, in Ordering's Event Model, has a warning without the Trait and none with it; and
an Enrichment Field with no source is still an error.

## 23. The trial results, in the CodeUp! chapter

`docs/marketing/CODEUP-LOW-COST-SOLUTION-PROVIDER.md` in DomoCodeUp has the results of four trial runs with Claude Code (2026-12-28): one context, from
its models to passing tests, for $1.05 to $1.24 in 2 minutes to 2 minutes 23 seconds. Vaughn wants this in the user docs, in `docs/user/24-codeup.md`.
It has a table of the four runs, which is a good summary to include.

- **A section of its own,** such as "What it costs to have Claude Code write the rest": the result, why it costs so little, and that Claude Code's questions
  improve the models.
- **Write it for users,** in the chapter's own style. Leave out how the trial was set up, beyond what a reader needs to trust the figures.
- **Keep its limits beside the figures:** four runs, one context of modest size, the date, the model, and that it is only the AI's cost. Claim no savings
  over other ways of working, since none were measured.
- **Generating is still "coming soon",** and the chapter says so. This describes a trial of ours, not something that a reader can do yet.
- When there are more trials, that document changes first, and then the chapter.

**Done when** the chapter has the section, and its figures and limits match that document's.

## 24. An Event with no contract, in the readiness report: built 2026-12-29, 17:58, and its button colors and wording, 18:42

**As built,** where it decides something that the items leave open, or differs from them:

- **`id`, `namespace`, and `occurredOn` are compared too.** The generator needs them in the Event: with `namespace` removed from Order Canceled, it stops. The text below said otherwise, and is corrected.
- **A contract's Field named `type` or `version`** is a mismatch, since every published Event has those already and the generator refuses them. A Fix leaves such a Field of the Event out.
- **One in the contract and many in the Event,** or the reverse, is a mismatch, at every level.
- **No Fix that leaves a new problem.** The report checks the language with the Fix made. If something new is wrong, such as a type whose contract is Deprecated, the item says so and has no Fix.
- **A Published contract's users** get a new Draft only when this context's Events use them. Another context's contract keeps the version that it names.
- **A contract that is Deprecated** and has nothing after it is a suggestion with no Fix, or needed when another context receives the Event. What comes next is the team's to decide.
- **Its Fix says** when the contract would require a Field that is Optional in the model, and, for a Draft, which Fields it removes, adds, and changes.
- **An Event only in the model with the Threads** (D57) has its Fields read from there, so it has a Fix too.
- **Names aren't compared.** An Event that was renamed keeps its contract, matched by `logicalId`, under the contract's own name.
- **Checked with the generator:** it accepts the fixture's Ordering, with all 15 Threads, after the `OrderLine` Fix, and again after each missing contract is added.
- Vaughn checked it on the live Ordering with a new Event: the suggestion, its Fix, and the mismatch after a Field was renamed. The last check below, with a `dcu_` key, is still to do.

Before the sync of 2026-12-29, Ordering's `OrderRejected` and `PaymentRecorded` had no contract in its Published Language, and nothing said so. `assemble.ts` makes a `no-contract` item only
when another context receives the Event, and that item has no Fix. The generator then makes the Event, and keeps it inside the context.

**Flag every Event of the context that has no contract** (Vaughn, 2026-12-29):

- **Another context receives it:** needed, as now.
- **None does:** a suggestion, since an Event can be meant to stay inside its context. It holds up no Thread. Suggested words: "Order Rejected has no contract in
  Ordering Published Language, so it stays inside Ordering. Add one if other contexts should be able to receive it."
- **One item for each Event,** so that each can be dismissed by itself. Dismissing it means that this Event stays inside. It is remembered by the Event's `logicalId`, so a
  rename doesn't bring it back.
- **When no Published Language is selected,** make one item for the context, not one for each Event: choose one, or start one. It is needed only if another context
  receives one of its Events.

**Give both a Fix that makes the contract,** with piece 15's sync:

- **It adds a Draft, made from the Event's Fields,** and one for each contract that those refer to and that isn't there. `OrderRejected` needs `PriceDifference`. It never
  publishes, and never changes a contract that exists.
- **It shows what it will add first:** each contract, with its Fields. Someone may not want all of them outside the context, such as `buyerId`. They can remove one from the
  Draft before publishing it.
- **When a Field can't be written in a contract,** there is no Fix. The item says which Field, and opens the Event.
- **The contract keeps the Event's `logicalId`,** so the two are matched by it from then on.
- **It needs Edit access to the Published Language.** Undo removes what the Fix added, unless someone has changed or published it since.
- **Fix all** includes the needed ones only. A suggestion's Fix would send an Event outside its context, so each is chosen by itself.
- **Afterward,** the new Drafts join the reminder about Drafts.

- **A contract whose versions are all Removed** counts as none. The Fix adds a new Draft version to it, not a second contract of the same name.

**Compare each contract with its Event, Field by Field** (Vaughn, 2026-12-29). The report doesn't do this now, so it can say that a Thread is ready when CodeUp! then refuses to generate it. After the wrong
sync in piece 15, it said "Correct the contract of OrderPlaced: Product uses Money, which isn't in the Published Language." `Money` is there, and Deprecated. Making it available again
makes the report say that all is ready, and then the generator stops: "OrderPlaced.orderLines's contract, OrderLine, has id, and OrderedLine does not."

- **Use the generator's rule** (`src/generator/typescript/contracts.ts` in `DomoCodeUp`, `surveyed`). Every Field of the contract, `id`, `namespace`, and `occurredOn` included, has a Field of the
  same name in the Event. Where the contract has a plain type, the Event's Field is a primitive or an Enum. (That was incomplete: which plain type matters too. See piece 28.) Where it uses another contract, the same is true of that one's Fields and the type's.
- **It is needed,** for each Thread that uses the Event.
- **A Field that the Event has and the contract doesn't is fine.** A contract may say less than its Event. Sync offers to add it, and the report says nothing.
- **Compare before looking for what a contract uses,** so that the cause is reported and not its result. For the case above: "OrderLine 2.0.0 doesn't match Ordered Line, which Order Placed carries. It has id,
  product, and backOrdered, which Ordered Line doesn't."
- **When the contract is a Draft,** the Fix gives it the Fields of the type that the Event carries, showing them first. **When it is Published,** the Fix adds a new Draft version of it, and of each contract that
  names its exact version. The other way to correct it is in the model, so the item opens both.
- **A contract that is there and Deprecated** is called Deprecated, not missing.

**To check first:** a Fix changes models today, through `ModelEdit`, and a Published Language isn't a model. Sync reads a Domain Model or a Context Map. An Event that is
only in the model with the Threads (D57) needs its Fields read from there, or has no Fix yet.

**Not part of this: a contract's Scope.** Public or Private is recorded, but the specification doesn't carry it, so the generated code publishes any Event that has a contract.
Until it does, an Event that stays inside its context is one with no contract, and its suggestion dismissed.

`docs/user/24-codeup.md` needs it.

**Done when,** with the `published-language.json` fixture, which is from before that sync:

- Ordering's report suggests a contract for Order Rejected and for Payment Recorded, and each can be dismissed and restored.
- The Fix for Order Rejected adds Drafts of it and of Price Difference, the next check no longer asks for it, the specification has its contract, and Undo takes both Drafts back.
- With Order Placed's contract removed, it is needed, and its Fix adds it.
- With `OrderLine` 2.0.0 given the Entity's Fields, and `Product` added, the report names `OrderLine`, not `Money`, with `Money` Deprecated or Published. Its Fix restores the five Fields, and all 15 Threads are ready.

The live Ordering now has Drafts of the two Events, so it no longer shows the suggestions. To see them there, delete `OrderRejected` and `PaymentRecorded` first.

**Afterward, check the whole path again** with the live Ordering: sync it, read the report, and run `domo-codeup check` and `generate` with a `dcu_` key. All three should agree about what is ready.

## 25. Fixes for a scenario's values, and for a Field that the two models disagree about: built 2026-12-31, 11:23, and empty text in quotation marks, 12:14

**As built,** where it decides something that the items leave open, or adds to them:

- **Defaults have the same Fixes as examples,** in every model that has the same text.
- **Empty text in quotation marks,** `""`, means nothing too, when the Field can't hold text (Vaughn, 2026-12-31). It is cleared, and never written as `{"id":""}`. A Fix never writes what the report would then report.
- **A Field with the ID Trait isn't made Optional** when its value is cleared. Any other gets it in the Threads' model, or in the Domain Model when it is only there.
- **"Use the Given of…" is offered for a View's scenario too,** from the same model, and each different Given once.
- **A Mapped From counts as saying where a value comes from.** It agrees with the Domain Model when what it leads to, however far back, has the same kind of origin.
- **The name of another service or context that is in only one model** is no disagreement. Two different names are.
- **When the Threads' model says nothing** and the Domain Model has an origin, it is needed, as below, though since piece 26 the specification has the Domain Model's.
- **Choosing the Domain Model's origin removes the Mapped From** in the Threads' model.
- **A default that can't be read in the Threads' model** isn't offered as a choice.
- The rule for later items is in `findings.ts`, where they are added.

**Checked on the sample Ordering** (`scenario-fixes.test.ts`): all four items under "Done when" are so.

**When the report knows what is wrong and what would put it right, it offers to do it** (Vaughn, 2026-12-29). These all came from one new Thread, "Cancel Order for Payment
Declined", split from "Cancel Order". It took several rounds to get right. Each item below was either "Open it" with no Fix, or wasn't reported at all.

**Reported now, with no Fix.** Each is still needed, and gets one:

| What is wrong | The Fix |
| --- | --- |
| A scenario's Given has an Event of another context, such as Billing's `PaymentDeclined` | Take it out. When other scenarios of the same Command have a Given, offer each one's too: "Use the Given of Cancels an order" |
| A plain value for a type with one Field, such as `01a2b807-…` for `OrderId` | Write it with its Field: `{"value":"01a2b807-…"}`. Only when the result is a valid value |
| `null`, `(null)`, `(empty)`, or `(none)` as the example or the default of a Field that can't hold it as text | Clear it. When the Field isn't Optional in either model, make it Optional too, and say so |

- **The first needs better words.** The arrow from `PaymentDeclined` to its listener is right, so "Use only this context's own elements" reads as if the arrow were wrong. Suggested: "Payment Declined Cancels Order
  begins with Payment Declined, which is Billing's. A scenario begins with what has already happened in Ordering, such as Order Placed. The arrow to Payment Declined Listener already shows what
  sets it off."
- **Text is left alone.** `(empty)` in a `string` or an `Id` may be meant, so it isn't reported there. `OrderCanceled`'s `buyerId` had it.

**Not reported now, and Ordering was called ready:**

- **A value whose only Field is blank,** such as `{"id":""}` for `Buyer`, as an example or a default. It is a Buyer with an empty id, not "no Buyer". The generated handler compared it with the
  Order's buyer and refused the cancellation. Make it a suggestion, since it can be meant: "Buyer is written with an empty id, which isn't the same as no Buyer. Clear it if there is none." The Fix clears
  it, and makes the Field Optional when neither model has that. Only when every Field in the value is blank text.
- **A Field that the two models disagree about.** `CancelOrder`'s `buyer` came from the session and was Optional in the Domain Model, and was neither in the Event Model. `elements.ts` joins the traits, but takes the
  origin from the Threads' model alone, so the session was lost without a word. The generated `cancelOrder` then took whatever buyer its caller named. Like `types-differ`, this is
  needed, with two choices: as the Domain Model has it, or as the Threads' model has it. Report it when:
  - the Domain Model says where the value comes from (its origin), and the other model says something else or nothing; or
  - both have a default, and the two are different values. Compare them as values, so `{"id":""}` and `{"id": ""}` are the same.
- **A Command's Field that is mapped from a Screen's Field with the origin Session agrees with Session in the Domain Model** (D65). Don't report it.
- **Don't report an origin that only the Threads' model has.** That is usual: Ordering has three, `Order`'s `orderId` and `status`, and `BackOrderFillRecorded`'s `backOrderedLines`. Don't report Optional in only one of
  them either; it counts as Optional, as now.

**As for every Fix:** it shows what it will change, needs Edit access to each model that it names, changes every copy of the element, and can be undone. **Fix all** includes only those with one answer.

**The wider rule, for later items too:** when a new needed item is added with "Open it", say in its code why there is no Fix.

`docs/user/24-codeup.md` needs it.

**Done when,** with a copy of Ordering:

- The Thread as it was first made is reported once for each cause, and choosing the Fixes, with "Use the Given of Cancels an order", makes all 16 Threads ready.
- With `{"id":""}` as the scenario's `buyer`, there is one suggestion, and its Fix clears it.
- With the session removed from `CancelOrder`'s `buyer` in the Event Model only, there is one needed item, and choosing the Domain Model's puts it back.
- Ordering as it is now, with the scenario's `buyer` blank, has none of these.

## 26. Where a Field comes from: one question, and Traits that follow (D63, D65): built 2026-12-30, 08:45

**As built,** where it decides something that the items leave open, or adds to them:

- **The question is in the Mapped From cell.** An answer that is another element can also add the Field to it: "OrderCheckout, which doesn't have it yet". Loaded and External ask where, or which.
- **The likely answer** comes from names, types, and arrows. A Screen's Field is taken as entered, and is only asked about when it looks like a person.
- **A Trait that follows is teal, with a sparkle,** as in piece 21. Unticking it keeps it off.
- **Traits follow only once someone says so,** under Auto-fill, which lists each change with a checkbox. A model that had Auto-fill on already is asked again.
- **An Aggregate's Optional doesn't follow.** It can mean that the state doesn't have the value yet, and an Event is reported when it does.
- **A View's Field is Optional too** when it isn't from the Event that comes first in Thread order. In EventStorming, nothing says which is first, so none is.
- **An Event's own `id`, `namespace`, and `occurredOn`** have their Traits and origins by rule. They aren't stored, and the specification has them.
- **When a Field is mapped in the Threads,** a Derived or an origin that the Domain Model still has for it is left out of the specification.
- **In the report, the question is for Event Models only.** EventStorming has no completeness check there until piece 17, so it asks in its editor.
- **Who is signed in:** the report suggests saying so, for a Screen's Field that looks like a person and that a Command takes. It is needed when two Screens disagree, and when a Message Listener or a Policy issues the
  Command, and its Field is neither Optional nor mapped from it.
- The code is in `components/shared/model/field-origins.ts` and `follow-traits.ts`.

**Checked on the sample Ordering, with every Trait and origin removed** (`origins.test.ts`): the first two items under "Done when" are so, and the same Threads are ready. Two Optionals have to be set by a person, since nothing leads to them: Stock
Reserved's `backOrderedLines`, and the Order Status Screen's `reason`. **Not checked yet:** the third item, comparing what `domo-codeup generate` writes before and after.

Read "Traits and origins" in the plan: it has the answers, what each is kept as, and which Traits follow. In EventStorming, Event Modeling, and the readiness report.

**The question is in the editor, and the report has what was missed:**

- **In the editor,** a Field that has a name and a type, and that nothing leads to, asks "Where does this come from?" beside it. The answers are a set list, in the plan's words, with only those that fit the element. When
  one answer is likely, it is first.
- **In the readiness report,** each one still unanswered is an item, with the same answers as its choices. Use one list for both.
- **The answers are kept as they are now:** Mapped From, or an origin with Derived. Nothing new is stored for them, and models that exist mean what they meant.
- **It isn't asked when the answer is known:** by rule, from Mapped From, or from the same element in the other model.
- **Session is offered on a Screen only.** A Message Listener, a Policy, and a Command that only those issue are never offered it. A Command that has it already keeps it.

**Traits follow (the plan has which):**

- **They follow the source, like an auto-filled Field in piece 21:** a change at the source goes all the way along. One that a person set or cleared is theirs, and stops following.
- **An element that is in both models is answered once,** and both have it.
- **Traits set this way look different from those that a person set.** How is for Vaughn to choose. The full list of Traits stays, for whoever wants it, out of the way.
- **For a model that exists, show what would change first,** as in piece 21. Nothing changes until someone accepts it.

**The report has to agree with the generator.** CodeUp! refuses a Command's Field that comes from the session on one Screen and is entered by a person on another: "CancelOrder.buyer comes partly from the session and
partly from what a person enters, which can't be generated yet." Make that needed too, for each Thread that uses the Command.

`docs/user/04-editor-basics.md`, and both editors' chapters, need it.

**Done when,** on a copy of Ordering's Event Model with every Trait and origin removed:

- Only the Fields that nothing leads to ask the question, and each likely answer is first.
- With those answered, Cancel Order's `buyer` is mapped from the Order Status Screen and is Optional, since Payment Declined Listener has no buyer. Nobody set either Trait.
- `domo-codeup generate` gives the same code as before, except in comments. Any other difference is explained, or is a fault.

## 27. Example data that fills itself in (D64): built 2026-12-31, 09:58

**As built,** where it decides something that the items leave open, or adds to them:

- **When the model's other scenarios have different values,** the most common one is used.
- **An identity that no mapping leads to** is matched by its name in the same scenario.
- **A first example** is made from the Field's name and type: `order-1`, `Example sku`, `1`, or an Enum's first name. Screens have no example values, and a Mockup's text isn't used.
- **A calculated Optional isn't left as None without a word.** It is one that only the user knows, until someone chooses None.
- **A filled-in calculated value is cleared** when what it was worked out from changes, unless another scenario has all the same values.
- **A value that nobody marked,** as in every model that exists, follows a change only where it had the same value as its source.
- **Whose Event it is** comes from the Subdomain of the Threads where something causes it. Without Subdomains, every Event is offered.
- **"A different one" is only for that scenario,** so it isn't offered to the others.
- **A Thread that someone else has open** is left out when a change is made in the other scenarios. One Undo takes the whole Save back.
- **The mark is `filled`,** beside an item's `values`, which are kept as they were.
- The code is in `components/shared/model/example-data.ts` and `example-values.ts`, and `components/event-modeling/model/scenario-examples.ts`.

**Checked on the sample Ordering** (`example-data.test.ts`), which has 34 scenarios: with every value removed, 36 of 401 are typed again, and each scenario means the same. The cancellation for a declined payment is made as "Done when" says, and nothing is needed.

Read "Example data" in the plan: it has where a value comes from, in order, and what is never made up. In Event Modeling now, and in EventStorming with piece 17.

- **Choosing an element for Given, When, or Then fills in all of its values.** The user changes only what the scenario is about.
- **Changing a value changes every one that comes from it,** in this scenario. Then ask once whether to change it in the model's other scenarios, saying how many.
- **Follow Mapped From in both directions,** and through elements that aren't in the scenario. The first value typed anywhere is enough.
- **Mark what was filled in,** as piece 21 does. What a person typed is theirs. Store the values with that mark, so that the assembler and the CLI read them as they do now.
- **What only the user knows says so:** "Only you know this one: total." Never fill in a value that is Decided, Calculated, or External, except from a scenario whose other values are the same.
- **Nobody types JSON.** A value with Fields of its own shows a box for each, and a List has rows. Stored values stay as they are, and one that can't be read is shown as text to correct.
- **An Optional Field has "None",** which is not the same as an empty text. A Field that isn't Optional never has it.
- **What the framework fills in isn't shown:** an Event's own `id`, `namespace`, and `occurredOn`.
- **"A different one"** beside an identity gives another value of the same kind, such as `buyer-2`, for a scenario like "Refuses someone else's order".
- **Given is filled in too:** from another scenario of the same Command, or else from the Events that have to come before it, by their Threads. It is only ever this context's Events, so an
  Event of another context, such as Payment Declined, isn't offered.
- **A value that no longer fits** its Field, after a change of type, is filled in again if it was filled in, and marked if a person typed it.

`docs/user/` needs it, in the chapter for each editor that has scenarios.

**Done when,** on a copy of Ordering's Event Model:

- With the scenario "Payment Declined Cancels Order" removed, someone can make it again by choosing Cancel Order and Order Canceled, choosing None for the buyer if it isn't already, and typing the reason. Nothing
  else is typed, and all 16 Threads are ready.
- With every example value removed, and only those that the user alone knows typed again, each scenario means the same as it did.
- Changing `buyer-1` in one place changes it wherever it came from there, and "Refuses someone else's order" still has two buyers.
- Opening and saving a model that exists changes none of its values.

## 28. The report and the generator agree, and stay in agreement: built 2026-12-30, 06:08, and its suggestions, 06:52 and 07:28

**As built,** where it decides something that the items leave open, or adds to them:

- **The report agrees with all 27 cases** (`contract-cases.test.ts`, with the file copied to the fixtures). `problems.ts` was copied again.
- **What needs one of itself is said once for each loop,** with the Fields that go around: "The contract Group 1.0.0 needs exactly one Item 1.0.0 (item), which needs exactly one Group 1.0.0 (group), and so on without end, so it could never be written." A type that no Thread uses is only a suggestion.
- **Such a version can't be published or Deprecated,** in the editor and on the server. It can be Removed, since then it is never written.
- **A Fix doesn't make one either.** Where a type has an Optional one of itself, the report says that a contract can't say Optional.
- **A Fix for contracts that use themselves or each other at an exact version** has the new versions name each other. A version that names itself exactly isn't renumbered to 1.0.0 as it is published.
- **When contracts use each other and one has an error,** each Event that uses either waits for it. Before, the second could be ready.
- **An Event in the wrong context's Thread** (Vaughn, 2026-12-30). When an Event has a contract in this context's Published Language, and is only in another context's Thread with nothing leading to it, the report suggests moving it, changing the Thread's Subdomain, or removing the schema contract. It doesn't when the other context has the same Published Language.
- **The Readiness column says Ready + Suggestion, or Ready + Suggestions** (Vaughn, 2026-12-30), for those that weren't dismissed.
- The code is in `components/shared/model/endless.ts` and `components/codeup/assembler/contracts.ts`.

Found while checking piece 24, on 2026-12-29. **The readiness report can say that a context is ready when CodeUp! can't generate it.** Both follow the same rules, but the rules are written twice, and nothing held the two
together. This closes the gaps that are known, and makes a test fail when there is another.

**The cases are shared.** `samples/contract-cases.json` in `DomoCodeUp` has 27 small contexts, each with the types, Events, and contracts that it needs, and what to expect: `"ready"`, or the words that have to be in
what is needed. The generator passes all of them.

- **Copy it to the fixtures,** as `ordering.specification.json` is, and test each one: with `"ready"`, the report has nothing needed; otherwise, one needed item has all of the words. `tests/generator/contractCases.ts` shows how a case is
  read. `made.ts` can make each one, and needs a way to say Optional.
- **Change it in `DomoCodeUp` first, then here.** A new rule on either side starts as a case, so that the other side's test fails until it has the rule too.
- **Copy `problems.ts` again.** It has a new check, for what needs one of itself.

**Today the report agrees on 17.** These are the other ten:

| Case | The report now | What it should do |
| --- | --- | --- |
| A plain type that is too small, would lose part of a number, or is of another kind (six cases, with a List, an Enum, and one inside another contract) | Ready | Needed, with piece 24's Fix |
| Two contracts, each with a List of the other | **The whole report fails.** `inPublishingOrder` in `contracts.ts` goes around forever | Ready |
| A contract that needs one of itself | Ready | Needed |
| A type that needs one of itself, whether or not its contract says so, and two types that each need the other | Ready | Needed |

**Plain types:**

- **The contract's type has to hold every value of the Event's.** The same type does, and so does a larger number, such as `long` for an `int`. An `Id`, an Enum, a `char`, and a `timestamp` can be a `string`. The whole list is `HOLDS`
  in the generator's `contracts.ts`. Use the same one.
- **It happens when a Field's type changes in the Domo model after its contract was published.** Sync offers the new version, if someone thinks to run it. The report should say so without being asked.
- **Say it as the others are said:** "Order Placed 2.0.0 doesn't match its Domain Event. Its totalInCents is string, and in the Event it is long."
- **The Fix is the one there is:** the Draft gets the Event's type, or a Published version gets a new Draft beside it. The other way is to open the Event.

**What needs one of itself:**

- **It could never be made,** since each one needs another inside it, without end. A List of itself is fine, and so is an Optional one in a type. A contract has no way to say Optional, so there only a List is.
- **In a type,** the item is needed, for each Thread that uses it. It opens the type, and says the two ways out: make the Field Optional, or a List. There is no Fix, since only the user knows which is meant.
- **In a contract,** the same, and **don't let such a version be published.** Say why, in the Published Language editor, beside the other reasons that a version can't be. A Draft can be saved that way.
- **Check whatever else follows contracts from one to the next,** such as the list of Drafts to publish first (`sync/references.ts`), for the loop that `inPublishingOrder` has.

**Not needed here:** two versions of one contract, used by two Events. That is allowed, and the generator now writes both.

**When the two still disagree,** `domo-codeup check` and `generate` both say so: the report says ready, CodeUp! can't generate it, here is what it found, and it is a gap in CodeUp!, not something that the person missed. If anyone sees that,
there is a case missing from the file.

`docs/user/24-codeup.md` needs it: under "A contract doesn't match its Event", and for a type that needs one of itself. `docs/user/19-published-language.md` needs what can't be published.

**Done when:**

- The report agrees with all 27 cases.
- On a copy of the live Ordering, with `totalInCents` as `string` in the contract of Order Placed 2.0.0, which is Published, the report has one needed item, its Fix adds Order Placed 3.0.0 as a Draft with `long`, all 16 Threads are ready,
  and Undo takes it back. (Changing the Event's Field instead brings other items too, since the Order and the View no longer match it.)
- A contract that needs one of itself can't be published, and one with a List of itself can.

## 29. Mapped From fills in a new Field, and All from source: built 2026-12-31, 13:17

**As built,** where it decides something that the items leave open, or adds to them:

- **Only a Field's first source fills anything in.** With a source already there, adding another changes only the mapping, even when the description is empty.
- **When the Field chosen is only a part of this one,** the description is left empty too, since it describes the part.
- **One, List, or Set** is kept where it was already chosen, though the type's name was empty.
- **In All from source,** a Field that is there with no type is mapped, and gets the type. One that is made from the source's separate Fields counts those as "Already mapped".
- **With several upstream elements, or none,** no source is chosen until the user chooses one.
- The code is in `components/shared/model/field-from-source.ts` and `components/shared/modals/all-from-source-dialog.tsx`.

Both are from Vaughn, 2026-12-31.

### One Field

**Mapped From is a shortcut to declaring the whole Field.** When someone chooses it before the name and type, the Field gets the name and type of the one that it is mapped from. Today it gets only the mapping, and the
name and type are left empty. It is in the shared Fields table (`components/shared/modals/element-fields-table.tsx`, `pickSource`), so every model that has the table gets it.

- **Only what is empty is filled in.** With a name and no type, it gets the type, and the other way around. What is there already never changes, and neither does anything when a source is added, replaced, or removed later.
- **The type is all that the type box shows:** its name, its link to an element, and One, List, or Set. A type that this model has stays linked. One that is only in the Domain Model is its name, as text.
- **The description comes too,** if there is none, as it does with Auto-fill and **Map ↓**.
- **The default doesn't, and Traits are left to piece 26:** they follow the source where that is turned on, and otherwise none is set. Don't copy them as if the person had set them.
- **A Field inside another** gives its own name, so `Order.total.currency` gives `currency`. **When that is only `id`,** the name of what holds it comes first, so `Order.buyer.id` gives `buyerId`. An `id` that isn't inside another stays `id`.
- **When the name is taken,** fill it in anyway. The table already says "Another field has this name", and the user changes it.
- **When the Field chosen is only a part of this one,** such as `buyerId` for a Field that has the type Buyer and no name, leave the name empty. The same goes for **Separate fields…**.
- **Fill it in before working out the mapping,** since `mappingTo` and `mappingAsPart` compare the two types. With the same type on both sides, the whole Field is mapped, and "Field by field" doesn't open.
- **It is the user's Field,** with no sparkle. It doesn't follow a later change to the source's name or type.

### All from source…

**A button, `All from source…`, takes every Field of another element, each with its mapping.** It is below the Fields table, and isn't there when the model is read-only. It is disabled when no other element has Fields.

- **It opens a dialog that confirms.** The source is chosen at the top, from the same list as Mapped From, with **Upstream** first. When only one element is upstream, it is chosen already.
- **Each Field has a checkbox, and all are checked.** Beside it are its name and type, and what will happen. The user unchecks what isn't wanted. Choosing another source starts again, with all checked.
- **Apply** adds the checked ones at the end of the table, in the source's order, each filled in and mapped as for one Field, above. It is disabled when none is checked.
- **Cancel, Escape, and a click outside close it, and change nothing.** They close only this dialog. The Properties dialog stays open, with whatever was being edited. Test that, since one dialog is open over another.
- **Apply changes the table, and Save saves it,** as with any other edit there. The Properties dialog's own Cancel takes it all back.

**When this element has a Field of that name already,** ignoring case, it never adds a second one, and never changes the name or type of the one that is there:

| The Field that is there | In the dialog |
| --- | --- |
| Has the same type, and isn't mapped from this source | Checked: "Maps the one that you have". The source is added after any others |
| Is mapped from this source, whatever its name | No checkbox: "Already mapped" |
| Has another type | No checkbox: "You have one with another type: int". It is mapped in the table, where it can be done field by field |

**An Event's own `id`, `namespace`, and `occurredOn` aren't listed,** as with Auto-fill, since they are about the Event. One can still be chosen in Mapped From.

`docs/user/04-editor-basics.md` needs both, under Mapped From.

**Done when, for one Field:**

- On the empty row, choosing Place Order's `orderId` in Mapped From, and nothing else, makes a complete Field: `orderId`, with the same type, mapped from Place Order. It is the same after saving and opening it again.
- A `List` of an element of the same model comes as a List, still linked to that element.
- `Order.buyer.id` gives `buyerId`.
- A Field that has a name and a type keeps both, whatever is chosen, and the tests that the table has now still pass.

**Done when, for All from source…:**

- On an Event with no Fields, choosing the Command that leads to it and then Apply gives it every one of the Command's Fields, with its type and mapping, and nothing else is typed.
- One that was unchecked isn't added.
- Doing it again with the same source lists each one that was added as "Already mapped", and Apply is disabled if there are no others.
- With a second Command that has the same Fields, each Field has two sources, and none is there twice.
- Cancel, Escape, and a click outside each leave the table as it was, and the Properties dialog open.

## 30. Timer and End: where a background process starts and stops

Vaughn, 2026-12-31 (D66). Found with the first two Threads of Harborline's Event Model, "27a: Scenario Examples" and "27b: Scenario Examples", where Happening Segment Elapsed happens because time passed. **Nothing in a model can say that today.**
Its `time` is Derived (Clock), which says where a value comes from, and not what makes the Event happen. So the report says "Nothing leads to HappeningSegmentElapsed. Draw arrows from the Command that causes it", and an arrow from an
Automation doesn't satisfy it either.

Do Event Modeling first, then EventStorming.

### Timer

**A new kind of Automation, with a clock icon.** In Event Modeling it is one more of `AUTOMATION_KINDS`, with its tag, `Timer`, and its meaning: "Starts a Thread when time passes, such as every 15 minutes, or 24 hours after an Event."

- **A Timer always begins its Thread.** In its own Thread, nothing comes before it.
- **It says when, in words:** "every 15 minutes", "at the end of each business day", or "24 hours after Order Placed". It is one line in its Properties, and shows on its card. It is text only, and isn't read as a schedule.
- **With no arrow into it, it repeats. With one, it is a deadline:** the arrow is from an Event in another Thread, and says when its clock starts. "Unless it was paid" isn't said here: the Command that follows is refused, or ignored, by a rule.
- **It leads to an Event,** named for what happened, such as Payment Timed Out. Timer → Event is a suggested arrow, and so is Event → Timer. Timer → Command isn't, though it can be drawn like any other.
- **Its Fields are optional.** A deadline passes on what its Event needs, such as `orderId`. So an Event's Fields can be mapped from a Timer's, and a Timer's from an Event's (`MAPPING_SOURCES`). For "Where does this come from?" it is a `decider`.
- **In EventStorming,** which has no Automations, it is an element of its own, with the same icon, name, and Properties.
- **It isn't sent to the Context Map.** Other Automations go there as a Process/Saga, and a Timer isn't one. Its Event is sent, as now.

**The readiness report:**

- **A Timer causes an Event,** as a Command does, so `no-command` isn't given for one that a Timer leads to. The rule that an Automation has to issue a Command (`issues-nothing`) isn't for a Timer, and neither is `receives-nothing`.
- **Needed for a Timer:** when it happens, if that is empty; and an arrow to an Event, if there is none. If it leads straight to a Command, say to put an Event between them.
- **Better words when nothing leads to an Event:** "Nothing leads to Happening Segment Elapsed. Draw arrows from the Command that causes it, or add a Timer if it happens because time passes." When the Event has a Field with the origin Clock, other than `occurredOn`,
  offer a Fix too: add a Timer to its Thread, with its arrow. The user then says when. When there is no free cell for it, there is no Fix. It is still a choice, and never done by **Fix all,** since a Clock Field alone doesn't prove it.
- **CodeUp! can't generate a Timer yet,** so its Threads aren't ready. See "What can't be generated yet", below.

### End

**An element that says "the chain ends here", on purpose.** **Its titlebar is dark slate,** `#475569`, with a white icon and text (Vaughn, 2026-12-31): red would look like an error. A Timer's is lavender, as every Automation's is. **Its icon is a stop sign** (Vaughn, 2026-12-31), an octagon, and not UML's circle around a dot: other models have a circle for a Value Object, and a circle with a dot for an Entity. Use `OctagonMinus`, and not `OctagonX`, which an error message has, nor an error's red. It is for a process that only works in the background, where no View or Screen shows the result.

- **An arrow to it from an Event, or from a View that nothing shows,** says that what it has goes no further. The completeness check then doesn't say "Nothing maps from … yet" for any of its Fields, in the editor and in the report.
- **It has no Fields.** Data that goes somewhere isn't at an end: that is a View, a contract, or another service. So it isn't in Mapped From, **All from source…**, or the types. It can have a Purpose.
- **It is never required,** and nothing suggests adding one. Event → View → Screen needs none.
- **When it is no longer true,** because something maps from the Event, or an arrow leads from it to something else, suggest removing the End. The Fix removes it.
- **Each one is its own element.** They all have the name "End", so they must not be joined by name, when drawn or when pasted. `joinsByName` leaves out Specifications for the same reason.
- **Where it goes, in Event Modeling:** any lane but Specifications, since a cell holds one element, and the Actors cell of a Thread often has one already, as in 27b. An Event's and a View's menu has **End the chain here**, which puts it in the nearest free cell of
  the Thread, with its arrow. When none is free, it offers to add an Actors lane.
- **It isn't sent to the Context Map,** and the assembler leaves it out of the specification.

### Three fixes

- **A contract is a destination.** When an Event has a contract in the context's Published Language that isn't Deprecated, other contexts can receive it, so the report doesn't say that nothing maps from its Fields. In the editor, do the same if the Published Language is
  already at hand; otherwise it stays as it is, and can be dismissed.
- **A missing example from the clock is asked for.** In "A happening happens", Given and When have `time`, Then has none, and nothing says so: `asked` in `example-data.ts` leaves out a clock's Field that has no value. Ask for it. When the scenario has the value already, as here,
  fill it in when the scenario is opened, and mark it. It is saved only with Save. An Event's own `occurredOn` stays hidden.
- **What can't be generated yet is said (built 2026-12-31, 19:53, for all but a Timer).** CodeUp! can't generate a Processor, a Process Manager, a Saga, or a Timer yet, and the report doesn't mention it, so it would say "ready" and then `domo-codeup generate` would refuse. Make it needed, once for each element: "CodeUp! can't generate a Processor yet,
  so the Threads with HappeningsHandler have to wait. Nothing is wrong with the model." When a Processor receives only Events, add: "To follow an Event of this context, use a Policy. To receive another context's, use a Message Listener." Keep the kinds in one
  list, so that each can be taken out when `DomoCodeUp` can generate it. For a Timer, that is Phase 3b in the plan.

`docs/user/` needs it: both editors' chapters, and `24-codeup.md`.

**Done when,** on a copy of Harborline's Event Model:

- With a Timer, "every 15 minutes", leading to Happening Segment Elapsed, the report no longer says that nothing leads to it. Without the Timer, its Fix adds one.
- With an End after It Happened, nothing says that its Fields go nowhere, and with a View made from it, the report suggests removing the End. Without the End, its contract is enough.
- Opening "A happening happens" shows `time` in Then, filled in, and a new scenario with no `time` anywhere asks for it in Given.
- The report says that Happenings Handler is a Processor, which can't be generated yet.
- Two Ends in one model stay two elements, after a copy and paste and after a reload.
- Ordering's other 16 Threads are still ready, and a synced Context Map has neither a Timer nor an End.

## 32. Two things that the readiness report doesn't say, and empty text in a scenario

Found on 2026-12-31, when `OrderRejected` was joined to `OrderStatusView` in the live Ordering. The first two are gaps of the kind that piece 28 closes. (There is no piece 31. It was
to be a Message Listener in EventStorming, and Vaughn dropped it on 2027-01-01.)

### A View that an Event can't find

**An Event was joined to a View, and nothing said which View it is about.** Auto-fill added `priceDifferences` to the View. It didn't add `OrderRejected` to what `orderId`, the View's identity, is Mapped From. The report had
nothing to say, and the generator stopped with "OrderStatusView.orderId says nothing about where it comes from in OrderRejected, so the View can't be found."

- **It is needed,** for the Threads that have the View: "OrderStatusView can't tell which Order an OrderRejected is about. Map its orderId from OrderRejected too."
- **The Fix adds the mapping** when one Field of the Event fits: the same name, and the same type or the one that the identity's type holds, as the `Id` in `OrderId`. With none or several, it opens the View.
- **Auto-fill adds it too,** when the arrow is drawn, by the same rule. It is an addition to a Field that is there already, so the one undo takes back both.
- **An Event whose Field is Optional can't find the View either.** The generator stops for that too: see `keyIn` in its `infrastructure.ts`.

**Suggested, when an Event can be the first of its kind:** the View had other Fields that `OrderRejected` doesn't supply, and they were required, so a rejected order would never have been shown. When no other Event in the View comes before it,
say so: "A rejected order won't appear in OrderStatusView, since OrderRejected doesn't supply its buyer, orderNumber, total, and placedOn. Map them from it, or make them Optional." Whether one comes before isn't always known from the
model. Say it only where the Event comes from a Command that starts a new Aggregate, as `PlaceOrder` does.

### An Optional Field that its contract requires

`OrderStatusScreen.reason` is Optional, so `CancelOrder.reason` and `OrderCanceled.reason` followed it. The contract, Order Canceled 2.1.0, says `reason: string` with no default. **The generated code can then publish an Event without a Field that
its contract promises.**

- **It is a suggestion, not needed.** The code is generated either way, and the shared case "An Optional Field" stays as it is: `"ready"`.
- **Say both ways out:** "OrderCanceled.reason is Optional, and Order Canceled 2.1.0 requires it. Make it required in the model, or give it a default in the contract."
- **Don't say it when the contract's field has a default,** as `buyerId: string = ""` does. That is how a contract says Optional.
- **When the Trait followed another Field's** (D63), name where it starts, `OrderStatusScreen.reason`, and open that one. To change only the Event would leave the others as they are.

### Empty text in a scenario

**A scenario has no way to say that a text is empty.** "Refuses to cancel without a reason", in Cancel Order by Shopper, needs one. A value left blank isn't in the specification, so the generated test makes one up, `'reason-1'`, and then
expects it to be refused. Written as `""`, it becomes the two quotation marks.

- **`""` in a Field that holds text means an empty text.** The assembler gives it as `""` in the specification, and the generator already writes that as `''`. In `values.ts`, `readValue` returns a text just as it was typed.
- **Only when that is all there is.** Any other quotation marks are part of the text. In a Field that can't hold text, `""` still means nothing, as in piece 25.
- **The Specifications dialog offers it,** as "Empty text", beside None. Left blank, a Field that isn't Optional is still one that no one has given.
- **Suggested in the report:** when a scenario is rejected, and its Command has a required Field with no value, say so, since the test will make one up: "In "Refuses to cancel without a reason", CancelOrder's reason has no value. Give it one, or choose Empty text."

The live scenario has `""` already. `samples/ordering.specification.json` has what the assembler should give for it.

`docs/user/24-codeup.md` needs the first two, where it explains what the report says, and `docs/user/22-event-modeling.md` needs Empty text, beside None.

**Done when:**

- On a copy of the live Ordering without `OrderRejected` in what `orderId` is Mapped From, the report has one needed item, its Fix adds the mapping, the generator then runs, and Undo takes it back.
- Drawing the arrow from `OrderRejected` to a View that lacks the mapping adds it, with Auto-fill on.
- With `buyer` not mapped from `OrderRejected`, the suggestion names it, and with that mapped and the other three Optional, it is gone.
- With `OrderStatusScreen.reason` Optional, there is one suggestion, which names the Screen. With it required, there is none. `buyerId` brings none in either case.
- The live "Refuses to cancel without a reason" has `""` for `reason` in the specification, and its generated test passes `''`.
- The report still agrees with every shared case.

## 33. Saga / Process: one process, one element, in one context

Vaughn, 2027-01-01 (D67 to D71). `SAGA-DESIGN.md`, beside this file, has the whole design; this is Domo Modeler's part. **A process that runs across contexts is one Saga,** with a rule in each Thread: an Event comes in, and a Command goes out. Harborline's
`OrderSaga` has nine rules, in Ordering, Inventory, Billing, and Shipping. It runs in only one of them.

**It has two halves.** The first needs nothing from `DomoCodeUp`. The second waits until the specification format is settled there by a reference written by hand.

### First half: what a Saga / Process says about itself

For EventStorming's Saga / Process, and Event Modeling's Saga and Process Manager. All of it is the same for every copy, by `logicalId`:

- **Runs in:** one context. Every copy is that context's, whatever its Thread's Subdomain is. Suggest the one whose Aggregate most of its Commands go to: Ordering, for `OrderSaga`.
- **Its controlling Aggregate, and the Field that holds the progress:** Order, and `status`. Suggest the same Aggregate. Only one can be chosen. It can be left empty, for a process that no Aggregate follows, and it then says: "No Aggregate
  records this process's progress, so the Saga will keep its own."
- **Which values end the process:** Dispatched, Canceled, and Rejected. They are picked from the Field's Enum in the linked Domain Model when there is one, its type's own Enum Field included, as `OrderStatus.code` is a `Stage`. Otherwise they are typed.
- **No value is guessed** (D29). A suggestion is shown, and a person accepts it.

**Each copy also has words of its own,** for its rule: "When an order is placed, reserve stock". They are kept with that copy, and not by `logicalId`. In piece 14's lanes, the Policy's words go there, in place of a line in the shared Purpose.

**The Context Map** gets one Saga / Process, in the context that it runs in. With no **Runs in,** it is as it was. An arrow from `OrderPlaced` in Ordering to `ReserveStock` in Inventory still shows that the two are related.

### Second half: one kind, its rules, and the report

**Don't start this before `DomoCodeUp` has settled the format.** Until then, a Message Listener must stay one, since it is what can be generated.

- **In Event Modeling, Saga / Process takes the place of Message Listener, Process Manager, and Saga.** Those stored in a model still read, with no migration, and keep their names. Separate names stay separate Sagas. Processor stays, and its meaning
  is only to work through a to-do list (a View).
- **The Thread is what pairs an Event with its Command.** Today the assembler joins an Automation's copies into one `receives` and one `issues`, so which Event leads to which Command is lost. A Saga keeps its pairs: one rule for each
  Thread, with the copy's words, the Fields that it uses, and its condition if it has one.
- **A Saga's Fields are shared by all its rules, and a rule needs only its own.** `paymentId` comes from `PaymentCaptured`, for `RecordPayment`. Neither the completeness check nor the report may ask for it from `StockReserved`.
- **Auto-fill follows the same rule:** a Field that the Saga gets in one Thread isn't "needed" in another whose Command doesn't take it.

**The readiness report:**

- **Needed:** **Runs in,** when it is empty; the progress Field and the values that end the process, when a controlling Aggregate is named; and a rule with no Event or no Command.
- **A suggestion:** when two Sagas pass the same process along, as Harborline's nine listeners do, say that they can be one, by giving them one name. It is never needed, since nine with one rule each work too.
- **Saga, Process Manager, and Message Listener leave the list of what can't be generated** when `DomoCodeUp` can generate a Saga / Process, and not before. Processor and Timer stay on it.

`docs/user/` needs it: both editors' chapters, the Context Map's, and `24-codeup.md`.

**First half done when,** on copies of Harborline's models:

- With nine copies of `OrderSaga` in lanes of four Subdomains, a synced Context Map has one, in Ordering. Changing **Runs in** on any copy moves it, and one undo takes it back.
- Each of the nine copies keeps its own words, after a reload, and after the Saga is renamed.
- `status` offers the six values of `Stage`, and the three that are chosen are kept.
- A model with no Saga / Process, and the specification that Ordering gives, are the same as before.

**Second half done when:**

- Ordering's live Event Model, unchanged, is still ready, and the code generated from it follows the format that `DomoCodeUp` settled.
- With the nine named `OrderSaga`, the specification has one Saga with nine rules, each with its own Event and Command, and rules 3 and 5 both issue `CapturePayment`.
- An EventStorming with the same lanes gives the same Saga.
- Nothing asks for `paymentId` from `StockReserved`.
- A Saga / Process with no **Runs in** is needed once, and not once for each copy.
