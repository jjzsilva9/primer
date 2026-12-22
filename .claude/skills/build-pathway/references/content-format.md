# Primer content format — complete reference

The zod schemas in `src/content.config.ts` are the source of truth. This file
shows every field with working examples. The example pathway
(`src/content/pathways/example-probability-to-simulation.yaml` and its two
courses) uses every feature, so copy from it.

```
src/content/concepts.yaml                 concept registry (shared by everything)
src/content/pathways/<pathway-slug>.yaml  ordered list of courses
src/content/courses/<course-slug>/
├── course.yaml
├── glossary.yaml                         (optional)
├── modules/
│   ├── 01-<module>/
│   │   ├── module.yaml
│   │   ├── 01-<lesson>.mdx
│   │   └── 02-<lesson>.mdx
│   └── 02-<module>/...
├── exercises/<exercise-id>.yaml          (referenced by <Exercise id="...">)
├── projects/01-<project>.mdx             (optional)
└── tests/<test-id>.yaml                  (optional)
```

URL slugs come from folder/file names with any `NN-` prefix removed.
Ordering comes from the `order` field (unique within the parent).

---

## concepts.yaml: the concept registry

A YAML list. Every id used in `teaches`, `assumes`, `revisits` or
`entry_assumes` must be registered here first.

```yaml
- id: conditional-probability          # kebab-case, specific, stable
  name: Conditional probability        # shown on course and pathway pages
  description: P(A|B), the multiplication rule and independence.
- id: python-basics                    # entry knowledge is registered too
  name: Python basics
  description: Variables, functions, lists, loops.
```

Choose the grain so that roughly one concept maps to one lesson or a pair of
lessons. `probability` is too coarse and `chapter-3` is meaningless. Group the
file with comments per course.

## The concept ledger

| Field | Where | Meaning |
| --- | --- | --- |
| `teaches` | lesson frontmatter (preferred), `module.yaml`, `course.yaml` | Concepts introduced here. Within a course, each concept is declared by one lesson or module. `course.yaml` `teaches` is the planned summary, used for draft stubs. |
| `assumes` | `course.yaml` (usually), module, lesson | Concepts needed before starting. They must be taught by an earlier course in every pathway containing this course, or be in that pathway's `entry_assumes`. |
| `revisits` | `course.yaml` | Concepts taught by an earlier course that this course deliberately practises again (spaced review). Use them with `<Recall>`. |
| `prerequisites` | `course.yaml` | Course slugs to finish first. Shown as "Before this course" and "Builds on". Must not form cycles. |
| `entry_assumes` | pathway | Concepts the learner should know before step 1. |
| `builds_on` | pathway | Pathways to finish first. Their courses count as already taken and can't be repeated as steps. Use it when several pathways would start with the same courses. |

`npm run check:content` errors if:
- an id is unknown;
- prerequisites form a cycle;
- a pathway step assumes or revisits something that is neither taught by an
  earlier step nor in `entry_assumes`;
- two steps of the same pathway teach the same concept;
- a course both teaches and revisits a concept.

It warns if a prerequisite course isn't earlier in the pathway, or if the same
concept is taught by two courses anywhere. `npm run ledger` prints the whole map.

## pathways/<slug>.yaml

```yaml
title: Quant interview preparation
description: >-                       # Markdown, shown on cards and the pathway page
  Probability, statistics, mental maths and markets for trading interviews.
level: intermediate                   # beginner | intermediate | advanced
goal: Pass the maths and probability rounds of quant trading interviews.
depth: solid                          # overview | solid | comprehensive
estimated_hours: 35                   # optional; otherwise summed from courses
accent: "#b45309"                     # optional
order: 1                              # order on the home page
draft: false
entry_assumes: [high-school-algebra, python-basics]
steps:                                # in learning order; a course may appear in several pathways
  - course: qi-probability
    why: Every later course leans on probability, so it comes first.
  - course: qi-mental-maths
    why: Speed drills once the probability rules are second nature.
  - course: qi-markets
    why: Applies expectation and variance to pricing and market making.
sources:                              # what shaped the pathway as a whole
  - title: Some Textbook
    author: A. Author
    url: https://example.org/book
    kind: textbook
    note: Chapters 1–6 shaped steps 1–2.
```

