# CodeUp!

Generates microservices or a modular monolith, based on Domain-Driven Design, from Domo Modeler's models.

**Read `docs/working/CODEUP-PLAN.md` first.** It holds the decisions (D1 to D71), the phases, and the open questions.
The other files in `docs/working/` are earlier ideas, kept for reference; where they differ, the plan wins.

## Status (2026-12-31)

- **Phase 0 is complete:** Ordering's models are complete, and the code CodeUp! should generate for it is in
  `reference/`.
- **Phase 1 is built,** and its "Done when" list is still to be run as a whole. The specification format is in `docs/SPECIFICATION-FORMAT.md`, with samples. The artifact, the assembler, and the readiness report are
  in Domo Modeler. What is left for that repository is in `docs/working/DOMO-MODELER-BRIEF.md`, which starts with a table of the phases and the pieces left.
- **Phase 2 is built, except** for a run with a real key, a check of a context with no Domain Model, and packaging. The generator, `codeup.json`, and `domo-codeup check`, `generate`, and `verify` are built.
  The first two read Domo Modeler with a `dcu_` key (piece 19); for dev, set `DOMOMODELER_API_URL=https://test-api.domo.tools`. `npm run reference` generates into `reference/`, never into its handlers; review the diff, since a test compares the two.
- **Contracts between contexts** (`docs/working/PUBLISHER-CONSUMER-CONTRACTS.md`) are a draft on hold, with 14 decisions for Vaughn. They are a step in the plan's Phases, before Phase 4.
- Built in Domo Modeler: the Aggregate element, and plain and Subdomain swimlanes in EventStorming and Flow.

## What goes where

| Repository | Holds |
| --- | --- |
| `DomoCodeUp` (here) | The CLI, the generator, the specification format, the Claude Code skill, the reference code, and the CodeUp! docs |
| `../DomoModeler-002/domo-tools-0-01-02` | The editors, the CodeUp! dialogs and records, the assembler and its endpoint, `dcu_` keys |
| `../DomoCodeDig` | CodeDig!, the CLI to follow for structure, packaging, keys, and release |

## Rules that are easy to break

- **Model data stays in the CLI's memory.** It is never written to disk, and Claude Code works only from the generated
  codebase and the skill (D10).
- **A key is never stored.** There is no `login` command.
- **The readiness report helps; it never sells and never scares** (D46).
- **Every Domo endpoint authenticates.** There are no exceptions, whatever the payload holds.
- **`handlers` is the user's** (`handler` in Java, `Handlers` in .NET). CodeUp! only creates what is missing there (D39).
- **They are Threads,** never "slices", in docs, code, and the UI.
- Treat model and customer content as private: never send it to an outside service.

## Working with Vaughn

- Vaughn makes the commits, runs the migrations, and deploys. Never `git commit` unless asked at that moment; report
  the changed files and stop. No branches or worktrees unless asked.
- US English spelling.
- Oxford comma in every list of three or more, in internal and user documentation alike.
- No spaced em dashes. Use a colon for a definition, a semicolon between related clauses, or separate sentences.
- "DTVC" means deployed, tested, verified, committed: that round is done.
- Passing tests don't prove that something looks right. Say what was not checked, and leave the look to Vaughn.
- Ground security claims in code that was read. Don't invent threats.
