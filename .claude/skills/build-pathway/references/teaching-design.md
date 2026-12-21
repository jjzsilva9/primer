# How a Primer lesson teaches

`structuring.md` decides *what* goes in each lesson. This file decides *how the
lesson teaches it*: the order of moves on the page. `writing-style.md` covers the
sentences themselves.

The rules below come from well-replicated learning research and from how the
best interactive platforms build lessons. Sources are at the end. Follow the
rules; the sources are there so you understand why, and can make good calls in
cases the rules don't cover.

## The core idea

A lesson is a short sequence of **moves**. Each move makes the learner do or
notice one thing. Reading is not learning: a lesson where the learner only
reads has failed even if every sentence is true. Every lesson must make the
learner **predict, calculate, choose, or write code** several times.

One lesson = **one new idea** (plus whatever small facts it needs). If you need
the word "also" to describe what a lesson teaches, it is two lessons.

## Plan the moves before writing prose

Before drafting a lesson, write its move list in the course plan, one line
each. Example for a lesson on covariance matrices:

```
1. Problem: two assets, returns given for 5 days. Which pair of portfolios is riskier? (learner guesses)
2. Concrete: compute both portfolio variances directly from the 5 daily values (small table).
3. Notice: the answer depended on how the two assets moved together, not only on each one's spread.
4. Name it: covariance. Formula, each symbol tied to the table above.
5. Generalise: n assets → a matrix Σ. Show the 2×2 from step 2, then the n×n shape.
6. Worked example: portfolio variance w^T Σ w for the step-1 portfolios. Same answer as step 2.
7. Quiz: misconception "correlation 0 means the assets are independent / portfolio risk adds linearly".
8. Faded example: 3-asset case, first line of the working given, learner finishes.
9. Exercise: cov_matrix(returns) in NumPy, tested against np.cov.
10. Bridge: Σ is symmetric and has real non-negative eigenvalues — next lesson uses this for PCA.
```

If you can't write the move list, you don't yet know how to teach the idea.
Fix that before writing.

## Choosing the opening move

**Default: open with a problem the learner can attempt but probably can't
finish.** Learners who struggle with a well-chosen problem before instruction
understand the instruction better than learners given the explanation first
(productive failure; meta-analysis of 53 studies). The struggle activates what
they already know and shows them what the new idea is *for*.

Conditions for this to work, all required:
- The learner has enough background to make a real attempt. Use the concept
  ledger: the problem may only use concepts in this lesson's `assumes` plus
  everyday knowledge.
- The problem is small: answerable in 1–3 minutes, ideally as a `<Quiz>`
  ("Which is larger?", "Guess the answer", "What will this code print?").
- The lesson then explains the idea *in terms of that problem*, and resolves it.

