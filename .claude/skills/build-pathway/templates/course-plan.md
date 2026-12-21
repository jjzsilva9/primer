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
   - Archetype: **Discover**. Running example: estimating P(two dice sum to 7), true value 1/6.
   - Moves:
     1. Problem (quiz): roll two dice 100 times; how close to 1/6 will the fraction of 7s be? (0.01 / 0.04 / 0.1)
     2. Concrete: simulate 100 rolls with a seeded `default_rng`; show the fraction (e.g. 0.19).
     3. Notice: rerun with new seeds and the answer moves. Show 5 runs side by side.
     4. Name it: this is a **Monte Carlo** estimate. Recall expectation: the mean of the 0/1 indicator is p.
     5. Generalise: the spread of the estimate is the **standard error** √(p(1−p)/n). Tie p and n to the dice.
     6. Worked example: n = 100 gives about 0.037, so answer 2 was right. n = 10,000 gives about 0.0037.
     7. Quiz (misconception "4× the samples halves the error… or quarters it?"): choose the factor.
     8. Faded example: how many rolls for an error of 0.001? Learner finishes √ step.
     9. Exercise: `standardise-array` (vectorised NumPy, revisits variance).
     10. Bridge: the project estimates π the same way.

## Project

- **Estimate π by throwing darts**, with steps `pi-count-inside` and `pi-estimate`.

## Glossary

Monte Carlo method, Law of large numbers, Standard error.
