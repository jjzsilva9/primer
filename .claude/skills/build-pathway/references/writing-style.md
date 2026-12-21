# Writing Primer lessons

`teaching-design.md` decides the order of moves in a lesson. This file is about
the sentences. Read both before writing.

The learner is reading alone, on a screen, with nobody to ask. They will follow
the text exactly as written. Your job is to make each sentence one they can
follow and use — not to sound like a textbook, a teacher, or an assistant.

## The standard

Write like a good tutor explaining at a whiteboard to one strong student:
specific, unhurried, no throat-clearing, every sentence either moving the idea
forward or making the learner do something. Then edit it like a technical
editor who charges by the word.

Test every paragraph with three questions:
1. **What does the learner know after this paragraph that they didn't before?**
   If nothing, delete it.
2. **Could they act on it?** (compute, predict, choose, write code). If it's
   only description, add the example that makes it usable, or cut it.
3. **Would a domain expert reading over their shoulder wince?** (vague, wrong,
   overstated, oversimplified without saying so). Fix it.

## Prose rules

**Lead with the specific.** Start a section with the example, the number, the
problem or the claim — never with framing about the topic.

**One idea per paragraph, stated in its first sentence.** The rest of the
paragraph supports, illustrates or qualifies that sentence.

**Use the same word for the same thing.** Once you've called it "the portfolio
weight", don't later call it "the allocation", "the proportion" and "the
share" for variety. To a learner, a new word means a new thing.

**Give "this" and "it" a noun.** "This ratio is the Sharpe ratio", not "This is
important". If the referent is more than a sentence back, repeat the noun.

**Example before name.** Show the thing, then name it: "Notice that we divided
the excess return by its volatility. That quotient is the **Sharpe ratio**."

**Say why, then what.** "To compare strategies with different risk, we divide by
volatility" beats "We now divide by volatility. This allows comparison."

**Answer the question the learner is about to ask.** When a step looks
arbitrary, ask it out loud and answer it: "Why $n-1$ and not $n$? Because …".

**Quantify instead of intensifying.** Not "much faster" but "about 40 times
faster on 10⁶ rows". Not "very sensitive" but "a 1% change in σ moves the price
by 4%". Every adjective that could be a number should be a number.