**Open with a concrete case instead** (no question) when the idea is a pure
definition or convention with nothing to discover (notation, a library's API),
or for beginner-level courses on a brand-new topic where the learner has nothing
to attempt with.

Never open with: why the topic matters, a history lesson, a list of what the
lesson covers, or a definition.

## Concrete first, then fade to abstract

Introduce every abstract idea through a specific case the learner can picture or
compute: actual numbers, a small table, a 3-element list, a named situation.
Then say what generalises, then give the general form. Then *connect the
general form back to the concrete case explicitly* ("in our table, $x_1 = 0.02$
…"). This sequence ("concreteness fading") beats both concrete-only and
abstract-only teaching for transfer.

- Every formula appears *after* at least one worked number.
- Every symbol in a formula is tied to something already on the page.
- Keep one **running example** through the lesson (and, where natural, through the
  module). Don't switch examples just for variety — each new example costs the
  learner effort to understand before it teaches anything.

## Worked examples, then fade them

Novices learn procedures faster from studying worked examples than from solving
problems unaided (the worked-example effect), especially when examples alternate
with similar problems. But as learners gain expertise, full worked examples stop
helping and can get in the way (the expertise-reversal effect). So:

1. **Full worked example.** Every step, with the *reason* for each step in words
   ("subtract the mean so each column is centred at zero"), plus a sanity check at
   the end (units, sign, order of magnitude, a limiting case).
2. **Faded example.** Same type of problem, new numbers, with the *later* steps
   removed. The learner completes it (a `<Quiz>` with a numeric/MCQ answer, or
   the exercise starter code).
3. **Unaided problem.** In the exercise, module check or mock test.

Adjust by level (the course's `level`):
- **Beginner:** two full worked examples before fading. Spell out arithmetic.
- **Intermediate:** one full example, then fade.
- **Advanced:** skip to a faded example or a problem; give the full working in the
  quiz explanation instead. Don't walk an expert through steps they already know.

## Retrieval is the main event, not an add-on

Recalling something from memory strengthens it more than re-reading it, and the
advantage grows with time (the testing effect). Quizzes are therefore teaching
moves, not assessment. In each lesson:

- **At least two** `<Quiz>` blocks, spread through the lesson, not all at the end.
- Each quiz targets a *specific misconception* or decision point. Write wrong
  options from real errors: sign errors, off-by-one, confusing $n$ and $n-1$,
  mixing up conditional probabilities, applying a formula outside its assumptions.
  Never use joke options or obviously wrong padding.
- Explanations say why the right answer is right **and** what mistake leads to
  each tempting wrong answer.
- From the second module onwards, about 1 in 5 quiz or test questions should use
  material from *earlier* lessons or courses (spaced, interleaved retrieval). Use
  the concept ledger to choose them.

## Prompt self-explanation

After a worked example or surprising result, ask the learner to explain *why*,
in a form the page can check: "Why did the variance shrink when we added the
second asset?" as a `<Quiz>` with reasons as options. One per lesson is plenty.

## Segment the page

Learners do better when material comes in learner-paced chunks. On a page that
means:
- A `##` heading every 2–5 short paragraphs, named after the idea in that chunk
  ("Why we divide by n − 1"), not a generic label ("Overview", "Key concepts",
  "Deep dive").
- An interaction (quiz, short calculation, code to run) at least every ~400 words.
- Lessons 10–20 minutes. If the draft runs longer, split it — don't compress it.

## Cut everything that isn't teaching the idea

People learn better when interesting-but-extraneous material is removed
(coherence principle). Delete: motivational filler, history unless it explains
the idea, "fun facts", decorative analogies that need their own explanation,
caveats that don't change what the learner should do, and repeated summaries.
If a sentence could be removed and the learner would learn the same, remove it.

## Name the key parts before the hard part

When an idea has several moving parts, introduce the parts' names and what each
does *before* combining them (pre-training principle). Example: before deriving
Black–Scholes, a short section fixing what $S$, $K$, $T$, $r$, $\sigma$ are,
using the running example's numbers.

## Signal the structure

Make the organisation visible: headings that state the idea, a one-line
sentence before a multi-step derivation saying where it ends up ("We'll show
the two answers agree"), and bold only for a term at the moment it is defined.

## Lesson archetypes

Most lessons are one of these. Pick one in the plan.

| Archetype | Use for | Move pattern |
| --- | --- | --- |
| **Discover** | A concept with a reason behind it (expectation, covariance, overfitting) | Problem → concrete case → notice → name → general form → worked example → misconception quiz → faded example → bridge |
| **Procedure** | A method or algorithm (Gaussian elimination, binary search, pricing with a tree) | One-line purpose → full worked example with reasons → second example faded → learner does one → common errors quiz → exercise |
| **Model** | Building a quantitative model (a pricing model, a regression) | Situation → simplest model that could work → where it fails → refine (repeat) → final model → check against data/simulation → exercise |
| **Tool** | A library or API (pandas groupby, NumPy broadcasting) | Task the learner wants done → shortest working code → what each part does → predict-the-output quizzes on variations → gotchas → exercise |
| **Drill** | Speed skills for interviews (mental maths, quick probability) | One fast method with an example → 5–10 rapid questions with timing → the trap questions → link to the mock test |

## Assume what the ledger says — and nothing else

A lesson may rely on any concept in its `assumes` (and the pathway's
`entry_assumes`) *without re-explaining it*; recall it in one `<Recall>`
sentence at the point of use. Lessons that re-explain prerequisites are longer,
duller and inconsistent with the earlier course. But never rely on anything not
in the ledger: if you need it, it's either a missing prerequisite (fix the plan)
or part of this lesson's job (teach it).

## Projects and tests

- **Projects** apply several lessons to one realistic task with a clear output
  (a number, a plot, a working function). Each `<Step>` produces something the
  next step uses. The final step asks the learner to interpret the result in
  words (as a quiz), not just compute it.
- **Module checks / mock tests** test transfer: new situations, not the lesson's
  examples with different numbers. Mix difficulties; include interleaved
  questions from earlier modules; explanations show the fastest correct reasoning.

## Sources

- Sinha & Kapur (2021), *When problem solving followed by instruction works: evidence for productive failure*, Review of Educational Research — [doi:10.3102/00346543211019105](https://doi.org/10.3102/00346543211019105)
- Fyfe, McNeil, Son & Goldstone (2014), *Concreteness fading in mathematics and science instruction: a systematic review* — [doi:10.1007/s10648-014-9249-3](https://doi.org/10.1007/s10648-014-9249-3)
- Worked-example effect and fading — [overview](https://en.wikipedia.org/wiki/Worked-example_effect); Kalyuga (2007), *Expertise reversal effect and its implications for learner-tailored instruction* — [doi:10.1007/s10648-007-9054-3](https://doi.org/10.1007/s10648-007-9054-3)
- Roediger & Karpicke (2006), *Test-enhanced learning* — [doi:10.1111/j.1467-9280.2006.01693.x](https://doi.org/10.1111/j.1467-9280.2006.01693.x); Karpicke (2025), *Retrieval-based learning* review — [PDF](https://learninglab.psych.purdue.edu/downloads/2025/2025_Karpicke_Retrieval_Based_Learning_Review.pdf)
- Mayer, *Research-based principles for designing multimedia instruction* (coherence, signalling, segmenting, pre-training, personalisation) — [PDF](https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf)
- Design inspiration (not to be copied or named in the site): problem-first interactive lessons — [How Brilliant teaches math](https://brilliant.org/resources/choosing-brilliant/how-brilliant-teaches-math/), [Solving Equations design notes](https://blog.brilliant.org/solving-equations/); very short lessons that interleave prose with runnable prompts and assume recall of earlier lessons — [Andy Matuschak's notes on Execute Program](https://notes.andymatuschak.org/Execute_Program).
