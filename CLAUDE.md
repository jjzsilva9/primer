# Primer — notes for Claude Code

Primer is a static course website (Astro + MDX + React islands) plus a Claude Code
skill (`/build-pathway`) that generates content into it. Content is organised as
**pathways → courses → modules → lessons**. A pathway is an ordered list of
courses that build on each other. A **concept ledger** (`teaches` / `assumes` /
`revisits`, with ids from `src/content/concepts.yaml`) makes sure nothing is
taught twice or assumed before it's taught. Everything is plain files under
`src/content/`. There is no backend: progress lives in `localStorage`, optionally synced to a
learner's own GitHub gist through a tiny Cloudflare Worker each site owner deploys.

Users clone once and rerun the skill whenever they want to learn something new.
Each run adds pathways and courses, reusing existing courses where they fit.

- To create or extend content, use the **build-pathway** skill (`.claude/skills/build-pathway/SKILL.md`).
- How lessons teach (move order, worked → faded examples, retrieval): `.claude/skills/build-pathway/references/teaching-design.md`.
- How lessons are written (prose rules, machine-written patterns to avoid): `.claude/skills/build-pathway/references/writing-style.md`.
- Sizing and splitting sources: `.claude/skills/build-pathway/references/structuring.md`.
- File formats with examples: `.claude/skills/build-pathway/references/content-format.md`.
- Plans live in `course-plans/pathways/*.md` (with a status table, the hand-off between sessions) and `course-plans/courses/*.md`.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies (Node 20+; CI uses 22). |
| `npm run dev` | Dev server at `http://localhost:4321/primer/` (note the base path). |
| `npm run build` | Static build into `dist/`. Fails on any schema error or bad `<Quiz>`/`<Exercise>` props. |
| `npm run preview` | Serve `dist/` locally. |
| `npm run check:content` | `astro sync` (zod schema validation) + `scripts/check-content.mjs` (duplicate orders, slug clashes, missing exercise ids, broken internal links, glossary anchors, **concept ledger**: unknown concepts/courses, prerequisite cycles, pathway ordering, concepts taught twice, `<Recall>` targets). |
| `npm run ledger` | Same checks, plus a printout of every pathway, its courses and what each teaches/assumes/revisits. **Run this first** before planning new content. |
| `npm run sources:toc` | Print the table of contents of each PDF in `sources/` (git-ignored; for planning only). |
| `npm run check:exercises [-- id ...]` | Runs every exercise with local `python3`: the solution must pass all tests and the starter must fail at least one. Needs `pip install numpy pandas scipy` (add `--break-system-packages` on Debian/Ubuntu system Python). `PYTHON=...` picks the interpreter. |
| `npm run lint:prose [-- files]` | Flags padded or machine-sounding phrasing in lessons and course YAML (`--strict` also fails on warnings). Rules in `scripts/lint-prose.mjs`; why in the skill's `references/writing-style.md`. |
| `npm run check` | All of the above, in order. Run before every commit that touches content. |
| `npm test` / `npm run test:e2e` | Unit tests (merge, stats, worker) / browser test of sign-in and sync with mocks. |
| `npm run setup:sync` | Deploy the sync worker and create the GitHub App (site owner, once). |

## Layout

```
site.config.mjs                 site name, tagline, default base path (/primer), Pyodide URL, exercise timeout
astro.config.mjs                MDX, React, remark-math + rehype-katex, Shiki dual themes, base-path link rewriting
src/content.config.ts           zod schemas for every content type (source of truth for fields)
src/content/concepts.yaml       concept registry (ids used by the ledger)
src/content/pathways/<p>.yaml   pathways: ordered course steps
src/content/courses/<course>/   one folder per course (see "Content model")
src/components/
  Quiz.astro / QuizCard.tsx           <Quiz> (validated at build, rendered with KaTeX, React island)
  Exercise.astro / ExerciseRunner.tsx <Exercise id> → loads exercises/<id>.yaml, CodeMirror 6 + Pyodide
  CodeEditor.tsx                      CodeMirror 6 wrapper (Python, Ctrl/Cmd+Enter runs)
  MockTest.tsx                        timed tests: MCQ + numeric with tolerance, review screen
  Callout.astro, Step.astro           prose helpers (<Step> = numbered project step)
  Recall.astro                        <Recall course concept> — reminder box linking to the lesson that taught it
  HomePathway.astro                   one pathway on home and /pathways/ (per-theme body: list, folder tree, mini route map)
  mdx.ts                              components injected into every MDX file (no imports needed)
  CourseSidebar.astro, Progress.astro, Check.astro
src/lib/
  slugs.mjs          URL rules, shared with scripts/ (strip "NN-" prefixes; route builders)
  content.ts         getCourseTree(), getLedger(), getPathwayTree(), pathwaysForCourse(), getTeachers()
  markdown.ts        md()/mdInline(): Markdown + $KaTeX$ for strings from YAML/props
  harness.py         Python test harness — used by BOTH the browser and check:exercises
  python-runner.ts   Pyodide in a Web Worker, lazy CDN load, timeout → worker restart
  progress.ts        localStorage progress store (try/catch everywhere), streaks
  progress-ui.ts     hydrates data-progress / data-done-key / data-streak markup
  rehype-base-links.mjs  prefixes root-relative links in MDX with the base path
src/styles/         fonts.css (self-hosted), base.css (tokens-only components), themes/<id>.css
src/components/pathway/  one pathway view per theme + PathwayViews.astro
src/pages/          index, pathways/{index,[pathway]}, courses/[course]/{index, [module]/[lesson], projects/, tests/, glossary}
scripts/            check-content.mjs (+ --ledger), check-exercises.mjs, pdf-toc.py
.github/workflows/deploy.yml   checks + build + GitHub Pages deploy (base path auto-detected)
course-plans/       pathways/<p>.md (plan + status table + coverage), courses/<c>.md (detailed course plans)
sources/            user-supplied PDFs/notes for planning — git-ignored except README (copyright)
```

