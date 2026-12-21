# Primer

**Build your own interactive learning site with Claude Code.**
Tell Claude what you want to learn, how deep to go, and which textbooks or
university courses to base it on. It plans a **learning pathway**: an ordered
sequence of courses that build on each other. Then it generates them, with
lessons with maths, quizzes, Python exercises that run in the browser, guided
projects and timed mock tests. Clone once and come back whenever you want to
learn something new. Each run adds to the same site, reusing what's already there.
It deploys as a free static site on GitHub Pages.

Primer is free and open source: you own the content and the site, and you can
point it at any subject.

> **Screenshots:** _add images of the home page, a lesson, an exercise and a mock test here._

## Features

- **Pathways**: ordered sequences of courses with a visual route, overall and per-course progress, and a "next up" course. A course can belong to several pathways.
- **Coherence checks**: every course declares the concepts it `teaches`, `assumes` and `revisits`. The checker guarantees that, within a pathway, nothing is taught twice and nothing is assumed before an earlier course teaches it. Lessons link back to earlier courses with `<Recall>` boxes instead of re-explaining.
- **Lessons** in MDX with KaTeX maths, syntax-highlighted code, callouts, learning objectives, prev/next navigation and a course sidebar.
- **Quizzes**: single or multiple answer, instant feedback, explanations.
- **In-browser Python exercises**: CodeMirror 6 editor + [Pyodide](https://pyodide.org) (NumPy, pandas, SciPy available), hidden auto-graded tests with per-test results, progressive hints, reveal solution, <kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>Enter</kbd> to run. Code runs in a Web Worker with a timeout, so infinite loops don't freeze the page.
- **Projects**: multi-step builds where each step is a graded exercise.
- **Mock tests**: timed, with countdown, question navigator and flags, multiple-choice and **numeric answers with tolerance** (fractions like `3/8` accepted) for mental maths and interview practice, scored review at the end.
- **Glossary** per course.
- **Progress tracking**: completed lessons, solved quizzes and exercises, best test scores, progress bars and a daily streak. Progress is saved in the browser by default. Learners can optionally **sign in with GitHub** to sync it to a private gist (see "Sign-in and sync"), or export and import it as a JSON file.
- **Stats page**: an activity heatmap, current and longest streak (with streak freezes), totals, quiz first-try accuracy, mock-test scores over time, progress per pathway and course, and milestone badges.
- **Six themes, each in light and dark**: Textbook, Terminal, Metro, Trail, Notebook and Brutalist. Learners pick one from the palette button in the header, and the choice is saved in their browser. The themes differ in more than colour: each has its own typography, components and pathway view. For example, Textbook shows a table of contents, Metro draws a route map with one line per strand, and Trail shows a winding path with a daily goal.
- Responsive and accessible, with fonts bundled. The only external request is Pyodide, which loads only when an exercise needs it.
- **Validation tooling**: zod schemas for every content file, a link/id checker, and an exercise checker that proves every reference solution passes its tests and every starter fails them.

## Quick start: generate a pathway with Claude Code

```bash
git clone https://github.com/jjzsilva9/primer.git my-course
cd my-course
npm install
pip install numpy pandas scipy   # used by the exercise checker (add --break-system-packages on some Linux setups)
claude
```

Then in Claude Code:

```
/build-pathway I want to learn options pricing for quant interviews, based on
Hull's "Options, Futures and Other Derivatives" and MIT 18.S096.
```

The **build-pathway** skill (`.claude/skills/build-pathway/`) will:

1. read what's already in the repo (`npm run ledger`), so it can reuse courses instead of duplicating them;
2. ask about your goal, background, the **depth** you want, the strands to cover (theory, programming, interview drill…), your time budget and your sources:
   - **Overview**: 1 course, about 5 hours
   - **Solid**: 3–5 courses, about 20–40 hours
   - **Comprehensive**: 6–12 courses, 100+ hours
3. split the sources into courses and modules. A textbook becomes several courses, and overlapping books are merged by topic rather than stacked;
4. write a pathway plan to `course-plans/pathways/<slug>.md` and wait for your approval. The plan includes each course's concepts, how it builds on the previous one, and a coverage table showing which chapter goes where and what's skipped;
5. build the courses **one at a time**, validating each with `npm run check:content`, `npm run check:exercises` and `npm run build`;
6. record progress in the plan's status table. Big pathways span several sessions: say **"continue my pathway"** to build the next course.

Later you can say things like *"add a module on stochastic calculus to the
options course"*, *"I want to learn ML now"* (it reuses your existing probability
course) or *"I've put a new textbook in `sources/`"*.

