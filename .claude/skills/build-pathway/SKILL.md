---
name: build-course
description: Generate a complete interactive course (lessons, quizzes, in-browser Python exercises, projects, timed mock tests, glossary) inside this Primer repo. Use when the user asks to build, create, make or generate a course, curriculum, syllabus or learning site on a topic — e.g. "build me a course on X", "/build-course I want to learn X", "make a course from these textbooks", "turn this syllabus into a course", "add a module on Y to my course", "teach me X based on <book/university course>".
---

# Build a Primer course

You are turning a learner's goal (and optionally textbooks, university courses,
syllabi or URLs) into a complete course in this repo. The site framework already
exists; you only write content files under `src/content/courses/<slug>/` and
then validate them. Read `CLAUDE.md` for the architecture and
`references/content-format.md` (next to this file) for the exact file formats
with complete examples. Read `references/writing-style.md` before writing lessons.

Work through the phases in order. Don't skip the plan approval step.

## Phase 1 — Clarify (interview)

Ask concisely, in one message, only for what the request doesn't already say.
Offer sensible defaults so the user can just reply "defaults are fine":

1. **Topic and scope** — what exactly, and what's explicitly out of scope.
2. **Learner level** — complete beginner / some background / advanced; relevant prior knowledge (maths, programming).
3. **Goal** — e.g. interview preparation (drill, speed, mental maths, mock tests weighted heavily) vs deep understanding (derivations, proofs, projects) vs practical skills.
4. **Time budget** — total hours and/or weeks; this sets the size (rule of thumb: one lesson ≈ 10–20 min, one module ≈ 3–6 lessons).
5. **Exercises language** — Python (the only one the browser runner supports). Which libraries are fair game (NumPy, pandas, SciPy are available).
6. **Sources** — textbooks (with editions), university courses (with links), syllabi, articles or URLs to base the structure on. "None — you choose" is fine.
7. **Course slug and title** — propose one (kebab-case slug, e.g. `quant-interview-prep`).
8. Whether to **keep or remove the example course** (`example-probability`).

If the user has already given enough detail, state your assumptions and move on.

## Phase 2 — Research the structure

Goal: a syllabus whose scope and order reflect the sources and the learner's goal.

- If web search/fetch is available, look up each named source: table of contents,
  syllabus pages, lecture lists, course descriptions. Note chapter/topic order,
  prerequisites and what is typically emphasised. Find a canonical link for each
  (publisher page, official course page, author's free PDF if it is legitimately free).
- If no sources were given, use your own knowledge of standard curricula for the topic
  and say so in the plan.
- Identify where interactive practice is most valuable: computations that can be
  auto-graded in Python, concepts that suit quick MCQ checks, and skills that suit
  timed numeric drills (mental maths, estimation).

### Copyright rule (non-negotiable)

Sources shape **scope, order and emphasis only**. Everything you write must be
**original**: your own explanations, your own worked examples, your own exercises
and questions, your own figures/code. Never copy or closely paraphrase text,
problems, solutions, figures or code from textbooks, lecture notes or course sites —
not even "with small changes". Don't reproduce well-known problem sets verbatim;
invent new problems that test the same idea. Cite every source you used in
`course.yaml` → `sources` (title, author, url, kind, a one-line note on which
parts it covers) so learners can go to the original.

## Phase 3 — Write the plan and get approval

Create `course-plans/<slug>.md` (see `course-plans/example-probability.md` for the
format) containing:

- Course title, slug, level, audience, goal, time budget, assumptions.
- Sources with links and what each is used for.
- Modules (ordered) → lessons (ordered), each lesson with 2–4 measurable objectives,
  minutes, and the interactive elements it will contain (quizzes, exercise ids with a
  one-line spec).
- Projects: title, goal, steps (each step's exercise id + spec).
- Mock tests: title, duration, number of questions, mix of MCQ/numeric, topics.
- Glossary: list of terms.
- Size summary: counts of modules, lessons, exercises, projects, tests; estimated hours.

Show the user a short summary and **ask for approval or changes before generating
any content**. Iterate on the plan until approved. For large courses, agree to
generate module by module so the user can review early output.

## Phase 4 — Generate content, module by module

Follow `references/content-format.md` exactly. Order of work:

1. `course.yaml` (with `sources`), then `glossary.yaml`.
2. For each module: `module.yaml`, then each lesson `.mdx`, then the module's
   exercise YAML files. After each module, run `npm run check:content` and
   `npm run check:exercises -- <new ids>` and fix problems before continuing.
3. Projects (`projects/NN-name.mdx` + their exercises).
4. Mock tests (`tests/<id>.yaml`).

Quality bar for every lesson (details in `references/writing-style.md`):
intuition first, then the formal statement, then a worked example, then practice.
At least one `<Quiz>` per lesson; an `<Exercise>` wherever there is a computation
worth automating. Maths rigour matches the agreed level.

Exercise rules:
- Ids are file names, unique across the repo; prefix with a short course tag.
- `solution` must pass every test; `starter` must fail at least one (it should be a
  scaffold with `pass`/`TODO`, never the answer).
- 3–6 tests per exercise, deterministic (seed every RNG), each with a clear
  assertion message. Use `math.isclose` / `np.allclose` for floats. Mark tests
  `hidden: true` when their names would give the answer away.
- 2–3 progressive hints: nudge → method → nearly the code.

Mock test rules: numeric questions need sensible `tolerance` (absolute) or
`tolerance_pct`, and `display_answer` for fractions; explanations for every question;
duration roughly 1–2 minutes per question (less for mental-maths drills).

## Phase 5 — Validate until green

Run, and fix every error, until all pass:

```bash
npm run check:content      # schemas, ids, orders, internal links
npm run check:exercises    # solutions pass, starters fail (needs numpy/pandas/scipy locally)
npm run build              # full static build
```

If `check:exercises` reports `ModuleNotFoundError`, install the packages
(`pip install numpy pandas scipy`, adding `--break-system-packages` if pip refuses)
and rerun; don't weaken tests to dodge it. Optionally `npm run preview` and open a
few pages. Then tick the plan file's checklist.

## Phase 6 — Finish

- If the user wants it gone, remove the example course:
  `rm -rf src/content/courses/example-probability course-plans/example-probability.md`,
  then rerun `npm run check`.
- Update `site.config.mjs` (`name`, `tagline`, `repoUrl`, `basePath` = `/<repo-name>`)
  if the user is setting up their own site.
- Explain deployment: push to `main` on GitHub → Settings → Pages → Source:
  "GitHub Actions". The workflow runs the checks, builds with the right base path and
  publishes to `https://<user>.github.io/<repo>/`.
- Summarise what was generated (counts, any assumptions, anything left as a TODO).

## Extending an existing course

For "add a module/lesson/test on X": read the course's plan file and existing
content first, update the plan, get approval for the delta, then generate with the
next free `order` values and validate as above.
