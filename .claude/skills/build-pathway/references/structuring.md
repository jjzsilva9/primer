# Structuring and sizing: turning goals and sources into pathways

This guide decides **how much** to build and **where to cut**. Read it before
writing a pathway plan. The rules borrow from how large learning platforms
organise material (see "Design inspiration" at the end). They are adapted to
Primer, and no platform's content or wording is copied.

## The hierarchy in Primer

| Level | Primer unit | Typical size | Ends with |
| --- | --- | --- | --- |
| Goal / programme | **Pathway** | 1–12 courses (5–150 h) | "Pathway complete": the goal is reached |
| Course | **Course** (`course.yaml`) | **8–20 h**, 3–8 modules | Capstone **project** and/or a course-level **mock test** |
| Unit | **Module** (`module.yaml`) | 1.5–4 h, 3–6 lessons | A **module check**: a final review lesson with a quiz set, or a short mock test (`tests/<module>-check.yaml`, 5–10 questions, 8–15 min) |
| Lesson | **Lesson** (`.mdx`) | **10–20 min** reading + practice | ≥ 1 `<Quiz>`; an `<Exercise>` when there's something computable |
| Practice | Quiz / Exercise / test question | 1–5 min each | Instant feedback |

Rules of thumb:
- **One lesson = one idea.** If a lesson needs two `##` sections that could each
  be quizzed separately and it's over 20 minutes, split it.
