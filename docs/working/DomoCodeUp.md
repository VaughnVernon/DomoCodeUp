# Domo as a Frontend for Claude Code

How to best use Domo to drive Claude Code to implement designs modeled in Domo
(EventStorming, Context Maps, Architectures, Domain Model), and how to approach
continuous forward engineering and roundtrip engineering.

## The reframe that makes this work now (when MDA failed before)

The instinct here is "model-driven architecture": model → deterministic codegen →
roundtrip. That dream died in the UML/MDA era for three reasons: the model couldn't
express everything, so people edited generated code, so the model→code link went lossy
and roundtrip became fiction. Protected-region merging was the tombstone.

The thing that's genuinely different now: **Claude is not a codegen compiler — it's a
semantic-gap bridge.** That changes the contract for what Domo must produce. You no
longer need a *complete, formal, Turing-complete* model. You need a **high-signal intent
specification** that Claude combines with (a) your codebase conventions and (b) the
existing code, to synthesize. The model carries *intent and structure*; the LLM +
conventions carry *implementation*.

So Domo's job is not "emit code." It's "be the best possible source of intent." That
single reframe resolves most of the hard design choices below.

## What Domo must export (the artifact contract)

This is the highest-leverage decision. Claude is only as good as the spec it reads.
Build toward:

1. **A stable, diffable, machine-readable serialization** of each model — JSON or a
   small YAML DSL, not the diagram geometry. Geometry is noise to Claude; the *graph*
   is signal. Events, commands, aggregates, policies, bounded contexts and their
   relationship types (ACL / conformist / shared kernel / customer-supplier),
   architecture layers/ports.
2. **Stable element IDs.** You already have server-authoritative numbering (the
   `sequences` allocator). Every aggregate, event, context, port gets a durable ID that
   survives renames. This ID is the spine of *all* traceability and roundtrip. Without
   it, nothing downstream works.
3. **Cross-model links made explicit.** The whole value of Domo over four disconnected
   diagram tools is that an EventStorming `OrderPlaced` event, a Context Map bounded
   context, and a Domain Model aggregate are *the same concepts at different
   resolutions*. Export those links, not just the nodes.

If you get IDs + links + clean serialization right, everything else is tractable. If you
don't, you're back in MDA.

## The pipeline: four sources → Domain Model → code

Treat Domain Model as the **compilation target** — it's the model closest to code, so
model→code fidelity peaks there. The other three feed it:

- **EventStorming** → tactical seeds: domain events, commands, aggregates (the
  consistency boundaries), policies/process managers, read models.
- **Context Map** → module/package structure + integration patterns. The relationship
  types are directly implementable: ACL → adapter+translator, conformist → shared types,
  shared kernel → shared module.
- **Architecture** → ports & adapters / layering: where the domain sits, what ports
  exist, hexagonal zones (Outside/Inside/Domain-Model maps *beautifully* onto
  hex/ports-and-adapters codegen).
- **Domain Model** → the actual tactical types: Aggregates→roots, Value
  Objects→immutable types, Domain Events→event classes, Repositories→port interfaces,
  invariants→guard methods.

**Generate only the domain layer + port interfaces from the model.** That's where
model→code is high-fidelity and where DDD value concentrates. Adapters, infra, wiring —
leave those to you+Claude conversationally. Trying to generate the whole app is the road
back to ugly-generated-code-people-edit. The domain layer is pure enough to own.

## Roundtrip: be honest about the asymmetry

Full automated bidirectional sync is a trap — don't promise it. The realistic and
actually-useful model:

- **Forward is automated** (model → code, regenerated on demand).
- **Reverse is *reconciliation*, not sync.** Code is source of truth for *implementation
  detail*; model is source of truth for *intent and structure*. They diverge; you detect
  drift and a human-with-Claude reconciles. Think **git-merge semantics, not magic
  mirror.**

Mechanics that make this real:

- **A sidecar trace manifest** — `.domo/trace.json` mapping
  `elementId → {file, symbol, hash}` — *not* markers polluting the code. This keeps
  generated code clean (so people stop fearing edits) while preserving the model↔code
  links roundtrip needs.