## Content model

```
src/content/concepts.yaml           - {id, name, description}   (every ledger id must be registered)
src/content/pathways/<slug>.yaml    title, description, level, goal, depth, estimated_hours, accent, order, draft,
                                    entry_assumes[], steps[{course, why}], sources[]
src/content/courses/<course-slug>/
  course.yaml                       title, subtitle, description, level, estimated_hours, tags, accent, order, draft,
                                    prerequisites[course slugs], background[free text], teaches[], assumes[], revisits[], sources[]
  glossary.yaml                     optional; terms: [{term, definition, see_also[]}]
  modules/<NN-module>/module.yaml   title, order, description, teaches[], assumes[]
  modules/<NN-module>/<NN-lesson>.mdx   frontmatter: title, order, minutes, summary, objectives[] (≥1), draft, teaches[], assumes[]
  exercises/<exercise-id>.yaml      title, prompt, difficulty, starter, solution, tests[{name, code, hidden}], hints[], packages[]
  projects/<NN-project>.mdx         frontmatter: title, order, summary, difficulty, minutes, skills[]; body uses <Step> + <Exercise>
  tests/<test-id>.yaml              title, description, order, duration_minutes, pass_mark, shuffle, questions[] (mcq | numeric)
```

Ledger rules (`check:content`):

- A course's ledger = `course.yaml` + its modules + its lessons. Each concept is
  declared as taught in one place within a course, preferably the lesson.
- In a pathway, step *n*'s `assumes` and `revisits` must be taught by steps < *n*
  or listed in `entry_assumes`. No concept is taught by two steps. A later course
  practising an earlier concept lists it in `revisits`.
- `prerequisites` must exist and be acyclic. Pathways should order them earlier (warning).
- Draft courses (`draft: true`) are planned stubs. They are hidden on the site and
  shown as "coming soon" in pathways, but still ledger-checked.
- Each site is for one learner who does every pathway, so put each course in one pathway only. Pathways that need the same courses use `builds_on`.

Other rules that the checkers enforce:

- Course folder = URL slug, kebab-case. Module/lesson/project files may have an
  `NN-` prefix for sorting; it is stripped from URLs. Ordering comes from `order`
  (must be unique within its parent).
- Module slugs `projects`, `tests`, `glossary` are reserved.
- **Exercise ids are the file name and must be unique across all courses.**
  Prefix them with a short course tag when there are several courses (e.g. `qf-black-scholes-call`).
- Internal links are written root-relative without the base path:
  `[glossary](/courses/<course>/glossary/#term-slug)`. They are rewritten to the
  base path at build time and verified by `check:content`.
- Lesson URLs: `/courses/<course>/<module-slug>/<lesson-slug>/`; projects
  `/courses/<course>/projects/<slug>/`; tests `/courses/<course>/tests/<id>/`.

## MDX components (available without imports)

```mdx
<Quiz question="..." options={["...", "..."]} answer={1} explanation="..." />
<Quiz question="..." options={[...]} answer={[0, 2]} explanation="..." />   {/* select all that apply */}
<Exercise id="exercise-file-name" />
<Callout type="note|tip|warning|insight" title="Optional">Markdown</Callout>
<Step title="...">...</Step>   {/* projects only */}
<Recall course="earlier-course" concept="concept-id">1–3 sentence reminder</Recall>
```

Maths: `$inline$` and `$$display$$` in MDX bodies and in every YAML/prop string.
**Escaping:** inside JSX string attributes (`question="..."`) write LaTeX normally
(`$\frac{1}{2}$`); inside JS expressions (`options={["..."]}`) double the
backslashes (`"$\\frac{1}{2}$"`). In YAML, prefer block scalars (`|` / `>-`) or
plain scalars for LaTeX; in double-quoted YAML strings backslashes must be doubled.