You can drop PDFs of textbooks or notes into `sources/` for Claude to read while
planning (`npm run sources:toc` extracts their contents pages). That folder is
git-ignored, so copyrighted files are never committed or published.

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
| `npm run check:content` | Validate schemas, ids, ordering, internal links and the pathway/concept ledger |
| `npm run ledger` | Print every pathway with what each course teaches, assumes and revisits |
| `npm run sources:toc` | Print the table of contents of PDFs in `sources/` |
| `npm run check:exercises` | Run every exercise with local `python3`: solution must pass, starter must fail. Needs `numpy pandas scipy` installed. Filter with `npm run check:exercises -- <id>` |
| `npm run check` | All checks plus a build |
| `npm test` | Unit tests: progress merging, streaks and stats, the sync worker |
| `npm run test:e2e` | Browser test of sign-in and gist sync, against a mocked Worker and GitHub API (set `CHROME_PATH` to use an installed Chrome) |
| `npm run setup:sync` | Set up GitHub sign-in and sync (see below) |

## Writing content by hand

```
src/content/concepts.yaml           registry of concept ids used by the ledger
src/content/pathways/<slug>.yaml    title, goal, entry_assumes, steps: [{course, why}]
src/content/courses/<course>/
  course.yaml                       title, description, level, prerequisites, assumes, revisits, sources...
glossary.yaml                       optional
  modules/01-basics/module.yaml     module title + order
  modules/01-basics/01-intro.mdx    a lesson (frontmatter with objectives and `teaches`, then MDX)
  exercises/my-exercise.yaml        starter, solution, tests, hints
  projects/01-my-project.mdx        <Step> + <Exercise> blocks
  tests/my-test.yaml                timed mock test
```

In lessons you can use, with no imports:

```mdx
$$ \mathbb{E}[X] = \sum_x x\,P(X = x) $$

<Quiz question="What is $\mathbb{E}[X]$ for a fair die?" options={["3", "3.5", "4"]} answer={1}
      explanation="$(1+2+\dots+6)/6 = 3.5$." />

<Exercise id="my-exercise" />

<Callout type="tip">Use the complement for "at least one" questions.</Callout>

<Recall course="probability-basics" concept="expectation">
A one-line reminder, linked to the lesson that taught it.
</Recall>
```

The full reference, with every field and an example of each component, is in
[`.claude/skills/build-pathway/references/content-format.md`](.claude/skills/build-pathway/references/content-format.md).
The examples show what a site with several pathways looks like. There are three
pathways: one with three strands, one that shares the probability course with
the first, and a single-strand one. There is also a standalone course under
"Other courses". Every course is tiny. Delete them all with the command in
"Making it your own".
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
3. Generate pathways with `/build-pathway`, or write them by hand.
4. Remove the example pathway when you no longer need it:
   ```bash
   rm -rf src/content/pathways/example-*.yaml src/content/courses/example-* \
     course-plans/pathways/example-* course-plans/courses/example-*
   # then delete the example concepts from src/content/concepts.yaml
   npm run check
   ```
5. Deploy as above. Colours and fonts are CSS variables at the top of `src/styles/global.css`.

## Themes

Click the palette icon in the header to choose a theme and light, dark or system mode.

| Theme | Feel | Pathway view |
| --- | --- | --- |
| Textbook (default) | Serif, hairline rules, margin notes | Numbered table of contents with "you are here" |
| Terminal | Monospace, dark-first, amber | File tree, commit-graph line and a "next" panel with a code preview |
| Metro | Swiss grid, thick rules | Transit map: one coloured line per strand, interchanges, "next stop" |
| Trail | Rounded, chunky buttons | Winding trail of lesson nodes, checkpoints, daily goal and streak |
| Notebook | Cells on grid paper | Contents notebook with collapsible course cells and progress output |
| Brutalist | Thick borders, loud colour | Stacked course tickets |

