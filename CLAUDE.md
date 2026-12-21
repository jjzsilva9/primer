# Primer — notes for Claude Code

Primer is a static course website (Astro + MDX + React islands) plus a Claude Code
skill (`/build-course`) that generates course content into it. Courses are plain
files under `src/content/courses/`; the site, checkers and deploy workflow pick
them up automatically. There is no backend: progress lives in `localStorage`.

To generate a course, use the **build-course** skill
(`.claude/skills/build-course/SKILL.md`). Full authoring reference with examples:
`.claude/skills/build-course/references/content-format.md`.

## Commands

| Command | What it does |
| --- | --- |
| `npm install` | Install dependencies (Node 20+; CI uses 22). |
| `npm run dev` | Dev server at `http://localhost:4321/primer/` (note the base path). |
| `npm run build` | Static build into `dist/`. Fails on any schema error or bad `<Quiz>`/`<Exercise>` props. |
| `npm run preview` | Serve `dist/` locally. |
| `npm run check:content` | `astro sync` (zod schema validation) + `scripts/check-content.mjs` (duplicate orders, slug clashes, missing exercise ids, broken internal links, glossary anchors). |
| `npm run check:exercises [-- id ...]` | Runs every exercise with local `python3`: the solution must pass all tests and the starter must fail at least one. Needs `pip install numpy pandas scipy` (add `--break-system-packages` on Debian/Ubuntu system Python). `PYTHON=...` picks the interpreter. |
| `npm run check` | All of the above, in order. Run before every commit that touches content. |

## Layout

```
site.config.mjs                 site name, tagline, default base path (/primer), Pyodide URL, exercise timeout
astro.config.mjs                MDX, React, remark-math + rehype-katex, Shiki dual themes, base-path link rewriting
src/content.config.ts           zod schemas for every content type (source of truth for fields)
src/content/courses/<course>/   one folder per course (see "Content model")
src/components/
  Quiz.astro / QuizCard.tsx           <Quiz> (validated at build, rendered with KaTeX, React island)
  Exercise.astro / ExerciseRunner.tsx <Exercise id> → loads exercises/<id>.yaml, CodeMirror 6 + Pyodide
  CodeEditor.tsx                      CodeMirror 6 wrapper (Python, Ctrl/Cmd+Enter runs)
  MockTest.tsx                        timed tests: MCQ + numeric with tolerance, review screen
  Callout.astro, Step.astro           prose helpers (<Step> = numbered project step)
  mdx.ts                              components injected into every MDX file (no imports needed)
  CourseSidebar.astro, Progress.astro, Check.astro
src/lib/
  slugs.mjs          URL rules, shared with scripts/ (strip "NN-" prefixes; route builders)
  content.ts         getCourseTree(): modules → lessons, projects, tests, glossary
  markdown.ts        md()/mdInline(): Markdown + $KaTeX$ for strings from YAML/props
  harness.py         Python test harness — used by BOTH the browser and check:exercises
  python-runner.ts   Pyodide in a Web Worker, lazy CDN load, timeout → worker restart
  progress.ts        localStorage progress store (try/catch everywhere), streaks
  progress-ui.ts     hydrates data-progress / data-done-key / data-streak markup
  rehype-base-links.mjs  prefixes root-relative links in MDX with the base path
src/pages/          index, courses/[course]/{index, [module]/[lesson], projects/, tests/, glossary}
scripts/            check-content.mjs, check-exercises.mjs
.github/workflows/deploy.yml   checks + build + GitHub Pages deploy (base path auto-detected)
course-plans/       plan files written by /build-course before generating content
```

## Content model

```
src/content/courses/<course-slug>/
  course.yaml                       title, subtitle, description, level, estimated_hours, tags, accent, order, prerequisites, sources[]
  glossary.yaml                     optional; terms: [{term, definition, see_also[]}]
  modules/<NN-module>/module.yaml   title, order, description
  modules/<NN-module>/<NN-lesson>.mdx   frontmatter: title, order, minutes, summary, objectives[] (≥1), draft
  exercises/<exercise-id>.yaml      title, prompt, difficulty, starter, solution, tests[{name, code, hidden}], hints[], packages[]
  projects/<NN-project>.mdx         frontmatter: title, order, summary, difficulty, minutes, skills[]; body uses <Step> + <Exercise>
  tests/<test-id>.yaml              title, description, order, duration_minutes, pass_mark, shuffle, questions[] (mcq | numeric)
```

Rules that the checkers enforce:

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

## Conventions

- Don't add a backend, accounts or analytics; keep it a static site.
- Design tokens are CSS variables in `src/styles/global.css` (light + dark).
  Reuse classes (`.btn`, `.pill`, `.callout`, `.side-card`) rather than inventing new ones.
- After changing components or content: `npm run check`.
- Content must be original writing — see the copyright rule in the skill.
