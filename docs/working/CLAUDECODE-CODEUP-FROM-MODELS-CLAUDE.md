# CLAUDE.md

Project memory for Domo — a multi-model DDD modeling tool (EventStorming, Context Maps,
Architecture, ADR; Domain Model planned). Cloudflare Workers + Durable Objects + D1 +
ReactFlow, with lock-gated real-time collaboration.

---

# Model consumption contract (model → code)

This section is the **consumption contract** for any tooling — including Claude Code —
that reads exported/served Domo models to generate or reconcile code. It documents the
per-type `data` shape each element carries. The storage layer treats `data` as opaque
(`{ [key: string]: unknown }`), so this is a *best-effort* contract, not an enforced
schema — **validate against the linked source-of-truth files before relying on a field**,
and tolerate missing optional fields. Strategy and rationale live in
[`DomoCodeUp.md`](./DomoCodeUp.md).

## Universal envelope

Every model serializes to (see `workers/durable-objects/model-protocol.ts`
`snapshotToContent()`):

```jsonc
{
  "name": "string",
  "nodes": [ /* ModelObject[] */ ],
  "edges": [ /* ModelObject[] */ ],
  "typeData": { /* model-level, type-specific metadata */ },
  "docMaps":  { /* non-graph document content, e.g. ADR bodies */ }
}
```

- Every node/edge is `{ id, type, position?, data: { ... } }`.
- **`id` is stable** and survives rename/export/import — it is the spine for traceability
  and roundtrip. Prefixes: EventStorming `ES-<ULID>` (time-sortable), Context Map
  `cm_-<UUID>`, Architecture `arch_-<UUID>`, ADR = sequential `number`
  (`components/shared/utils/id-generator.ts`).
- `type` is the discriminator that selects the `data` shape below.
- `data.label` (display name) and optional `data.description` are present on essentially
  every element.
- **Ignore for codegen** (presentation only): `position`/x/y, `width`, `height`,
  `expanded`, colors. Exports already strip geometry; treat any that leak through as noise.

## EventStorming — `components/event-storming-model/`

Node `type` discriminators (`node-types/*.tsx`): `domainEvent`, `command`, `entity`,
`valueObject`, `domainService`, `policy`, `saga`, `view`, `query`, `subdomain` (group
container), `userRole`, `externalSystem`, `ui`, and annotations `note` / `problem` /
`opportunity` / `hotspot`.

Base `data` shape (`node-types/base-node.tsx` `BaseNodeData`):

```ts
{ label: string; description?: string; parentNode?: string; metamodelId?: string }
```

- `parentNode` → the `subdomain` node this element belongs to (module/aggregate-boundary
  grouping).
- **Attribute-level structure (fields, types, event payloads) lives in
  `node.data.metamodel`** — a serialized metamodel object, documented in its own section
  below. `BaseNodeData` alone carries only label/description; read `data.metamodel` for
  codegen of properties.

Mapping intent → code:

| `type` | DDD concept |
|---|---|
| `entity` | Aggregate root / Entity |
| `valueObject` | Value Object (immutable) |
| `domainEvent` | Domain Event |
| `command` | Command |
| `policy` / `saga` | Policy / Process Manager |
| `view` / `query` | Read Model / Query |
| `domainService` | Domain Service |
| `subdomain` | Module / package boundary |
| `userRole` / `externalSystem` / `ui` | Actor / external system / UI (not domain types) |

### EventStorming metamodel (attribute-level) — `components/shared/metamodel/`

The richest codegen source. `node.data.metamodel` holds a metamodel object serialized via
`JSON.parse(JSON.stringify(obj))` (`node-types/node-metamodel.tsx`), so the JSON below is
the plain-field projection of the classes in `components/shared/metamodel/` — there is no
custom `toJSON`, so every own field appears verbatim.

**A metamodel exists for only these 9 node types** (the `createNodeMetamodelObject`
switch): `command`, `domainEvent`, `entity`, `domainService`, `valueObject`,
`externalSystem`, `policy`, `userRole`, `view`. All others — including `saga`, `query`,
`ui`, `subdomain`, `note`, `problem`, `opportunity`, `hotspot` — have **no
`data.metamodel`**; use their `label` directly.