- **Drift detection** as the killer roundtrip feature, well short of full reverse-gen:
  hash the generated regions; on change, Claude reports "aggregate `Order` gained method
  `cancel()` in code but the model has no corresponding command — add `CancelOrder` to
  the model, or was this intentional?" Far more tractable than regenerating the diagram
  from code.
- **Reverse-on-demand**: Claude reads a code module and proposes model deltas (new
  events, new aggregates) for you to accept into Domo. Assisted, not automatic.

## How to actually drive Claude Code (the integration surface)

Four mechanisms, roughly in order of power:

1. **Domo as an MCP server** — the cleanest channel. Expose tools like
   `get_bounded_context`, `get_aggregate`, `list_domain_events`, and crucially
   `propose_model_update` (the roundtrip return path). Claude Code connects and pulls
   *live* model state instead of stale exports — and writes deltas back. This is the
   integration that makes Domo a real frontend for Claude rather than a file exporter.
2. **CLAUDE.md / a project skill** holds the *mapping rules*: "aggregates go in
   `domain/<context>/`, value objects are immutable, domain events extend `DomainEvent`,
   ACL relationships generate a translator in…". This is what makes generation
   *consistent* across runs — the conventions live here, the intent lives in the model.
3. **Slash command / skill** — `/domo-generate <context>` reads the model (via MCP or
   export) and scaffolds. For scale, fan out one bounded context per subagent/workflow —
   contexts are independent by construction, so they parallelize perfectly.
4. **Headless Agent SDK from your Worker backend** — a "Generate code" button in Domo's
   UI triggers Claude Code server-side. This is the endgame "Domo is a frontend for
   Claude" experience, but build it last.
5. **A commit hook** running drift detection closes the continuous loop.

## Recommended path (incremental, each step useful alone)

