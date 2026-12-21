# Pathway plan: Example pathway: from probability to simulation

- **Slug:** `example-probability-to-simulation` → `src/content/pathways/example-probability-to-simulation.yaml`
- **Goal:** estimate probabilities and expectations by simulation in NumPy, and know how accurate the estimate is.
- **Depth:** overview (kept tiny on purpose: it's a showcase) · **Level:** beginner · **Time:** ~1 h
- **Audience / entry knowledge (`entry_assumes`):** `python-basics`, `high-school-algebra`
- **Strands:** intuition + maths (light), Python practice, one project, one mock test
- **Notation:** $\Omega$ sample space; $P$; $\mathbb{E}$, $\operatorname{Var}$; $\hat p_n$ estimate from $n$ samples.
- **Approved:** ✅

## Status

| Step | Course | Title | Hours | Status | Shared? |
| --- | --- | --- | --- | --- | --- |
| 1 | `example-probability` | Example: Probability & Python | 0.5 | verified | — |
| 2 | `example-monte-carlo` | Example: Monte Carlo simulation | 0.5 | verified | — |

Statuses: `planned` → `planned-in-detail` (course plan written) → `built` (content written) → `verified` (`npm run check` green).
"Continue my pathway" resumes at the first row that isn't `verified`.

## Courses

### 1. `example-probability`: Example: Probability & Python
- **Why here:** simulation estimates expectations, so learn what probability and expectation are first.
- **Prerequisites:** none
- **Teaches:** `sample-space`, `probability-rules`, `random-variable`, `expectation`, `variance`
- **Assumes:** `python-basics`, `high-school-algebra` (entry)
- **Modules:** 01 Probability foundations (events and rules; expectation and variance)
- **Capstone / test:** mock test "Probability sprint" (5 min, MCQ + numeric)
- **Course plan:** `course-plans/courses/example-probability.md`

### 2. `example-monte-carlo`: Example: Monte Carlo simulation
- **Why here:** with expectation and variance in hand, let the computer do the averaging, and measure its error.
- **Prerequisites:** `example-probability`
- **Teaches:** `numpy-vectorisation`, `seeded-rng`, `monte-carlo`, `standard-error`
- **Assumes:** `python-basics` (entry), `expectation` (step 1)
- **Revisits:** `variance` (step 1). It is used for the standard error and in the standardising exercise.
- **Modules:** 01 Simulation with Python (Monte Carlo with NumPy)
- **Capstone / test:** project "Estimate π by throwing darts" (2 steps)
- **Course plan:** `course-plans/courses/example-monte-carlo.md`

## Ledger check

| Step | Assumes / revisits | Satisfied by |
| --- | --- | --- |
| 1 | python-basics, high-school-algebra | entry_assumes |
| 2 | python-basics | entry_assumes |
| 2 | expectation, variance (revisit) | step 1 |

No concept is taught twice. `npm run check:content` passes.

## Coverage

| Source | Chapter / section | → Course / module | Notes |
| --- | --- | --- | --- |
| Grinstead & Snell, *Introduction to Probability* | Ch 1 Discrete probability distributions | example-probability / 01-foundations | Order and scope only |
| Grinstead & Snell | Ch 6 Expected value and variance | example-probability / 01-foundations | |
| Grinstead & Snell | Ch 2–5, 7–12 | skipped | Out of scope for an overview showcase |
| NumPy random sampling docs | Generator API | example-monte-carlo / 01-simulation | API conventions |

## Sources

- Charles M. Grinstead & J. Laurie Snell, *Introduction to Probability*: https://math.dartmouth.edu/~prob/prob/prob.pdf
- NumPy random sampling documentation: https://numpy.org/doc/stable/reference/random/index.html
