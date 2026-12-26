# Brief for the Domo Modeler session

Six pieces of work for CodeUp! in `Domo Modeler`. The decisions are in `CODEUP-PLAN.md`, beside this file; its
numbers are given here. **Piece 1 is built.** Do pieces 3, 4, and 6 before piece 2: the reference is waiting for 3 and 4,
and 6 is a trap that people fall into now. They are otherwise independent. Follow that repository's own
`CLAUDE.md` and conventions.

Generating code, the assembler, and the readiness report are not part of this.

## 1. Enum, List, and Set (D27, D28): built 2026-12-26

**Enum,** a new Domain Model element.

- It has a name, the usual purpose and definition, and an ordered list of values. A value has a name and an optional
  description. Names are unique within it.
- Its box shows «enum», its name, and its values.
- A Field picks it as its type like any element, through `elementLogicalId`, so a rename follows
  (`components/shared/model/field-element-options.ts`, `DM_TYPE_KINDS`).
- To decide there: whether EventStorming and Event Modeling can pick an Enum from the Domain Model. Today a Field picks
  only elements of its own model, and the Order Status View needs `Stage`.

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

**To ask Vaughn:** which plans include it, and what others see.

**Done when** Ordering's artifact can select its Event Model, Domain Model, and Published Language, and the choices are
still there after a reload, for another member, and after a selected model is deleted.

## 3. Id as a Field type (D34)

- `Id` is offered by name with the types that every Field can use, such as `string` (`KNOWN_FIELD_TYPES` in
  `components/shared/model/element-fields.ts`).
- **Choosing it checks the ID Trait.** This holds for a List or Set of Ids too, and wherever a type can be chosen or typed.
- To decide there: whether the Trait can then be unchecked, and whether existing Fields of type `Id` gain it when read or
  only when edited. Reading should not make an unedited model look changed.
- The Published Language's grammar does not change. An Id goes there as `string`.

**Done when** a new Field given the type `Id` has the ID Trait without a second step, and saves and reads back that way.

## 4. Mapped From a Field inside another (D35)

Events are flat, but Commands and Aggregates hold Value Objects. So Order Placed's `buyerId` comes from the `id` inside the
Order's `buyer`. Today Mapped From names a whole Field, and `sameType` in `completeness.ts` reports the two types as an
error, so a flat Event cannot say where its values come from.

- Mapped From can name a Field within the source Field's type, such as `Order.buyer.id`, to any depth. It is stored by
  Field id at each step, so a rename follows.
- Completeness compares the types at the end of the path.
- To decide there: an Event Model names types such as `Buyer`, but the Value Object is in the Domain Model, so the path has
  to be found there. The Enum question in piece 1 is the same one.

**Done when** `buyerId: Id` maps from `Order.buyer.id` in an Event Model with no completeness error.

## 5. Published Language docs: flat and rich contracts (D35)

In `docs/user/19-published-language.md`, show the same Event designed both ways, side by side:

- **Flat:** the Event's own fields are scalars and strings, such as `buyerId` and `totalInCents`. A Message Listener, which
  adapts and maps, is easier to write.
- **Rich:** the Event holds data types that the consumer can navigate, such as `buyer.id` and `total.cents`.

Say that both integrate equally well with standard serialization, and that flat is the likely preference. A list of
structures, such as order lines, still needs one data type in either design. Keep the rich example: it shows that the
feature exists.

## 6. One list of Field types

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
- To decide there: whether the **…** button is still needed, and whether existing Fields with unlinked names are linked
  only when edited. Reading should not make an unedited model look changed.
- `docs/user/12-domain-model.md` tells people to pick an Enum from the **…** button, so it changes too.

**Done when** typing `Sta` offers `Stage` below the divider, and both choosing it and typing it in full leave a linked
type that follows a rename.
