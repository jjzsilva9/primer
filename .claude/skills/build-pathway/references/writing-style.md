# Writing style for Primer lessons

The learner is reading on a screen, alone, between other commitments. Every
paragraph should earn its place.

## Shape of a lesson (10–20 minutes)

1. **Hook / intuition (1–2 short paragraphs).** Why this matters, a concrete
   picture or question. No definitions yet.
2. **The idea, stated precisely.** Definition, formula or theorem in display maths,
   with every symbol explained in the sentence around it.
3. **Worked example.** Numbers, not just symbols. Show the steps a strong student
   would write, including the sanity check at the end.
4. **Check understanding.** A `<Quiz>` targeting the most common misconception
   (make the wrong options *plausible* mistakes, and explain why they're wrong).
5. **Practice.** An `<Exercise>` when there's a computation, algorithm or
   simulation worth automating.
6. **Bridge.** One or two sentences linking to the next lesson, project or test.

Use `##` section headings every few paragraphs. Use `<Callout type="tip">` for
tricks, `"warning"` for classic pitfalls, `"insight"` for the one idea to remember.
At most two callouts per lesson.

## Connecting to earlier courses (pathway coherence)

A pathway should read like one long, well-planned course rather than a stack
of separate books.

- **Never re-teach** what an earlier course in the pathway teaches. At the first
  point a lesson relies on it, add a `<Recall course="…" concept="…">` with a
  1–3 sentence reminder in the *new* context. Then move on. Learners who need more
  follow the link.
- **Name the bridge.** Open each course's first lesson by saying what it builds on
  and what it adds ("You can already compute expectations by hand. Now the computer
  does the averaging."). The pathway step's `why` and the course `description` say
  the same in one line.
- **Reuse notation, examples and running datasets** from earlier courses where
  natural. Continuity helps memory. Introduce new notation explicitly.
- **Spaced review.** For each `revisits` concept, add a short `<Recall>` and a
  couple of questions or exercise tests that need it in the new setting. Module
  checks and course mock tests should include some interleaved questions from
  earlier courses (about 1 in 5).
- **Look ahead sparingly.** It's fine to say "we'll prove this in *Course X*", but
  don't depend on later material. The ledger check will catch it.

## Voice

- Concise, direct, second person ("you"). British or American spelling consistently
  — match the user.
- Short sentences. Prefer concrete over abstract, examples over adjectives.
- Define a term the first time it's used (bold it) and add it to the glossary.
- Don't pad: no "In this lesson we will…" (objectives are already shown), no
  "In conclusion".
- Be honest about difficulty and about approximations.

## Maths rigour by level

- **Beginner:** intuition and worked numbers first; state results, prove only when
  the proof *is* the intuition. Avoid notation that isn't needed.
- **Intermediate:** state assumptions explicitly, sketch derivations, show where
  results break.
- **Advanced:** full derivations or proof sketches, edge cases, links to the
  literature (cite in `sources`).

Always: consistent notation across the course (decide it in the plan), units where
relevant, and a numerical sanity check for formulas.

## Interview-prep courses

Weight practice heavily: shorter lessons, more quizzes, numeric mock tests with
tight time limits, "fast method" callouts (estimation, symmetry, complements,
expected-value tricks), and a final mixed mock test. Explanations in tests should
show the *fastest* correct reasoning.

## Exercises

- One skill per exercise. Prompt states the function signature, inputs, outputs
  and any constraints (e.g. "no loops").
- Starter code: signature + docstring/comments + `pass`. Include a small
  `print(...)` example call so Run shows something useful.
- Tests progress from the simplest case to edge cases; messages say what was
  expected and what was received.
- Hints go from conceptual nudge to near-solution.

## Originality

Write every explanation, example, exercise and question yourself. Sources inform
*what* to teach and in *what order*; they are cited as further reading. Never copy
or lightly reword their text, problems or figures.