1. **Lock down the export contract**: stable IDs (you're most of the way there) + clean
   JSON serialization + explicit cross-model links. Nothing works without this.
2. **Write the mapping conventions** into CLAUDE.md / a skill. Hand-author the domain
   layer for *one* bounded context the way you'd want it generated — that becomes the
   golden reference Claude imitates.
3. **Forward-gen one context** via a slash command reading the export. Prove fidelity on
   real output.
4. **Add the trace manifest + drift detection.** This delivers roundtrip *value* without
   roundtrip *complexity*.
5. **Stand up the MCP server** so Claude pulls live + writes proposals back.
6. **Then** the in-UI headless trigger.

## One sharp closing opinion

**Resist making the model more formal to close the last 20% gap.** Every increment of
formality you add to make codegen deterministic is an increment that makes Domo painful
to model in — that's the exact tradeoff that killed UML tooling. Let the model stay
*expressive and intent-focused*, and let Claude + conventions + existing code absorb the
ambiguity. That division of labor is the whole reason this is feasible in 2026 when it
wasn't in 2006.

---

# Appendix: Current export format vs. the contract

Inspection of the actual code (`workers/durable-objects/model-protocol.ts`,
`workers/api/handlers/models.ts`, `components/**/model/*-type.ts`,
`components/shared/utils/id-generator.ts`). **Verdict: the hard part is already done.**
Domo stores and exports a *semantic graph*, not diagram geometry, and every element has
a stable ID. The gaps are about *accessibility to Claude* and *completeness of the linked
graph*, not about rebuilding the foundation.

## Scorecard

| Contract requirement | Status | Evidence |
|---|---|---|
| Semantic, not geometric | ✅ **Met** | `snapshotToContent()` emits `{nodes, edges, typeData, docMaps, name}`; export payload (`models.ts:508-637`) deliberately omits x/y, zoom, colors |
| Stable element IDs | ✅ **Met** | `id-generator.ts`: EventStorming `ES-`+ULID (time-sortable), Context Map `cm_`+UUID, Architecture `arch_`+UUID, ADR sequential from `sequences`. Survive export/import |
| Diffable / machine-readable | ⚠️ **Partial** | Shape is clean JSON, but the export *file* is **encrypted binary** (`.domo`). Claude cannot read it |
| Explicit cross-model links | ⚠️ **Partial** | `model_links` + `model_element_mappings` exist, but only `es_to_cm` / `architecture_to_adr`, and they live in **D1 — not in the export payload** |
| Element schema Claude can rely on | ⚠️ **Partial** | Node `data` is `{ [key: string]: unknown }` — opaque to the DO; real schema lives only in frontend type files, undocumented as a contract |
| Domain Model = compilation target | ❌ **Missing** | `domain-modeling.tsx` is a placeholder; the model closest to code doesn't exist yet |
| Trace manifest (elementId → code) | ❌ **Missing** | No concept yet |

## The pleasant surprises

Two things you already have that I'd otherwise have told you to build:

1. **The `Op` union *is* your roundtrip write API.** `model-protocol.ts:52-59` already
   defines `setNode / removeNode / setEdge / removeEdge / setTypeData / setDocMap /
   setName` — lock-gated, atomic, single monotonic `seq`. That maps almost 1:1 onto an
   MCP `propose_model_update` tool. The reverse channel ("Claude writes model deltas
   back") is mostly a transport wrapper over an existing vocabulary, not new design.

2. **The reconciliation plumbing already exists.** `model_links.sync_mode` (`auto` vs
   `manual`), the `model_sync_pending` review queue, and the durable
   `collab:sync-outbox` / `collab:last-synced` baseline are *exactly* the git-merge-style
   reconciliation semantics the roundtrip section calls for — currently wired for ES→CM,
   but the pattern generalizes to model→code drift.

So your instinct to make Domo a Claude frontend is well-supported by what's already built.

## The four real gaps (in priority order)

1. **No plaintext export Claude can read.** The `.domo` file is encrypted
   (`createExportFile()` / `decryptExportFile()`). The serialized *content* is perfect;
   it's just locked in a box. **Smallest fix:** add a plaintext semantic-JSON output —
   either a `format: "json"` branch on the export endpoint, or (better long-term) an MCP
   `get_model(id) → JSON` tool that returns the live snapshot. This single change
   unblocks forward-gen.

2. **Cross-model links don't travel with the model.** `model_element_mappings` is
   server-side D1 state; an exported model carries its own nodes/edges but not its links
   to other models. Codegen wants the *whole linked graph* (this aggregate ⟶ that bounded
   context ⟶ that architecture port). **Fix:** include resolved links/mappings in the
   export/`get_model` payload, and broaden `link_type` beyond the two hardcoded pairs.

3. **The element `data` payload has no published schema.** It's `unknown` by design (the
   DO stays opaque), and that's fine for storage — but Claude needs to know that a
   `boundedContext` node carries `subdomainType`, that a `relationship` edge carries the
   DDD relationship array, that Architecture hex ports live in `typeData`. **Fix:** this
   is the CLAUDE.md/skill "mapping conventions" doc from step 2 of the roadmap — document
   the per-type `data` shape as a *consumption contract*, no enforcement needed.

4. **Domain Model is a placeholder.** Your stated compilation target doesn't exist yet.
   This is the biggest piece of *product* work — but note you can prove the whole
   pipeline *before* it lands by forward-generating directly from EventStorming +
   Context Map for one context, then retrofitting Domain Model as the refined middle
   layer once the codegen value is demonstrated.

## Revised smallest first step

Given the above, the cheapest path to a working forward-gen demo is **smaller than the
original roadmap suggested**, because the serialization already exists:

1. Add a plaintext-JSON read path (export `format:"json"` or MCP `get_model`) — gap #1.
2. Fold cross-model links into that payload — gap #2.
3. Write the per-type `data` consumption contract into CLAUDE.md — gap #3.
4. Hand-author one bounded context's domain layer as the golden reference, then
   `/domo-generate` against the JSON for that context.

Steps 1–2 are backend plumbing over data that already serializes correctly. The
foundation (semantic graph + stable IDs) is the part that's usually years of work, and
it's done.

---

# Appendix: Securing the plaintext MCP path

The encrypted `.domo` file protected models *at rest and in transit*. A plaintext MCP
read path deliberately removes that protection at the point of consumption, which **moves
the trust boundary from the file to the session.** Securing it is therefore about the
session's *identity* (who may read) and its *egress* (where data may go) — **not** about
instructing the model to keep a secret.

> **Design rule:** anything Claude can read, Claude can emit. A prompt instruction
> ("this model is confidential") is a thin top layer, never a boundary. The boundaries
> below are enforced by the server and the harness, so they hold even under prompt
> injection — and model content (user-authored labels, descriptions, ADR bodies) **is**
> untrusted input that can carry an injection payload.

## Requirement 1 — Authorize the MCP tool server-side, every call

The `get_model` (and any `propose_model_update`) tool MUST derive the caller's identity
and active org from the **authenticated session**, and authorize the requested model
against it on every invocation. Never trust an `org_id` / scope passed in the tool args —
Claude relays those from context and they can be injected.

This is the same boundary that the `org-role-from-memberships-not-anchor` incident was
about (cross-org access returning 1006): resolve role/access from `memberships(uid,
org_id)`, never from an anchor field, and never from model-supplied arguments.

```
// MCP tool handler — pseudocode, mirror the existing API authz path
async function getModel(args, session) {
  const uid   = session.uid                     // from authenticated session, NOT args
  const orgId = session.activeOrgId             // from session, NOT args
  if (!uid || !orgId) throw new Error("unauthenticated")

  // entitlement check against memberships — the real boundary
  const role = await lookupMembershipRole(uid, orgId)   // memberships(uid, org_id)
  if (!role) throw new Error("forbidden")

  // model must belong to an org the caller is entitled to
  const model = await loadModel(args.modelId)
  if (model.organization_id !== orgId) throw new Error("forbidden")  // cross-tenant block

  return toSemanticJson(model)                  // plaintext, scoped to this caller
}
```

The MCP server is just another API surface — reuse the exact identity/authz middleware
the REST handlers already use. Do not let the MCP transport become a second, weaker auth
path into the same data.

## Requirement 2 — Deny network egress in model-touching sessions (break the trifecta)

The exfiltration risk is the **lethal trifecta**: private data access (the plaintext
model) + untrusted content (model text that may carry injection) + an egress channel.
You can't remove the first two, so remove the third. In the project that runs Domo-driven
codegen, deny the network-capable tools via Claude Code settings:

```jsonc
// .claude/settings.json (project-scoped)
{
  "permissions": {
    "deny": [
      "WebFetch",
      "WebSearch",
      "Bash(curl:*)",
      "Bash(wget:*)",
      "Bash(nc:*)",
      "Bash(ssh:*)",
      "Bash(scp:*)"
    ]
  }
}
```

Deny-list `Bash` net tools are defense-in-depth only — `Bash` has too many ways to reach
the network to enumerate. The durable control is to **run the session in a sandbox with
no outbound network egress** (or with egress allow-listed to only the Domo MCP endpoint).
Network isolation at the OS/container layer is the real boundary; the deny-list is the
cheap first cut.

## Requirement 3 — A `PreToolUse` hook as enforced defense-in-depth

Hooks are executed by the harness, not the model, so they hold under injection where
instructions don't. Use a `PreToolUse` hook to block egress-shaped tool calls that slip
past the deny-list (e.g. a `Bash` pipeline that pipes data to a network command). Exit
code `2` blocks the call and returns stderr to Claude as feedback.

```jsonc
// .claude/settings.json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Bash",
        "hooks": [
          { "type": "command", "command": ".claude/hooks/block-egress.sh" }
        ]
      }
    ]
  }
}
```

```bash
#!/usr/bin/env bash
# .claude/hooks/block-egress.sh
# Receives the tool call as JSON on stdin. Block any command that looks like
# network egress. Exit 2 = block + surface stderr to Claude.
payload="$(cat)"
cmd="$(printf '%s' "$payload" | jq -r '.tool_input.command // empty')"

if printf '%s' "$cmd" | grep -Eiq '\b(curl|wget|nc|ncat|telnet|ssh|scp|sftp|rsync)\b|/dev/tcp/|https?://'; then
  echo "Blocked: network egress is not permitted in model-touching sessions." >&2
  exit 2
fi
exit 0
```

Pair this with a transcript/telemetry note: plaintext model content lands in Claude Code
transcripts on disk and in any enabled telemetry. If models are sensitive, scope
transcript retention and disable nonessential telemetry for these sessions.

## Summary of the boundary

| Layer | Enforced by | Holds under prompt injection? |
|---|---|---|
| "Don't disclose" prompt instruction | the model | ❌ No — soft preference only |
| MCP tool authz from session identity | the server | ✅ Yes |
| Network egress denied / sandboxed | the harness + OS | ✅ Yes |
| `PreToolUse` egress hook | the harness | ✅ Yes |

Invest in the bottom three rows. The top row is worth one sentence in the system prompt
and nothing more.

---

# Appendix: Grouping CodeDig! use cases by business relationship (2026-09-28)

**Decided (user, 2026-09-28): this is DomoModeler's work, done with Claude, at or after
CodeDig! import.** One of the import options is to *suggest* Subdomains / Bounded Contexts.
CodeDig! does not compute groupings. The discussion that led there is recorded below, from
a DomoCodeDig session.

## The initial guidance (user)

1. **Grouping use cases by their business relationships**, at three levels:
   - **Business capability** — what it enables the business to do.
   - **Feature** — what it does to support the business capability.
   - **Functionality** — what it does to support a capability or feature.

   Illustration (a banking domain): *capability* Customer Checking; *features* deposit
   funds, withdraw funds, write checks, cancel checks; *functionalities* check image
   processing, fee and interest calculations, fraud detection.

2. **Grouping use cases by the DDD approach: Subdomains / Bounded Contexts.** Both are
   roughly "an area of expertise" and "where a model with a ubiquitous language is
   applicable". It is subjective. Because the source code already exists and is concrete,
   the groupings tend to be **Bounded Contexts**.
   - They are **candidate groupings only**; the user changes them in DomoModeler.
   - A Bounded Context may be a fairly granular business capability, and sometimes more a
     feature, or even a functionality within the capability. Deposits and withdrawals sit
     within a Checking Account Context, while check image processing and fraud detection
     are at least two different Bounded Contexts.

## The critique (CodeDig! side)

**It makes sense, and the evidence largely exists.** Two framings decide whether it
stays honest.

### It must stay a candidate, never a role

CodeDig!'s governing rule is *report what the code HAS, not what it SHOULD have*
(CODEDIG-PLAN §4.0), and on 2026-08-19 it explicitly refused to emit `boundedContext` or
`subsystem` as "a strategic judgment … a decomposition nobody wrote down" (§9.2C).
Groupings are acceptable only as **suggestions carrying their evidence**, which the user
accepts or edits.

### The illustration's domain is not mifos's

mifos is microfinance; nothing in it writes checks or processes check images. Its
equivalents:

| Level | Illustrative (banking) | What mifos would give |
|---|---|---|
| Capability | Customer Checking | Savings (`accounts/savings`), Loans (`accounts/loan`), Customers (`customers/client/group/center`), Accounting (`accounting`, `accounts/financial`) |
| Features | deposit, withdraw, write/cancel checks | Savings: deposit, withdraw, adjust, close. Loans: disburse, repay, reschedule |
| Functionalities | check imaging, fee/interest calc, fraud | interest calculation, `accounts/fees`, `accounts/penalties`, schedules (`schedule`, `calendar`) |
| Fraud detection | — | **None exists.** The honest suggestion is nothing |

### Each level rests on different evidence, all already in the artifact

- **Feature — strongest evidence, lowest risk.** Use cases sharing a subject and a
  handler: the dispatch targets of one Struts action (`FeeAction`'s 13 → "Define Fees"),
  a controller's actions, form pairs, use-case names sharing a subject entity.
- **Capability — a cluster of features around an entity cluster.** Independent signals
  in mifos: package segments (`accounts.savings`); Maven artifacts (`accounting`,
  `cashflow`, `questionnaire`, `reporting`); 8 Struts config modules (`accounts-`,
  `customer-`, `productdefinition-`, `reports-`); `associates` clusters; transaction
  boundaries (which CodeDig! already treats as aggregate boundaries); the entities named
  queries touch. Agreement between signals is the confidence.
- **Functionality — supporting code many features reach but no endpoint exposes.**
  Fan-in across features is in the `flow` records and method-level `invokes`. The hard
  part is telling domain functionality (an interest calculator) from infrastructure hubs
  (`StaticHibernateUtil`, `Money`, `DateUtils`). Discriminators already emitted:
  `resolvedBy: ["static"]`, whether the target `persists`/`reads` domain entities, and
  `testEvidence`.

### Bounded Contexts are a separate lens, not a fourth level

Since a context can be capability-, feature- or functionality-sized, it cannot sit in the
hierarchy. It is a second partition over the same elements, sized by cohesion:

- **Structural** — dense inside, thinly connected outside, over `invokes`, `associates`
  and shared-entity edges.
- **Linguistic** — vocabulary per cluster. A word meaning different things in two clusters
  (mifos's "Account" in `accounting` versus `accounts.savings`) marks a boundary — Evans'
  own test.
- **Priors** — artifacts, modules and config modules seed the partition; they do not
  decide it.

### Constraints easy to get wrong

- **Stable identity.** A group's identity must survive re-analysis and the user's edits.
  Anchor it to what it contains (element `logicalId`s, the dominant entity or module) —
  never to its name.
- **Membership is many-to-many.** A functionality supports several features; a use case
  sits in one context but may touch two.
- **Names are the weakest part deterministically.** Dominant entity and package words give
  "Savings Account", not "Customer Checking". This is precisely where a language model is
  strong.
- **Ground truth before any algorithm.** A hand-grouping of a small corpus (petclinic) and
  a slice of mifos (e.g. Savings and Fees) gives something to grade against; without it
  every output looks plausible.

## Why DomoModeler + Claude, and what DomoModeler must settle

**Right placement:**

- **Presentation is DomoModeler's** (CODEDIG-PLAN §4.1); suggesting Subdomains is
  interpretation, not extraction. CodeDig!'s refusal to emit `boundedContext` stands.
- **Naming is what a model does well** — the weakest part of any deterministic attempt.
- **The evidence already arrives in the artifact; no new CodeDig! analysis is owed to
  start**: entities with `associates` and cardinality; modules and artifacts; use-case
  names and `userStory`s; ordered `flow` records with `via`; `persists`/`reads`;
  `resolvedBy` (designed coupling versus static utility hubs); `annotations`,
  `testEvidence`, `apiEvidence`.

**Four things to settle here:**

1. **The privacy claim changes.** Today identifiers stop at DomoModeler. Sending class,
   method and table names to a model provider is a new egress, and the published "What
   leaves your machine" manifest (`docs/user/21-code-dig.md`) must say so. Probably opt-in
   per model — the bank/insurer buyer asks first. (Same trust-boundary reasoning as the
   MCP appendix above: the boundary moves to the session.)
2. **Pricing.** CodeDig! is unmetered *because* it is deterministic (`PRICING-ANALYSIS.md`
   §4.1). An LLM step has per-use cost and needs its own gating or metering decision.
3. **Non-determinism.** Suggestions differ run to run. Once accepted or edited they must be
   **stored**, not regenerated on re-import — otherwise a re-analysis reshuffles the
   user's contexts. Anchoring accepted groups to element `logicalId`s, which are stable
   across re-analysis, makes that work.
4. **Size.** mifos is ~37k elements and ~92k relationships — beyond one prompt. Condense
   first: entities, modules, use cases and flows; omit operations and per-file analysis.

**One CodeDig!-side note that matters more now:** file discovery order is unsorted
(`fs.readdir`), so record order in the artifact differs across filesystems (ext4 hash
order versus NTFS/APFS). A model reading the stream sees whatever order it has. A
one-line sort fixes it; it is tracked as its own item in the DomoCodeDig repo.