## Exercise grading

`src/lib/harness.py` executes the learner's code in a fresh namespace, then each
test's `code` in a copy of that namespace. A test passes if it raises nothing.
Use `assert cond, "helpful message"` — the message is shown to the learner.
Imports in code/tests (numpy, pandas, scipy, …) are auto-loaded by Pyodide;
`packages:` is only for extra pure-Python wheels installed via micropip.
Keep tests deterministic (seed RNGs) and fast (< 1 s each).

## Themes

Learners choose one of six themes (Textbook, Terminal, Metro, Trail, Notebook,
Brutalist) and light/dark/system mode from the palette button in the header.
The choice is stored in localStorage (`primer:theme-name`, `primer:mode`) and
applied by an inline script in `src/layouts/Base.astro` before first paint, as
`<html data-theme="…" data-mode="light|dark">`.

- `src/lib/themes.mjs`: registry (id, name, picker note, swatch colours, font).
- `src/styles/base.css`: layout and components written only against tokens.
- `src/styles/themes/<id>.css`: tokens for light (`:root[data-theme='id']`) and
  dark (`:root[data-theme='id'][data-mode='dark']`), component overrides scoped
  with `[data-theme='id']`, and the styles of that theme's pathway view.
- `src/components/pathway/Pathway<Name>.astro`: each theme's pathway page.
  `PathwayViews.astro` renders all of them server-side; CSS shows only the
  active one (`:root[data-theme='id'] .pv--id { display: block }`), so
  switching is instant and works without JavaScript. Shared state classes
  (`is-done`, `is-current`, `is-locked`) and "next lesson" fields come from
  `src/lib/pathway-state.ts` (see its header for the data-attribute contract).
- The Metro map is SVG generated at build time by `src/lib/metro.ts` from
  pathway `strands` and each step's `strand`: one straight line per strand on its
  own track, columns in step order, and cross-strand prerequisites drawn as
  interchange capsules spanning the feeding tracks. Labels are placed to avoid
  lines, stations and each other. `tests/metro.test.ts` checks these rules.
  `MetroMap.astro` renders it (full, or `mini` on the home page).

**Adding a theme:** add an entry to `THEMES` in `src/lib/themes.mjs`; create
`src/styles/themes/<id>.css` defining every colour token for light and dark
(copy an existing file; keep WCAG AA contrast for text, muted text and accent
text) and import it in `Base.astro`; create
`src/components/pathway/Pathway<Name>.astro` and add it to `PathwayViews.astro`
inside `<div class="pv pv--<id>">`. Self-host any new font with fontsource
(`src/styles/fonts.css`). Check home, pathway, lesson and mock-test pages in
light, dark and at 390px wide.

## Progress, sync and stats

- `src/lib/progress-schema.ts`: versioned zod schema (`version: 2`) for one site's
  progress (`done`, `tests` with score history, per-day `activity`, `quizFirstTry`,
  `prefs`), plus the multi-site gist file. `parseProgress` never throws and
  tolerates old formats and ids for content that no longer exists.
- `src/lib/progress-merge.ts`: pure merge rules (union completions, max scores,
  per-day max activity, newest prefs). Unit-tested in `tests/merge.test.ts`.
- `src/lib/progress-store.ts`: the storage interface. It has `get`, `update`,
  `mergeIn`, `subscribe` and `registerBackend`. localStorage is the synchronous
  cache, and remote backends plug in here.
- `src/lib/progress.ts`: the API components use (`markDone`, `recordTest`, …).
- `src/lib/sync-github.ts` + `src/lib/sync-ui.ts`: the optional GitHub sign-in
  (popup → `sync-worker/` → postMessage) and the gist backend. Writes are debounced
  by 5 s, flushed when the tab is hidden, and always re-read and merged before
  writing. Exercise code is never synced.
- `sync-worker/`: the Cloudflare Worker (`/login`, `/callback`, `/refresh`).
  `scripts/setup-sync.mjs` deploys it and creates the GitHub App from a manifest.
  The public values live in `site.config.mjs` → `sync`.
- `src/lib/stats.ts` + `src/pages/stats.astro`: streaks (7 active days in a row
  earn a freeze, at most 2), the 26-week heatmap, totals and badges.
- Tests: `npm test` (vitest, unit) and `npm run test:e2e` (Playwright with a
  mocked Worker and GitHub API).

## Conventions

- Don't add a backend, accounts or analytics; keep it a static site.
- Design tokens are CSS variables set per theme (see "Themes"). Components in
  `base.css` use tokens only; reuse classes (`.btn`, `.pill`, `.callout`, `.side-card`).
- After changing components or content: `npm run check`.
- Content must be original writing (see the copyright rule in the skill). Never commit `sources/` files.
- Don't name other learning platforms in the site UI or README.