For the Metro map, give a pathway `strands` (id, name, optional colour) and give
each step a `strand`. To add your own theme, see "Themes" in [`CLAUDE.md`](CLAUDE.md).

## Sign-in and sync (optional)

By default, progress lives in the learner's browser. If you want learners to
keep progress across devices, run one command and click twice in your
browser. Learners can then **Sign in with GitHub**: their progress (lessons,
exercises, test scores, activity, theme) is saved in **one private gist on
their own GitHub account**, named `primer-progress.json`. That gist can hold
progress for any number of Primer sites, so anyone who publishes a Primer
course can let other people take it and keep their progress.

```bash
npm run setup:sync
```

What the script does (it is safe to re-run):

1. **Cloudflare**: checks that `wrangler` is logged in. If it isn't, it opens Cloudflare in your browser (**click 1: Allow**). Then it deploys `sync-worker/`, a small Worker with no storage, to `primer-sync-<repo>.<you>.workers.dev`. If your account doesn't have a workers.dev subdomain yet, the script tells you where to pick one.
2. **GitHub**: opens a page that submits a GitHub App *manifest* (**click 2: Create GitHub App**). The app asks for a single permission, **Gists: read & write**. It has no webhooks and is public, so other learners can authorise it. The script swaps GitHub's one-time code for the app's client ID and secret.
3. Stores the client ID, client secret and your site's origin as **Worker secrets**, then redeploys.
4. Writes the public values (worker URL, client ID, app slug) into `site.config.mjs`. Commit and push that file. The client secret never goes into the repo.

To remove everything, run `npm run setup:sync -- --teardown`. It deletes the Worker, clears the config and tells you where to delete the GitHub App.

**Cost:** nothing. Cloudflare's free Workers plan allows 100,000 requests a day, and sign-in uses a couple of requests per learner per day.

**Security and privacy:**
- Each site owner runs their own Worker and GitHub App. There is no shared Primer service.
- The Worker only exchanges OAuth codes and refresh tokens. It stores nothing and logs nothing.
- The Worker hands tokens only to your site's origin, via `postMessage` restricted to that origin. Its `/refresh` endpoint only accepts requests from that origin (CORS allowlist).
- Learner tokens are GitHub App user tokens that expire, are limited to gists, and are kept in the learner's browser. Signing out removes them from the browser. Learners can revoke access at any time in GitHub → Settings → Applications.
- **Exercise code is not synced.** It stays in the browser. Exercises have **Copy** and **Download .py** buttons, and projects remind learners to commit their solutions to their own portfolio repository. A pathway can suggest a repository name with `portfolio_repo_hint`.

The footer has **Export progress** and **Import**, which work with or without
sign-in. Use them to move progress between browsers or to keep a backup.

## How it works

- **Astro 5** static site with content collections. Every YAML/MDX file is checked against zod schemas in `src/content.config.ts`, so bad content fails the build with the file and field named.
- **React islands** for the quiz, exercise runner and mock test. Everything else is static HTML.
- **Pyodide** loads from `cdn.jsdelivr.net` only when a learner first interacts with an exercise. It runs in a Web Worker, imports such as NumPy are auto-installed, and the same Python harness (`src/lib/harness.py`) grades code in the browser and in `check:exercises`.
- **Pathways and the concept ledger**: `src/content/concepts.yaml` holds the shared vocabulary of concepts. Lessons declare what they `teach`, and courses declare what they `assume` and `revisit`. `scripts/check-content.mjs` walks each pathway in order and fails if a course assumes something no earlier course teaches, if two courses teach the same thing, or if course prerequisites form a cycle.
- **Progress** is a small JSON object in `localStorage` (`src/lib/progress.ts`). Every storage access is wrapped in try/catch, so private browsing just means progress isn't saved.

## Limitations

- Exercises are Python only, and graded in the learner's browser, so a determined learner can read the tests and solutions in the page source. This is for self-study, not assessed exams.
- The first exercise run downloads Pyodide (~10 MB, plus packages), so it needs an internet connection and takes a few seconds.
- Without sign-in, progress doesn't sync between devices. Export and import still work.
- The coherence checks are only as good as the declared concepts: they check the ledger, not the prose. The skill keeps the two in sync, and you should review the plans.

## Licence

[MIT](LICENSE). Courses you generate are yours.