Common envelope (all 9 types — base `ComplexType`):

```jsonc
{
  "id":   { "value": "M-entity-<ULID>" },     // metamodel id (M-<type> prefix); distinct from the node id
  "name": { "name": "Order" },                // TypeIdentifier: PascalCase, sanitized (spaces stripped)
  "parent": {
    "productId": "string",
    "domainId":  "string",
    "modelReferences": [ { "modelId": "string", "elementId": "<owning node id>" } ]
  },
  "module":      { "id": { "value": "M-module-<ULID>" }, "name": { "name": "none" } },
  "description": { "text": "A entity." },
  "properties": [                             // the element's fields — the core of attribute codegen
    { "name": { "name": "customerId" },       //   VariableIdentifier: camelCase (first char lowered)
      "type": { "name": "CustomerId" } }      //   TypeIdentifier: free-form type name, NOT a constrained enum
  ]
}
```

Per-type fields **in addition to** the envelope:

| node `type` | extra serialized fields | codegen note |
|---|---|---|
| `domainEvent` | `sourceId`, `causalId`, `correlationId` (each a Property) | full payload = these 3 standard correlation props **+** `properties` |
| `command` | `sourceId`, `causalId`, `correlationId` (each a Property) | same standard trio + `properties` |
| `entity` | `commands` | commands the aggregate/entity handles |
| `valueObject` | — | `properties` = the VO's immutable fields |
| `userRole` | `permissions: [{ "name": "string" }]` | role permissions |
| `domainService` | — | `properties` is **always empty** (the class forbids adding fields) |
| `policy` / `view` / `externalSystem` | — | envelope only |

Caveats for consumers:
- **`properties` defaults to `[]`** and is only filled if the modeler used the metamodel
  editor. Treat an empty/absent `properties` as "unspecified," not "no fields."
- A Property is `{ name: { name }, type: { name } }`; `type.name` is a free identifier
  string ("String", "Money", "CustomerId"), so resolve/realize types yourself.
- The metamodel `name.name` is sanitized to an identifier and may differ from the human
  `data.label`; prefer `label` for display, `name.name` for generated symbol names.

## Context Map — `components/context-map-model/model/context-map-type.ts`

Node `type`: `boundedContext`, `interchangeContext`, `bigBallOfMud`.

```ts
// BoundedContextData
{
  label: string; description?: string; team?: string;
  subdomainType?: "core" | "supporting" | "generic";
  subdomainName?: string;          // defaults to label
  businessCapability?: string;
  behaviorModel?: BoundedContextBehaviorModel;  // populated by ES→CM sync
}
```

Edge `type` `relationship` (`RelationshipEdgeData`):

```ts
{ relationships: RelationshipType[]; isReversed?: boolean }
// RelationshipType =
//   "partnership" | "sharedKernel" | "customerSupplier" | "conformist"
// | "anticorruption" | "openHost" | "publishedLanguage"
```

- `isReversed` flips the upstream/downstream direction of directional relationships.
- An edge may carry **multiple** relationships (e.g. `openHost` + `publishedLanguage`).

Mapping relationship → integration pattern:

| Relationship | Code intent |
|---|---|
| `anticorruption` | ACL: adapter + translator at the boundary |
| `conformist` | Consume upstream types as-is (shared/imported types) |
| `sharedKernel` | Shared module owned by both contexts |
| `customerSupplier` / `partnership` | Negotiated contract / interface between teams |
| `openHost` + `publishedLanguage` | Published API + versioned schema (OpenAPI/event schema) |

`behaviorModel` (`bounded-context-behavior-model.ts`) is the per-context tactical
inventory — incoming/internal/outgoing `command`/`event`/`query` plus `entities` and
`policies`, each a `BehaviorEntry { id, name, type, esElementId? }`. **`esElementId` is
the cross-model link back to the originating EventStorming element.**

