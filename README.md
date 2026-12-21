# Primer

**Build your own interactive course website with Claude Code.**
Tell Claude what you want to learn, and which textbooks or university courses to
base it on, and it generates a complete course: lessons with maths, quizzes,
Python exercises that run in the browser, guided projects and timed mock tests.
It deploys as a free static site on GitHub Pages.

Primer is a free, open-source take on course sites like
[Quantt](https://www.quantt.co.uk/): you own the content and the site, and you
can point it at any subject.

> **Screenshots:** _add images of the home page, a lesson, an exercise and a mock test here._

## Features

- **Lessons** in MDX with KaTeX maths, syntax-highlighted code, callouts, learning objectives, prev/next navigation and a course sidebar.
- **Quizzes**: single or multiple answer, instant feedback, explanations.
- **In-browser Python exercises**: CodeMirror 6 editor + [Pyodide](https://pyodide.org) (NumPy, pandas, SciPy available), hidden auto-graded tests with per-test results, progressive hints, reveal solution, <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Enter</kbd> to run. Code runs in a Web Worker with a timeout, so infinite loops don't freeze the page.
- **Projects**: multi-step builds where each step is a graded exercise.
- **Mock tests**: timed, with countdown, question navigator and flags, multiple-choice and **numeric answers with tolerance** (fractions like `3/8` accepted) for mental maths and interview practice, scored review at the end.
- **Glossary** per course.
- **Progress tracking** in `localStorage` only: completed lessons, solved quizzes and exercises, best test scores, progress bars and a daily streak. No accounts, no backend, no tracking.
- Light/dark mode, responsive, accessible, fonts bundled, no external requests except Pyodide (loaded only when an exercise needs it).
- **Validation tooling**: zod schemas for every content file, a link/id checker, and an exercise checker that proves every reference solution passes its tests and every starter fails them.

## Quick start: generate a course with Claude Code

```bash
git clone https://github.com/jjzsilva9/primer.git my-course
cd my-course
npm install
pip install numpy pandas scipy   # used by the exercise checker (add --break-system-packages on some Linux setups)
claude
```

Then in Claude Code:

```
/build-course I want to learn options pricing for quant interviews, based on
Hull's "Options, Futures and Other Derivatives" and MIT 18.S096. About 20 hours.
```

The **build-course** skill (`.claude/skills/build-course/`) will:

1. ask a few questions (level, goals, time budget, sources);
2. research the sources to decide scope and order;
3. write a plan to `course-plans/<slug>.md` and wait for your approval;
4. generate the course module by module;
5. run `npm run check:content`, `npm run check:exercises` and `npm run build`, fixing problems until everything passes;
6. optionally remove the example course and explain deployment.

Content is always **original writing**. Textbooks and courses you name shape
the syllabus and appear as cited further reading. Their text and problems are
never copied.

Preview it with:

```bash
npm run dev       # http://localhost:4321/primer/
```

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Development server with hot reload |
| `npm run build` | Build the static site into `dist/` |
| `npm run preview` | Serve the built site |
| `npm run check:content` | Validate schemas, ids, ordering and internal links |
| `npm run check:exercises` | Run every exercise with local `python3`: solution must pass, starter must fail. Needs `numpy pandas scipy` installed. Filter with `npm run check:exercises -- <id>` |
| `npm run check` | All checks plus a build |

## Writing content by hand

Everything lives in `src/content/courses/<course>/`:

```
course.yaml                         title, description, level, sources...
glossary.yaml                       optional
modules/01-basics/module.yaml       module title + order
modules/01-basics/01-intro.mdx      a lesson (frontmatter + MDX)
exercises/my-exercise.yaml          starter, solution, tests, hints
projects/01-my-project.mdx          <Step> + <Exercise> blocks
tests/my-test.yaml                  timed mock test
```

In lessons you can use, with no imports:

```mdx
$$ \mathbb{E}[X] = \sum_x x\,P(X = x) $$

<Quiz question="What is $\mathbb{E}[X]$ for a fair die?" options={["3", "3.5", "4"]} answer={1}
      explanation="$(1+2+\dots+6)/6 = 3.5$." />

<Exercise id="my-exercise" />

<Callout type="tip">Use the complement for "at least one" questions.</Callout>
```

The full reference, with every field and an example of each component, is in
[`.claude/skills/build-course/references/content-format.md`](.claude/skills/build-course/references/content-format.md).
The example course (`src/content/courses/example-probability/`) uses every feature.
[`CLAUDE.md`](CLAUDE.md) describes the architecture.

## Deploying to GitHub Pages

1. Push the repo to GitHub (branch `main`).
2. In the repo go to **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**.
3. Push again, or run the workflow manually. `.github/workflows/deploy.yml` runs the content and exercise checks, builds and deploys.

The base path is detected automatically: a project site is served from
`https://<user>.github.io/<repo>/`, and a user site (`<user>.github.io`) or a
custom domain from `/`. For local builds the default is `basePath` in
`site.config.mjs` (`/primer`). Override it with an environment variable:

```bash
BASE_PATH=/my-repo npm run build
BASE_PATH=/ SITE_URL=https://learn.example.com npm run build
```

## Making it your own (forking)

1. Fork or clone the repo, or use it as a template, and give it a new name.
2. Edit `site.config.mjs`: `name`, `tagline`, `basePath` (`/<your-repo>`), `siteUrl`, `repoUrl`.
3. Generate your course with `/build-course`, or write it by hand.
4. Remove the example course when you no longer need it:
   ```bash
   rm -rf src/content/courses/example-probability course-plans/example-probability.md
   npm run check
   ```
5. Deploy as above. Colours and fonts are CSS variables at the top of `src/styles/global.css`.

## How it works

- **Astro 5** static site with content collections. Every YAML/MDX file is checked against zod schemas in `src/content.config.ts`, so bad content fails the build with the file and field named.
- **React islands** for the quiz, exercise runner and mock test. Everything else is static HTML.
- **Pyodide** loads from `cdn.jsdelivr.net` only when a learner first interacts with an exercise. It runs in a Web Worker, imports such as NumPy are auto-installed, and the same Python harness (`src/lib/harness.py`) grades code in the browser and in `check:exercises`.
- **Progress** is a small JSON object in `localStorage` (`src/lib/progress.ts`). Every storage access is wrapped in try/catch, so private browsing just means progress isn't saved.

## Limitations

- Exercises are Python only, and graded in the learner's browser, so a determined learner can read the tests and solutions in the page source. This is for self-study, not assessed exams.
- The first exercise run downloads Pyodide (~10 MB, plus packages), so it needs an internet connection and takes a few seconds.
- Progress doesn't sync between devices or browsers.

## Licence

[MIT](LICENSE). Courses you generate are yours.