**Be exact about uncertainty, once.** State the assumption or limitation where
it matters ("This assumes returns are independent from day to day; real returns
aren't, which is why…"). Don't spread hedges ("generally", "typically", "can
often") across every sentence.

**Prose for reasoning, lists for parallel items.** A derivation or argument is
connected prose: each sentence follows from the last. Use a list only for
genuinely parallel, separable items (steps of a procedure, a set of assumptions,
options to compare). Never turn an explanation into bullet fragments.

**Short, varied sentences; plain words.** Prefer "use" to "utilise", "about" to
"approximately", "shows" to "demonstrates". Average sentence under ~20 words,
but vary the length — uniform medium sentences read as machine-made.

**Second person, active voice, present tense.** "You divide by the volatility",
"NumPy broadcasts the array". British or American spelling consistently —
match the user.

**Formatting is for the learner, not decoration.** Bold only a term at the
point it's defined. Italics for a word used as a word, or rare emphasis. No
emoji. No headings like "Key takeaways", "Overview", "Conclusion", "Deep dive".
At most two `<Callout>`s per lesson, each with a concrete point.

## Patterns that make text read as machine-written

These are habits of language models (and of padded human writing). They waste
the learner's attention and erode trust in the content. `npm run lint:prose`
flags many of them automatically; the rest you must catch yourself.

| Pattern | Example | Write instead |
| --- | --- | --- |
| Importance framing | "Covariance plays a crucial role in portfolio theory." | Show the role: "Two portfolios with identical volatilities can differ in risk by 2× — the difference is covariance." |
| Throat-clearing / signposting | "In this lesson, we'll explore…", "Let's dive in", "Now let's take a look at…" | Start with the first real sentence. |
| Grandiose or vague words | delve, crucial, vital, pivotal, powerful, robust, seamless, leverage, landscape, realm, journey, unlock, harness, tapestry, testament, intricate, nuanced, game-changer | The plain specific word, or nothing. |
| Negative parallelism | "It's not just a formula — it's a way of thinking." | Say the one thing that's true. |
| Rule of three padding | "fast, efficient, and scalable"; three examples where one does the job | One precise claim. Lists of three only when there are exactly three things. |
| Section-ending summary | "In summary, covariance tells us…" right after explaining covariance | Delete. The bridge (last move) points forward instead. |
| Rhetorical question pile-up | "But what does this mean? And why should we care?" | At most one question, and only one the learner would actually ask. |
| Empty transition | "Furthermore", "Moreover", "Additionally", "It's worth noting that", "Importantly" | Start with the point. If the link matters, name it ("Because of this…"). |
| Reassurance and cheerleading | "Don't worry, it's simpler than it looks!", "Great job!" | Make it simple; let the feedback be specific ("Right: the minus sign comes from…"). |
| False balance / hedging stack | "This can sometimes potentially be useful in certain cases." | State when it's useful. |
| Synonym cycling | variance / spread / dispersion / variability in one paragraph | One term, defined once. |
| Imagine-openers | "Imagine you're a trader…" (every lesson) | A concrete situation stated directly: "A trader holds £1m in two stocks." Use sparingly. |
| Generic examples | "a company", "some data", "a value x" | Named, numerical, plausible: "daily returns of 0.4%, −1.1%, 0.7%". |
| Over-bulleting | An explanation chopped into 6 bullet fragments | Connected prose. |
| Em-dash habit | Three em dashes in a paragraph | Use full stops, commas or colons. One em dash per section at most. |
| Bold everywhere | **Key** **phrases** **bolded** for emphasis | Bold only at definition. |

## Before and after

**Before (typical generated text):**

> Covariance is a crucial concept in finance that plays a vital role in portfolio
> management. In this lesson, we'll delve into what covariance is and why it's so
> important. Simply put, covariance measures how two variables move together. It's
> not just a number — it's a powerful tool for understanding risk. Let's dive in!

**After:**

> Two stocks each have a daily volatility of 2%. Put half your money in each and the
> portfolio's volatility can be anything from 0% to 2%, depending on one number:
> how the two stocks move together. That number is the **covariance**.

The second version is shorter, contains a fact the learner can check, poses a
puzzle (why 0% to 2%?), and defines the term at the moment it's needed.

**Before (explanation as bullets):**

> - Subtract the mean
> - This centres the data
> - Then multiply the deviations
> - Positive product = same direction

**After:**

> Subtract each stock's mean return, so every day's value says how far that day was
> above or below average. Multiply the two stocks' deviations day by day: the
> product is positive on days they moved the same way and negative on days they
> moved opposite ways. The average of those products is the covariance.

## Connecting to earlier courses (pathway coherence)

A pathway should read like one long, well-planned course, not a stack of
separate books.

- **Never re-teach** what an earlier course in the pathway taught. At the first
  point a lesson relies on it, add a `<Recall course="…" concept="…">` with a 1–3
  sentence reminder *in the new context*, then move on.
- **Name the bridge.** A course's first lesson says in one or two sentences what
  it builds on and what it adds ("You can already compute an expectation by hand.
  Here the computer does the averaging, and you'll measure how wrong it is.").
- **Keep notation, terms and running examples** consistent with earlier courses.
  Introduce any new notation explicitly; never silently change a symbol's meaning.
  Record notation decisions in the pathway plan.
- **Spaced review.** For each `revisits` concept, add a short `<Recall>` and
  questions that need it in the new setting. Module checks and course mock tests
  include about 1 in 5 interleaved questions from earlier courses.
- **Look ahead sparingly.** "We'll prove this in *Stochastic processes*" is fine;
  depending on later material is not (the ledger check catches it).

## Maths

- Every display formula is introduced by a sentence saying what it computes, and
  followed by one saying what each new symbol is (tied to the running example).
- Show the intermediate step a strong student would write. Skip only steps that a
  learner at this level does without thinking.
- End calculations with a sanity check: units, sign, size, a limiting case
  ("if the correlation is 1, this gives back σ₁ + σ₂ — as it should").
- Rigour by level: **beginner** — intuition and numbers, state results, prove only
  when the proof *is* the intuition; **intermediate** — state assumptions, sketch
  derivations, show where results break; **advanced** — full derivations or proof
  sketches, edge cases, cite literature.

## Code

- Code in lessons is runnable and short (≤ 15 lines). Show output in a comment or
  a following block.
- Explain what code *does* in terms of the idea ("`returns - returns.mean(axis=0)`
  centres each column"), not line-by-line syntax narration.
- "Predict the output" quizzes on small variations teach more than further prose.

## Quizzes and feedback

- Question stems are complete and specific, with numbers where possible.
- Wrong options are real mistakes. Explanations name the mistake behind each
  tempting wrong answer.
- Feedback is about the maths, not the learner: "Right — the cross term doubles
  because Σ is symmetric", never "Great job!".

## Exercises

- One skill per exercise. The prompt states the function signature, inputs,
  outputs and constraints, with one worked input/output example.
- Starter code: signature, docstring, `pass`, and a small `print(...)` call so Run
  shows something.
- Tests go from simplest case to edge cases; failure messages say what was
  expected and what was received.
- Hints go from a conceptual nudge to nearly the answer, in 2–4 steps.

## Interview-prep courses

Weight practice heavily: shorter lessons (Drill archetype), more quizzes, numeric
mock tests with tight time limits, "fast method" callouts (estimation, symmetry,
complements, expected-value tricks). Explanations show the *fastest* correct
reasoning.

## Originality

Write every explanation, example, exercise and question yourself. Sources inform
*what* to teach and in *what order*; they are cited as further reading. Never copy
or lightly reword their text, problems or figures.