## Architecture — `components/architecture-model/model/architecture-type.ts`

Model-level discriminator `diagramType`: `hexagonal` | `flow` | `c4` | `cloud`.
Model-level metadata in the content/`typeData`: `c4Level`, `c4ParentId`, `swimLanes`,
`cloudPlatform`. Edge data `ArchitectureEdgeData { label?, description?, flowType?:
"data"|"control"|"async", technology?, dashed?, animated? }`.

### hexagonal (Ports & Adapters) — `node-types/hexagonal/`
Node `type`: `port`, `adapter`, `externalSystem`, `domainElement`.

```ts
PortData    { label; description?; side: HexSide; order?; protocol? }       // port interface
AdapterData { label; description?; side: HexSide; order?; adapterType?; technology? }
DomainElementData { label; description?;
  domainType: "aggregate"|"entity"|"valueObject"|"domainService"
            | "command"|"event"|"policy"|"saga" }
```
`side` = `driver` (inbound/left) vs `driven` (outbound/right) — this distinguishes
inbound ports/adapters from outbound. Maps directly onto ports-and-adapters scaffolding;
this is the closest existing model to the planned Domain Model compilation target.

### flow — node `type`s with small data shapes
`userRole`, `userInterface`, `command`, `entryPoint`, `service`, `entity`, `event`,
`function`, `router`, `processor`, `messageBus`, `dataStore`, `exitPoint`,
`externalCall`. Each `data` is `{ label, description?, …one or two type fields }`
(e.g. `entity.aggregateRoot?`, `dataStore.storeType?`/`technology?`,
`event.eventType?: "domain"|"integration"`). See the file for the exact per-type field.

### c4 — node `type`: `person`, `softwareSystem`, `container`, `component`, `codeElement`
`c4Level` (`context`|`container`|`component`|`code`) sets the current drill level;
`c4ParentId` links a level to its parent. Data carries `technology`, `containerType`,
`componentType`, `codeElement.elementType`/`language` — useful as implementation hints.
C4 edges are `type: "c4Relationship"` with their own data, `C4RelationshipEdgeData`
(`edge-types/c4-relationship-data.ts`), not `ArchitectureEdgeData`: `label?` (the C4
description, e.g. "Makes API calls to"), `technology?` (e.g. "JSON/HTTPS"), `details?`
(free text), `arrowheads?: "target"|"both"|"none"` (absent = `"target"`; source → target is
the direction of the dependency), plus `isAdrLink?` on decision links, which are not
relationships.

### cloud — node `type`: `cloudResource`
`CloudResourceData { label; description?; platform; serviceCategory; serviceName?;
iconId? }` — infrastructure intent (e.g. `serviceName: "Lambda"`), not domain code.

## ADR (decision log) — `components/adr-model/model/adr-type.ts`

Not a graph; stored in `docMaps`. Links 1:1 to an Architecture model via `model_links`.

```ts
DecisionLog { decisions: Decision[] }
Decision {
  id: string; number: number;          // ADR-0001 via formatAdrNumber()
  title: string;
  status: "proposed" | "accepted" | "deprecated" | "superseded";
  template: "nygard" | "madr";
  body: string;                        // Markdown — the decision content
  supersededBy?: string;               // id of the superseding decision
  statusBeforeSupersede?: AdrStatus;
}
```

`body` is the high-signal field for understanding *why* the architecture is shaped as it
is — read it as design rationale/constraints, not as code to generate.

## Cross-model links

Links are **server-side D1 state, not (yet) in the export payload**
(`workers/api/handlers/models.ts`):

- `model_links` — currently `es_to_cm` and `architecture_to_adr` only, with
  `sync_mode: "auto" | "manual"`.
- `model_element_mappings` — `source_element_id → target_element_id`.
- Plus the inline `BehaviorEntry.esElementId` (ES → CM).

When generating across models, fetch these mappings explicitly — an exported model alone
does not carry its links to other models. See `DomoCodeUp.md` gap #2.
