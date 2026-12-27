# Brief for the Domo Modeler session

Ten pieces of work for CodeUp! in `Domo Modeler`. The decisions are in `CODEUP-PLAN.md`, beside this file; its
numbers are given here. **Pieces 1, 3, 4, 6, 8, 9, and 10 are built.** Piece 2 is next, when Vaughn says
to start Phase 1. Pieces 5 and 7 are independent, and can be done at any time.
Follow that repository's own `CLAUDE.md` and conventions.

Generating code, the assembler, and the readiness report are not part of this.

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

## 2. The CodeUp! artifact (D14, D15, D30)

Read "Where decisions are kept" in the plan: it has the levels, the records, the layout, and the badge.

- **One artifact per Domain,** in the dashboard, with its own record. It is not a model.
- **Nearest example:** `published_languages` and `published_language_sources`, a record owned by a Domain and a table of
  the models it draws from. For something that belongs to a Product or a Domain, see `external_tools`.
- **Product defaults:** target language, monolith or services, event sourced or stored state.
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

## 7. Change Type in the other editors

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

## 10. More than one Mapped From (D42): built 2026-12-26

**Checked in Ordering's Event Model:** all ten sources were suggested and added, with no errors, and the seven warnings are gone.

**Since then,** D44 replaced Capture On Reservation with listeners in Billing, so its row below is history.

**One thing to improve: "Could also come from" suggests two that are wrong,** and **Add all** would add them. It should not suggest
these, or should leave them out of Add all:

- Order's `buyer` from Cancel Order. That buyer is whoever asks to cancel, not who placed the order.
- Order Status View's `buyer` from Order Canceled. That is empty when Billing declines, and `buyer` decides who may see the View (D41).

In both, the source is Optional and the Field is not, so a source like that should not be suggested.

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
- To decide there: how it is stored. A model with one source must read back unchanged, and must not look changed when opened.
- **Deploy it before any model uses it,** for the same reason as piece 8.
- `docs/user/22-event-modeling.md` and `04-editor-basics.md` need it.

**Done when** the Fields above have all their sources in Ordering's Event Model, with no completeness error, and those seven
warnings are gone.
