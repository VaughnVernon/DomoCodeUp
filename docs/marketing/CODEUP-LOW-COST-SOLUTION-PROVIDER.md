# CodeUp!: the low-cost solution provider

**From Domo models to a working, tested Bounded Context, for $1.15 of AI use in under two and a half minutes.** That is what the first trial
of CodeUp! with Claude Code measured, on 2026-12-28.

## The result

CodeUp! generated the Ordering context of Harborline Goods, our example business, from its Domo models. Then one command, `/codeup`, had
Claude Code write the business behavior that CodeUp! leaves open. Nobody wrote or corrected any code.

| Measure | Result |
| --- | --- |
| **Cost of the AI** | **$1.15,** at the provider's list prices |
| **Time for Claude Code** | **2 minutes 23 seconds** |
| Instructions typed | One: `/codeup` |
| Files written by Claude Code | 16 of 16, each in one attempt |
| Tests generated from the models' scenarios, and the boundaries | 36 of 36 pass. Before Claude Code started, 2 did |
| Type check | Passes |
| Generated files that Claude Code changed | None of 39 |
| A stricter test of the whole context, which Claude Code never saw | 24 of 25 pass |

**The one that didn't pass was a gap in the models, not a mistake in the code.** No scenario said what happens when the Catalog doesn't have
a product. Claude Code made a reasonable choice, said that it had, and asked what the business wants. The answer is now a scenario, so
it will be generated as a test from now on.

## Why it costs so little

- **CodeUp! generates most of the code, and that uses no AI.** Of the lines in this context's source and tests, about 80% (some 1,700) are generated from the models,
  the same way every time. Claude Code wrote the other 20% (some 380).
- **The AI is asked only for what needs judgment:** the business decisions. It isn't asked to design an architecture, choose
  names, or write the plumbing.
- **The models have already answered its questions.** Names, Fields, scenarios, the Glossary, and the architecture decisions are in the
  codebase, so it doesn't spend time and money guessing.
- **The tests come first,** from the scenarios. Claude Code knows when it is finished, and so do you.

## It improves the models too

Claude Code finished with three questions about the business. All were worth asking:

1. What should happen when the Catalog doesn't have a product? *Answered: the order is refused.*
2. Can a payment be recorded while a line is back-ordered? The Glossary said no, and nothing enforced it. *Answered: it is refused.*
3. When back-orders are filled in turn, should a shopper see all of the filled lines, or only the latest? *Still open.*

Two rules that would have been found in review, or in production, were found in minutes. Each is now a scenario and a test.

## How it was measured

- **The project:** one context in TypeScript, with stored state: six Commands, seven Events, one View, two Domain Services, and 34 scenarios.
- **Claude Code 2.1.358 with Claude Opus 5.6,** at high effort, in a new project. It could read only that project, and had no access to our own
  version of the same code.
- **Tokens:** 19,806 written, 86,162 read for the first time, and 317,683 read again from the cache.
- **The stricter test** is from our own version. Its wiring was adapted to the names that Claude Code chose, and it was given the business's format for order
  numbers, which the project doesn't have.
- **The cost** is Claude Code's own figure. With a Claude subscription, the use counts toward the plan's limits instead.

## What to keep in mind when quoting this

- **It is one run.** Say "in our first trial", not "always" or "on average", until there are several.
- **It is one context of modest size.** Larger ones will cost more, and we haven't measured how much more.
- **It is only the AI's cost.** It leaves out the work of modeling, a Domo plan with the CodeUp! add-on, and people's review of the code.
- **It isn't a finished deployment.** Reaching a real Catalog, a sequence for order numbers, HTTP, PostgreSQL, and a message broker are not included.
- **We have not measured it against writing the code by hand,** or against an AI without CodeUp!, so claim no savings over either.
- **Prices and models change.** Give the date and the model with the figure.