Pages: `/pathways/` and `/pathways/<slug>/`. The home page groups courses by
pathway. Courses that aren't in any pathway appear under "Other courses".

## course.yaml

```yaml
title: Quant Interview Prep                     # required
subtitle: Probability, mental maths and markets for trading interviews   # optional, shown on cards
description: >-                                 # required, Markdown + $maths$ allowed
  A focused course for quantitative trading and research interviews...
level: intermediate                             # beginner | intermediate | advanced
estimated_hours: 25                             # optional
tags: [probability, interviews]                 # optional
accent: "#0f766e"                               # optional CSS colour for the card/header
order: 1                                        # optional, catalogue order (default 100)
draft: false                                    # optional; hides the course (use for planned stubs)
prerequisites: [qi-probability]                 # optional, course slugs to finish first
background:                                     # optional, free-text knowledge not covered by any course
  - Calculus (derivatives, integrals)
# Concept ledger (ids from src/content/concepts.yaml)
teaches: []                                     # optional summary; lessons declare where each concept is taught
assumes: [expectation, variance, high-school-algebra]
revisits: [conditional-probability]             # spaced review of earlier material
sources:                                        # cite every source used to shape the course
  - title: A Practical Guide to Quantitative Finance Interviews
    author: Xinfeng Zhou
    url: https://example.org/book-page          # canonical publisher/author/course page
    kind: textbook   # textbook | course | lecture-notes | paper | article | video | website | other
    note: Shaped the order of the probability and brainteaser modules.
```

## glossary.yaml

```yaml
terms:
  - term: Expected value
    definition: The probability-weighted average, $\mathbb{E}[X] = \sum_x x\,P(X=x)$.
    see_also: [Variance]          # other term names; linked if they exist
```

Entries are sorted alphabetically. Link to a term with its slug (lowercase,
non-alphanumerics → `-`): `[expected value](/courses/<course>/glossary/#expected-value)`.

## modules/NN-name/module.yaml

```yaml
title: Probability foundations
order: 1
description: Sample spaces, events and conditional probability.   # optional
```

## Lessons — modules/NN-name/NN-lesson.mdx

```mdx
---
title: Conditional probability
order: 2
minutes: 15
summary: Updating probabilities when you learn something.      # optional, shown in lists
objectives:                                                     # required, 2–4 items
  - Compute $P(A \mid B)$ from a table or tree
  - Apply Bayes' rule to a diagnostic-test problem
draft: false                                                    # optional
teaches: [conditional-probability, bayes-rule]                  # concept ids introduced here
assumes: []                                                     # optional, extra lesson-specific needs
---

Intuition paragraph...

$$
P(A \mid B) = \frac{P(A \cap B)}{P(B)}
$$

## Worked example

...

<Quiz
  question="A test is 99% accurate and the disease affects 1% of people. You test positive. Roughly what is the chance you have it?"
  options={["99%", "90%", "50%", "1%"]}
  answer={2}
  explanation="Of 10,000 people, 100 are ill (99 test positive) and 9,900 are healthy (99 test positive). So $99/198 = 50\%$."
/>

<Exercise id="qf-bayes-update" />
```

