# Primer content format — complete reference

The zod schemas in `src/content.config.ts` are the source of truth; this file
shows every field with working examples. The example course in
`src/content/courses/example-probability/` uses every feature — copy from it.

```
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
draft: false                                    # optional, hides the course
prerequisites:                                  # optional, Markdown strings
  - Calculus (derivatives, integrals)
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
- No `import` lines needed: `Quiz`, `Exercise`, `Callout`, `Step` are injected.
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
