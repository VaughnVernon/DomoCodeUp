# CodeUp!: the low-cost solution provider

**From Domo models to a working, tested Bounded Context, for $1.05 to $1.24 of AI use in about two minutes.** That is what four trial runs
of CodeUp! with Claude Code measured, on 2026-12-28. All four succeeded.

## The result

CodeUp! generated the Ordering context of Harborline Goods, our example business, from its Domo models. Then one command, `/codeup`, had
Claude Code write the business behavior that CodeUp! leaves open. We did this four times, each in a new project. Nobody wrote or corrected
any code.

| Run | Generated tests | Stricter test | Time | Cost of the AI |
| --- | --- | --- | --- | --- |
| 1 | 36 of 36 | 24 of 25 | 2 min 23 s | $1.15 |
| 2 | 38 of 38 | 24 of 25 | 2 min 20 s | $1.24 |
| 3 | 38 of 38 | **25 of 25** | 2 min 1 s | $1.05 |
| 4 | 38 of 38 | **25 of 25** | 2 min 0 s | $1.10 |
| **Average** | **All pass** | | **2 min 11 s** | **$1.14** |

Before you use these figures, see [What to keep in mind when quoting this](#what-to-keep-in-mind-when-quoting-this).

- **The generated tests** come from the models' scenarios, and the context's boundaries. Before Claude Code started, 2 of them passed.
- **The stricter test** is of the whole context, and Claude Code never saw it.
- **Runs 2 to 4 have two more tests** because run 1 led to two new scenarios.

In every run:

| Measure | Result |
| --- | --- |
| Instructions typed | One: `/codeup` |
| Files written by Claude Code | 16 of 16, each in one attempt |
| Type check | Passes |
| Generated files that Claude Code changed | None of 39 |

**Two runs each missed one of the stricter tests, for different reasons:**

- **Run 1: a gap in the models.** No scenario said what happens when the Catalog doesn't have a product. Claude Code made a reasonable choice,
  said that it had, and asked what the business wants. The answer is now a scenario, and runs 2 to 4 all passed its test.
- **Run 2: efficiency.** It asks the Catalog about each product separately, where our own version asks once for all of them. The orders come out
  the same, but a large one would make many calls. The models didn't say which to do, and now they do.

## Why it costs so little

- **CodeUp! generates most of the code, and that uses no AI.** Of the lines in this context's source and tests, about 80% (some 1,700) are generated from the models,
  the same way every time. Claude Code wrote the other 20% (360 to 382,
  depending on the run).
- **The AI is asked only for what needs judgment:** the business decisions. It isn't asked to design an architecture, choose
  names, or write the plumbing.
- **The models have already answered its questions.** Names, Fields, scenarios, the Glossary, and the architecture decisions are in the
  codebase, so it doesn't spend time and money guessing.
- **The tests come first,** from the scenarios. Claude Code knows when it is finished, and so do you.

## It improves the models too

Claude Code finished each run with questions about the business. All were worth asking:

1. What should happen when the Catalog doesn't have a product? *Answered after run 1: the order is refused.*
2. Can a payment be recorded while a line is back-ordered? The Glossary said no, and nothing enforced it. *Answered after run 1: it is refused.*
3. When back-orders are filled in turn, should a shopper see all of the filled lines, or only the latest? *Asked in all four runs. Answered: all of them.*
4. What should happen when Inventory reports a back-ordered line that isn't in the order? *Asked in runs 2 and 4.
   Answered: the reservation is refused.*

Rules that might have been found in review, or in production, were found in minutes. Each of the four answers is now a scenario and a test.

## How it was measured

- **The project:** one context in TypeScript, with stored state: six Commands, seven Events, one View, two Domain Services, and 34 scenarios
  in run 1. Runs 2 to 4 had 36.
- **Claude Code 2.1.358 with Claude Opus 5.6,** at high effort, in a new project each time. It could read only that project, and had no access to
  our own version of the same code. Runs 2 to 4 ran at the same time.
- **Tokens, by run:** 16,072 to 19,806 written, 78,583 to 89,770 read for the first time, and 317,683 to 719,563 read again from the cache.
- **The stricter test** is from our own version. Its wiring was adapted to the names that Claude Code chose in each run, and it was given the business's format for order
  numbers, which the project doesn't have.
- **The cost** is Claude Code's own figure. With a Claude subscription, the use counts toward the plan's limits instead.

## What to keep in mind when quoting this

- **It is four runs of the same context.** Say "in our four trial runs", not "always". They show that the result is consistent for this context,
  not how others will go.
- **It is one context of modest size.** Larger ones will cost more, and we haven't measured how much more.
- **It is only the AI's cost.** It leaves out the work of modeling, a Domo plan with the CodeUp! add-on, and people's review of the code.
- **It isn't a finished deployment.** Reaching a real Catalog, a sequence for order numbers, HTTP, PostgreSQL, and a message broker are not included.
- **We have not measured it against writing the code by hand,** or against an AI without CodeUp!, so claim no savings over either.
- **Give the range,** $1.05 to $1.24, or the average with the number of runs. Don't quote only the lowest.
- **Prices and models change.** Give the date and the model with the figure.
