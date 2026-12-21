# Course plan: Example: Monte Carlo simulation

- **Slug:** `example-monte-carlo` · **Pathway:** `example-probability-to-simulation`, step 2
- **Level:** beginner · **Time:** ~0.5 h · **Status:** verified
- **Prerequisites:** `example-probability`
- **Assumes:** `python-basics` (entry), `expectation` (step 1) · **Revisits:** `variance` (step 1)
- **Teaches:** `numpy-vectorisation`, `seeded-rng`, `monte-carlo`, `standard-error`

## Connections to earlier courses

| Where | Earlier concept | How |
| --- | --- | --- |
| Lesson 1, intro | `expectation` | `<Recall course="example-probability" concept="expectation">`: an indicator's mean is $p$ |
| Lesson 1, "How accurate is it?" | `variance` (revisit) | Link to *Expectation and variance*; variance of a 0/1 variable gives the standard error |
| Exercise `standardise-array` | `variance` (revisit) | Practises std/variance again in NumPy (spaced review) |

## Module 01: Simulation with Python

1. **Monte Carlo with NumPy** (8 min). Teaches all four concepts.
   - Objectives: seeded `default_rng`; vectorise; explain the $1/\sqrt{n}$ error.
   - Interactive: quiz; exercise `standardise-array` (NumPy).

## Project

- **Estimate π by throwing darts**, with steps `pi-count-inside` and `pi-estimate`.

## Glossary

Monte Carlo method, Law of large numbers, Standard error.