- **One module = one coherent skill** you could name in a CV line ("conditional
  probability and Bayes' rule"). It finishes with a check that mixes in 1–2
  questions from earlier modules (interleaved review).
- **One course = something you could put on a syllabus as a single course**,
  8–20 h. **If a planned course goes over ~20 h, split it** at a natural seam.
  If it's under ~5 h and isn't the only course (Overview depth), merge it with a
  neighbour or turn it into a module.
- **A pathway = one set of courses with a common goal.** If the user has two goals (e.g. "interview prep" and
  "research-level theory"), build two pathways, with anything both
  need in a foundations pathway (see "One pathway per course").
- Estimate hours honestly: lesson minutes × ~1.5 (for practice), plus project and
  test time. Record `estimated_hours` on courses and pathways.

## Depth sets the scope

| Depth | Courses | Hours | What it covers from the sources |
| --- | --- | --- | --- |
| **Overview** | 1 | ~5 h | The core ideas only: the first few chapters of each topic, intuition, minimal proofs. Several optional chapters skipped. |
| **Solid** | 3–5 | ~20–40 h | Everything a good undergraduate course or interview loop expects. Skip specialist and optional chapters. |
| **Comprehensive** | 6–12 | 100 h+ | Most of the sources, including harder chapters, with derivations, projects in every course and a final mixed mock test. |

The pathway plan must show a **coverage table** (below) so the user sees exactly
what the chosen depth includes and skips.

## Splitting one textbook

**One whole textbook is never one course.** A typical textbook is 40–150 h of
study, so it becomes a pathway, or a large part of one:

1. Get the table of contents. For PDFs in `sources/`, run `npm run sources:toc`.
   For books found online, use the publisher's TOC page.
2. Group chapters into **parts**: runs of chapters that depend on each other and
   share a theme. Books often mark these already ("Part II: Estimation").
   Each part becomes a **course** if it's 8–20 h. Each chapter, or a pair of
   short chapters, becomes a **module**. Each section becomes 1–2 **lessons**.
3. Respect the book's dependency order, but don't copy its order blindly. If a
   later chapter is only needed for one application, move it next to that
   application, or drop it.
4. Mark chapters that are off the learner's goal as **skipped** (with a reason),
   or as **optional** (a separate, later course in the pathway).
5. Appendices (e.g. "review of linear algebra") become either `entry_assumes`
   concepts or a short "refresher" module at the start. Don't make them a course.

## Merging several sources

Several textbooks or courses with an **overlapping goal are merged, not stacked**:

1. Build **one concept map across all sources**: list each source's topics as
   candidate concept ids, then deduplicate. Two books' "conditional probability"
   chapters become one concept and are taught once.
2. For each concept, **pick the best source** for this learner. That's usually the
   one with the clearest intuition at the right level, or the one with better
   exercises for the goal. Record the choice in the coverage table.
3. **Order by dependency, not by book.** Use the concept ledger: a course can only
   assume what an earlier course teaches.
4. Where sources disagree on notation, pick one notation for the whole pathway
   and record it in the plan.
5. Sources with **different goals** (e.g. a trading-interview book and a
   measure-theory text) become **separate pathways**. Put the overlap (e.g. a
   probability course) in a foundations pathway that both build on.

## Reusing what already exists

Before planning, run `npm run ledger`. It lists every pathway, every course and
what each teaches and assumes.

- If an existing course already **teaches** a concept the new pathway needs, use
  that course: `builds_on` its pathway, or move it into a foundations pathway. List
  it under `prerequisites:` too. Don't write a second course on it.
- If an existing course covers most of what's needed but is missing a topic, plan
  an **added module** in that course rather than a new course. Check that the
  existing pathways still validate afterwards.
- A concept can be **taught** by only one course per pathway. Later courses that
  practise it again list it under `revisits:` (spaced review: a short `<Recall>`
  plus a few mixed questions, not a re-explanation).

## The coverage table (required in pathway plans)

```markdown
| Source | Chapter / section | → Course / module | Notes |
| --- | --- | --- | --- |
| Book A | Ch 1–2 Combinatorics | prob-foundations / 01-counting | best intuition; Book B ch 1 cited as alternative |
| Book B | Ch 1 Counting | — | merged into prob-foundations/01-counting (Book A chosen) |
| Book A | Ch 7 Markov chains | stochastic-processes / 02-markov-chains | |
| Book A | Ch 9 Measure theory | skipped | off-goal for "solid" interview prep |
| Book B | Ch 12 Martingales | optional: martingales (step 6) | only for Comprehensive depth |
```

Every chapter of every source appears exactly once. It is either mapped,
merged (naming the chosen source) or skipped (with a reason).

## One pathway per course

A site is built for one person, who will normally do every pathway on it. So
pathways are not alternatives to choose between. They split the courses into
sensible sets, in the order to do them. Use the simplest split that keeps related
courses together and puts what is needed first; one pathway is fine if there is no
natural break.

Put each course in one pathway only. Repeating a course helps nobody who is doing
them all, and it makes the total look longer than it is.

- **Same start:** if several pathways need the same first courses, put those in a
  foundations pathway and give the others `builds_on: [<foundations-slug>]`. They
  then list, and count the hours of, only what comes after.
- **Overlap later on:** keep the course in the pathway where it matters most. Move
  it into the foundations if every pathway needs it, or have one pathway build on
  the other.
- **Nothing of its own:** a pathway made up of courses from other pathways
  shouldn't exist. Say in the plan which courses serve that goal instead.

Before showing a plan, list each pathway's courses side by side and check that no
course appears twice, and that the pathway hours add up to the real total. The site
does allow a repeated course; do it only if the learner asks for it.

## Sequencing within a pathway

- Steps are ordered so that every `assumes` is satisfied by `entry_assumes` or an
  earlier step. `npm run check:content` enforces this.
- Alternate **theory-heavy** and **application-heavy** courses where possible, so
  learners use what they learnt soon after learning it.
- Put a **capstone** at the end of each course (a project that uses most of its
  modules) and, for Solid and Comprehensive pathways, a final **mixed mock test**
  in the last course that draws on every earlier course.
- Give every step a one-line `why` that names what it builds on and what it unlocks.

## Design inspiration

These are structural ideas only. Primer doesn't copy any platform's content,
and the site UI doesn't name them.

- **Khan Academy**: course → unit → lesson, with practice exercises (4–7
  questions) inside lessons, quizzes per lesson (≥ 5 questions), a unit test per
  unit (≥ 9 questions) and a course challenge (30 questions) across the whole
  course. Primer's equivalents are lesson quizzes, module checks and course mock tests.
  ([source](https://support.khanacademy.org/hc/en-us/articles/18564282990861-What-types-of-content-can-I-assign-to-my-students))
- **Coursera specialisations**: usually 4–5 courses (up to ~10), taking a few
  months in total, often finishing with a capstone project course that's only
  available after the others. Primer's equivalent is a Solid pathway with a capstone project.
  ([source](https://classcentral.com/help/what-are-coursera-specializations))
- **Brilliant learning paths**: ordered from core to advanced ideas. Each topic is
  built from small interactive concepts that end in a skill check, and unit checks
  mix in earlier material. Primer's equivalents are short lessons, quizzes and interleaved module checks.
  ([source](https://brilliant.org/help/features/what-are-learning-paths))
- **MIT MicroMasters (edX)**: a fixed sequence of ~5 university-level courses
  followed by a comprehensive final exam. Primer's equivalent is a Comprehensive
  pathway's final mixed mock test.
  ([source](https://micromasters.mit.edu/scm/frequently-asked-questions/micromasters-basics/))
