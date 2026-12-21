---
name: build-pathway
description: Plan and generate learning content in this Primer repo — whole learning pathways (ordered sequences of courses that build on each other) or individual courses, with lessons, quizzes, in-browser Python exercises, projects, mock tests and glossaries. Use whenever the user wants to learn something or extend what's here, e.g. "I want to learn X", "/build-pathway", "build me a course/pathway on X", "teach me X from these textbooks", "make a course from this syllabus", "continue my pathway", "build the next course", "add a module on Y to <course>", "add a course on Z to my pathway", "I've added some PDFs/textbooks to sources/", "go deeper on X".
---

# Build a Primer pathway

Primer content is organised as **pathways → courses → modules → lessons**. A
pathway is an ordered sequence of courses where each one builds on the ones
before it. Nothing is taught twice, and nothing is assumed before it has been
taught. The **concept ledger** (`teaches` / `assumes` / `revisits` against
`src/content/concepts.yaml`) records this, and `npm run check:content`
enforces it. The site framework already exists. You write content files and
plans, then validate them.

Read before starting:
- `CLAUDE.md`: architecture, commands, content model.
- `references/structuring.md`: how to size and split material and merge sources (**required for planning**).
- `references/content-format.md`: exact file formats with examples (**required for writing**).
- `references/writing-style.md`: lesson voice, quality bar, connecting to earlier courses.

## Step 0: work out what's being asked

| Request | Path |
| --- | --- |
| "I want to learn X", "build a pathway/course on X", new textbooks | Phases 1–6 (new pathway, or a new course if Overview depth) |
| "continue my pathway", "build the next course" | Read the pathway plan's status table → resume at Phase 4 with the first course not marked `verified` |
| "add a module on Y to <course>" | "Updating existing content" → add a module |
| "add a course on Z to <pathway>" | "Updating existing content" → insert a course |
| "I've added PDFs to sources/" / new sources for existing content | "Updating existing content" → new sources |

Whatever the request, **always start by reading what exists**:

```bash
npm run ledger      # pathways, their courses, and what each teaches/assumes/revisits
ls course-plans/pathways course-plans/courses sources
```

Read the relevant plan files. New work must **reuse existing courses** (as
pathway steps or `prerequisites`) and **never duplicate a concept** that's
already taught. If an existing course teaches something the new pathway needs,
the course becomes a shared step or a prerequisite. Don't write a second course on it.

## Phase 1: interview

Ask in one concise message, offering defaults so the user can reply "defaults are fine".
Skip anything they've already told you:

1. **Topic and goal**: what they want to be able to do at the end (e.g. pass
   quant trading interviews; read ML papers; build X). Anything out of scope.
2. **Depth**, asked explicitly:
   - **Overview**: 1 course, ~5 h. The key ideas and intuition.
   - **Solid**: 3–5 courses, ~20–40 h. What a good university course or interview loop expects.
   - **Comprehensive**: 6–12 courses, 100 h+. Most of the source material, with derivations and capstones.
3. **Background**: what they already know (maths level, programming, related
   subjects). This becomes the pathway's `entry_assumes`. Mention any existing
   Primer courses they've completed.
4. **Strands** to include or weight: e.g. maths/theory, intuition, programming,
   applications/projects, interview drill (speed, mental maths, mock tests).
5. **Time budget**: hours per week and target finish date. This sanity-checks the depth.
6. **Sources**: textbooks (with editions), university courses (links), syllabi,
   URLs, or PDFs in `sources/` (see `sources/README.md`). "None, you choose" is fine.
7. **Exercises**: Python is the only runnable language. Which libraries are fair game?

If the user gave enough detail, state your assumptions and continue.

## Phase 2: research and structure

Follow `references/structuring.md`:

- **Sources → structure.** Get each source's table of contents (`npm run
  sources:toc` for PDFs in `sources/`; publisher or course pages via web search).
  One textbook is never one course: split it along its parts or chapter groups
  into 8–20 h courses. Several sources with the same goal get **merged** into one
  concept map, deduplicated, with the best source chosen per topic and ordered by
  dependency rather than by book. Sources with different goals become separate
  pathways that can share courses.
- **Concept ledger.** Choose kebab-case concept ids at a useful grain (roughly one
  per lesson or pair of lessons: `conditional-probability`, `bayes-rule`, not
  `probability` or `chapter-3`). Reuse existing ids from `src/content/concepts.yaml`.
- **Depth** decides how much of each source is in scope. Off-goal chapters are skipped
  (with a reason) or made into optional later courses.

### Copyright rule (non-negotiable)

Sources shape **scope, order and emphasis only**. Everything you write must be
**original**: your own explanations, worked examples, exercises, questions,
figures and code. Never copy or closely paraphrase text, problems, solutions or
figures from textbooks, lecture notes or course sites, not even "with small
changes". Invent new problems that test the same idea. Cite every source you
used (title, author, URL, what it covers) in `course.yaml` and the pathway's
`sources`. Never commit files from `sources/`. They are git-ignored by design.

## Phase 3: pathway plan, then approval

Write `course-plans/pathways/<pathway-slug>.md`. Follow the template of
`course-plans/pathways/example-probability-to-simulation.md`:

- Title, slug, goal, depth, level, audience, time budget, `entry_assumes`, notation decisions.
- **Status table**: one row per course, with step, course slug, title, hours,
  status (`planned` → `planned-in-detail` → `built` → `verified`), and a "shared"
  flag for existing courses reused from elsewhere.
- **Per course**: why it's at this point, prerequisites, **teaches** and
  **assumes** concept ids (and **revisits**, if any), its modules with one-line
  scopes, capstone project idea and mock test idea, and estimated hours.
- **Ledger check**: walk the steps and confirm every assumed concept is
  taught earlier or is entry knowledge, and nothing is taught twice.
- **Coverage table**: every chapter of every source → course/module, "merged
  (chose X)", or "skipped: reason".
- Sources with links.

Show the user a short summary (courses with one line each, total hours, what's
skipped) and **wait for approval or changes**. Iterate until approved.

Then:
1. Add new concepts to `src/content/concepts.yaml` (id, name, one-line description).
2. Write `src/content/pathways/<pathway-slug>.yaml` with all steps. Steps whose courses
   don't exist yet will fail the check, so create each course's `course.yaml`
   stub now with the planned ledger. Mark the stubs `draft: true` until the course is
   built. Drafts are hidden on the site but still checked.
3. Run `npm run check:content`. The pathway ledger must already validate.

## Phase 4: build one course at a time

For the next course whose status isn't `verified`:

1. **Course plan.** Write `course-plans/courses/<course-slug>.md`. Follow the template of
   `course-plans/courses/example-monte-carlo.md`: modules → lessons (objectives,
   minutes, `teaches` per lesson), which earlier concepts each lesson recalls,
   exercises (id + one-line spec), project steps, module checks, the course mock test
   and glossary terms. Set the course status to `planned-in-detail`. For Solid and
   Comprehensive pathways, show the user the course plan before writing if they
   asked to review each course. Otherwise go ahead.
2. **Generate** following `references/content-format.md`, module by module:
   `module.yaml` → lessons → that module's exercises → the module check. After each
   module, run `npm run check:content` and `npm run check:exercises -- <new ids>`.
   Then generate the project(s), the course mock test and the glossary.
   - Put `teaches:` on each lesson. The union must match the planned course ledger.
     Put course-level `assumes:`, `revisits:` and `prerequisites:` in `course.yaml`.
   - **Connect, don't repeat.** When a lesson uses something from an earlier course,
     use `<Recall course="..." concept="...">` with a 1–3 sentence reminder, or a
     plain link. Don't re-teach it. For a `revisits` concept, include a short
     `<Recall>` plus a few practice questions that use it in the new context
     (spaced review).
   - Remove `draft: true` and set the status to `built`.
3. **Validate** until green, then set the status to `verified`:

   ```bash
   npm run check:content     # schemas, ledger, pathway order, links, ids
   npm run check:exercises   # solutions pass, starters fail (needs numpy/pandas/scipy)
   npm run build
   ```

   If `ModuleNotFoundError` appears, install the packages (`pip install numpy pandas
   scipy`, adding `--break-system-packages` if pip refuses). Never weaken tests to
   get them to pass.
4. Briefly tell the user what was built. For large pathways, also say which course is
   next and that "continue my pathway" will pick it up in a later session. Big
   pathways usually take several sessions. The status table is the hand-off.

Quality rules for every lesson, exercise and test are in
`references/content-format.md` and `references/writing-style.md`. Key points:
lessons are 10–20 min with intuition, then the formal statement, then a worked
example, then practice. Each lesson has at least one `<Quiz>`. Exercises use
deterministic tests, and the starter code must fail them. Numeric test questions
have tolerances.

## Phase 5: finish

- If the user wants it gone, remove the example pathway: `rm -rf
  src/content/pathways/example-probability-to-simulation.yaml
  src/content/courses/example-probability src/content/courses/example-monte-carlo
  course-plans/pathways/example-* course-plans/courses/example-*`. Then delete the
  example concepts from `src/content/concepts.yaml` and rerun `npm run check`.
- When setting up their own site, update `site.config.mjs` (`name`, `tagline`, `repoUrl`, `basePath`).
- Deployment: push to `main`, then Settings → Pages → Source: GitHub Actions. The workflow checks,
  builds and publishes.
- Summarise: pathways and courses built, hours, anything skipped or left as a TODO, what's next.

## Updating existing content

Always run `npm run ledger` first and keep every pathway valid.

- **Add a module to a course**: update the course plan, choose new concept ids
  (check that no course in any pathway containing this course already teaches them),
  write the module with the next free `order`, then validate. If the module needs
  something taught by a later course in the pathway, the check will fail. Either
  move the material or reorder the pathway.
- **Add a course to a pathway**: plan its ledger first. Insert the step where all
  its `assumes` are already taught. Check that the courses after it don't now
  re-teach its concepts (move those concepts, or turn them into `revisits`). Update
  `why` lines for the neighbouring steps and the pathway plan's status table.
- **A new pathway that overlaps an existing one**: reuse the shared courses as
  steps. A course can belong to several pathways. Only write the courses that are
  missing.
- **New sources** (e.g. PDFs added to `sources/`): extract their TOCs, add them to
  the coverage table, and propose concrete changes (new lessons, modules or courses,
  or better explanations of existing concepts). Get approval before writing, then
  cite the new sources.
- **"Go deeper"**: add an advanced course after the existing ones (assumes the earlier
  ledger), or add modules. Never duplicate concepts.