Rules for MDX bodies:
- No `import` lines needed: `Quiz`, `Exercise`, `Callout`, `Step`, `Recall` are injected.
- The lesson title and objectives are rendered by the layout — don't repeat them as a heading. Start with prose; use `##` for sections.
- Maths: `$...$` inline, `$$...$$` display (on their own lines). `<`, `{`, `}` inside maths are fine.
- Outside maths and code, MDX treats `{` `}` and `<` as JSX: write `\{`, `\}`, `&lt;` if you need them literally in prose.
- Fenced code blocks get syntax highlighting (```` ```python ````). Code blocks are read-only examples; use `<Exercise>` for runnable/graded code.
- Internal links are root-relative without the base path: `[next lesson](/courses/<course>/<module>/<lesson>/)`.

### `<Quiz>`

| Prop | Type | Notes |
| --- | --- | --- |
| `question` | string | Markdown + maths. |
| `options` | string[] | ≥ 2. Inline Markdown + maths. |
| `answer` | number \| number[] | 0-based index. An array makes it "select all that apply" (checkbox UI + Check button). |
| `explanation` | string | Shown after a correct answer or "Show answer". Always include it. |
| `id` | string | Optional stable id for progress; defaults to a hash of the question. |
| `multi` | boolean | Optional: force checkbox UI for a single correct answer. |

Single-answer quizzes give instant feedback on click; wrong answers can be retried.

**Escaping** — `question="..."` / `explanation="..."` are JSX string attributes:
backslashes are literal, so write `$\frac{1}{2}$`. They can't contain `"`; use
curly quotes “ ” or `'`. Inside `options={[ ... ]}` you are in JavaScript, so
double backslashes: `"$\\frac{1}{2}$"`, or use `String.raw`: ``options={[String.raw`$\frac12$`, ...]}``.
`question={"..."}` (JS string) also needs doubled backslashes.

### `<Exercise id="...">`

Embeds `exercises/<id>.yaml`. The id must exist (checked) and be unique across the repo.

### `<Recall>`: link back instead of re-teaching

```mdx
<Recall course="qi-probability" concept="expectation">
$\mathbb{E}[X]$ is the probability-weighted average of $X$, and it is linear:
$\mathbb{E}[aX + bY] = a\mathbb{E}[X] + b\mathbb{E}[Y]$.
</Recall>
```

This renders a "Recall · Expectation" box with a 1–3 sentence reminder you write
yourself, and a link to the lesson in `course` whose frontmatter `teaches` the
concept. The build fails if that course doesn't teach the concept. The checker
warns if `course` is neither a prerequisite nor an earlier step in a shared
pathway. Use it the first time a lesson leans on earlier material, and for every
`revisits` concept. Optional `title="..."` overrides the concept name.

### `<Callout>`

```mdx
<Callout type="tip" title="Use the complement">
"At least one" questions are easier as $1 - P(\text{none})$.
</Callout>
```

`type`: `note` (default) | `tip` | `warning` | `insight`. `title` optional.
Leave a blank line around Markdown lists inside a Callout.

---

## Exercises — exercises/<id>.yaml

```yaml
title: Bayes' rule for a diagnostic test
difficulty: medium                 # easy | medium | hard
prompt: |                          # Markdown + maths
  Write `posterior(prior, sensitivity, specificity)` returning
  $P(\text{ill} \mid +)$ for a positive test.
packages: []                       # extra micropip packages only; numpy/pandas/scipy imports load automatically
starter: |
  def posterior(prior, sensitivity, specificity):
      # P(+) = P(+|ill)P(ill) + P(+|healthy)P(healthy)
      pass
solution: |
  def posterior(prior, sensitivity, specificity):
      p_pos = sensitivity * prior + (1 - specificity) * (1 - prior)
      return sensitivity * prior / p_pos
tests:
  - name: textbook-style case gives 50%
    code: |
      import math
      got = posterior(0.01, 0.99, 0.99)
      assert got is not None and math.isclose(got, 0.5), f"expected 0.5, got {got}"
  - name: perfect test gives certainty
    code: |
      assert posterior(0.2, 1.0, 1.0) == 1.0
  - name: extreme prior
    hidden: true                   # name hidden in the UI ("Hidden test 3")
    code: |
      import math
      assert math.isclose(posterior(0.5, 0.9, 0.9), 0.9)
hints:
  - Start from the definition $P(A \mid B) = P(A \cap B) / P(B)$.
  - "$P(+)$ has two parts: true positives and false positives."
  - "`p_pos = sensitivity * prior + (1 - specificity) * (1 - prior)`"
```

How grading works (`src/lib/harness.py`): the learner's code runs in a fresh
namespace; each test's `code` then runs in a copy of that namespace. A test passes
if it raises nothing. Assertion messages are shown to the learner, so make them
helpful (`f"expected {want}, got {got}"`). `print` output from the learner's code is
shown; test output is suppressed.

Checklist:
- `solution` passes every test; `starter` fails at least one (`npm run check:exercises`).
- Starter defines the required function names with `pass`/placeholder returns so
  failures are assertion messages, not `NameError`s.
- Guard against `None` before comparing (`got is not None and ...`) for clearer messages.
- Deterministic: seed RNGs (`np.random.default_rng(seed)`), no network, no files, no `input()`.
- Fast: each run well under the 20 s browser timeout (`site.config.mjs`).
- YAML: use `|` block scalars for code; quote hints/strings that start with `` ` ``, `"`, `{`, `[`, `*`, `&`, `!` or contain `: `.

---

## Projects — projects/NN-name.mdx

```mdx
---
title: Price an option by simulation
order: 1
summary: Build a Monte Carlo pricer step by step and compare it with Black–Scholes.
difficulty: medium         # easy | medium | hard
minutes: 45
skills: [numpy, monte-carlo]
---

Short intro: what you'll build and why.

<Step title="Simulate terminal prices">
Explain the step.

<Exercise id="qf-mc-terminal-prices" />
</Step>

<Step title="Discount the payoff">
...

<Exercise id="qf-mc-discounted-payoff" />
</Step>
```

Steps are numbered automatically. A project's progress = its exercises passed, so
every step should contain an `<Exercise>`. Later steps may re-include earlier
helper functions in their starter code (each exercise runs independently).

---

## Module checks and course tests

Every module should end with a **check**. Use either a final short "Review" lesson
with 3–5 `<Quiz>` blocks, or a small mock test named after the module
(`tests/<module>-check.yaml`, 5–10 questions, 8–15 minutes, `order` matching the
module). Include 1–2 questions that interleave earlier modules. Every course
should end with a capstone **project** and/or a course-level mock test
(15–30 questions).

## Mock tests — tests/<id>.yaml

```yaml
title: Mental maths sprint
description: Ten quick-fire questions. No calculator.     # optional, Markdown
order: 1                       # order on the tests page
duration_minutes: 8
pass_mark: 70                  # percent
shuffle: true                  # shuffle question order each attempt
questions:
  - type: mcq
    prompt: Which is larger, $2^{10}$ or $10^3$?
    options: ["$2^{10}$", "$10^3$", "They are equal"]
    answer: 0                  # or [0, 2] for select-all-that-apply
    explanation: $2^{10} = 1024 > 1000$.
    points: 1                  # optional, default 1
  - type: numeric
    prompt: What is $17 \times 23$?
    answer: 391
    explanation: $17 \times 23 = 20 \times 23 - 3 \times 23 = 460 - 69 = 391$.
  - type: numeric
    prompt: Probability that two fair dice sum to 7?
    answer: 0.1666667
    tolerance: 0.001           # absolute tolerance (default: exact to 1e-9)
    display_answer: 1/6        # how the answer is shown in the review
    explanation: 6 of 36 outcomes.
  - type: numeric
    prompt: Estimate $\sqrt{50}$ to within 1%.
    answer: 7.0710678
    tolerance_pct: 1           # relative tolerance in percent
    unit: ""                   # optional unit label shown next to the input
    explanation: $\sqrt{49} = 7$, and $\sqrt{50} \approx 7 + 1/14 \approx 7.07$.
```

Learners can type decimals, scientific notation, thousands separators or
fractions (`3/8`). Every question should have an `explanation`. Use
`tolerance`/`tolerance_pct` whenever rounding is reasonable.

YAML and LaTeX: plain scalars (`prompt: What is $\frac{1}{2}$?`), single-quoted
strings and block scalars (`|`, `>-`) keep backslashes literally — prefer them.
In double-quoted strings backslashes must be doubled (`"$\\frac{1}{2}$"`).
Quote any string that starts with `[`, `{`, `` ` `` or contains `: `.

---

## Validation

```bash
npm run check:content     # schemas + cross-file checks
npm run check:exercises   # every exercise: solution passes, starter fails
npm run build             # also validates <Quiz> props and <Exercise> ids
```
