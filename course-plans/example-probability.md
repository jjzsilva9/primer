# Course plan: Example: Probability & Python

- **Slug:** `example-probability`
- **Level:** beginner · **Goal:** showcase every Primer feature · **Time:** ~1 hour
- **Assumptions:** learner knows basic Python and high-school algebra.
- **Status:** ✅ approved · ✅ generated · ✅ `npm run check` green

## Sources (scope and order only — all content is original)

| Source | Link | Used for |
| --- | --- | --- |
| Grinstead & Snell, *Introduction to Probability* | https://math.dartmouth.edu/~prob/prob/prob.pdf | Order of topics (ch. 1, 6) |
| NumPy random sampling docs | https://numpy.org/doc/stable/reference/random/index.html | Generator API conventions |

## Notation

$\Omega$ sample space; $P$ probability; $\mathbb{E}$, $\operatorname{Var}$; $\mu$ mean; $n$ sample size.

## Module 1 — Probability foundations

1. **Events and probability** (6 min)
   - Objectives: describe $\Omega$ and events; use complement and addition rules.
   - Interactive: code block (enumerate dice), table, tip callout, single-answer quiz.
2. **Expectation and variance** (8 min)
   - Objectives: compute $\mathbb{E}[X]$, $\operatorname{Var}(X)$; implement both.
   - Interactive: multi-answer quiz; exercise `expectation-and-variance`
     (pure Python; 5 tests incl. 1 hidden; 3 hints).

## Module 2 — Simulation with Python

1. **Monte Carlo with NumPy** (8 min)
   - Objectives: seeded `default_rng`; vectorise; explain $1/\sqrt{n}$ error.
   - Interactive: quiz; exercise `standardise-array` (NumPy).

## Projects

- **Estimate π by throwing darts** — steps: `pi-count-inside`, `pi-estimate`.

## Mock tests

- **Probability sprint** — 5 min, 5 questions (2 MCQ incl. one multi-answer, 3 numeric
  incl. fraction input and % tolerance), pass mark 60%.

## Glossary

Sample space, Event, Probability, Expectation, Variance, Standard deviation,
Monte Carlo method, Law of large numbers.

## Size

2 modules · 3 lessons · 4 exercises · 1 project · 1 mock test · ~1 hour
