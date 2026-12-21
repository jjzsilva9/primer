# Primer

Tell Claude what you want to learn, and it builds you a course website to learn it
from: lessons, quizzes, Python exercises that run in the browser, projects and
timed tests, in an order where each course builds on the last. You host it free
on GitHub Pages and keep adding to it whenever you want to learn something new.

![Home page with your pathways](docs/screenshots/home.png)

## How to use it

You need a GitHub account, [Node.js](https://nodejs.org) 20+, Python 3 and
[Claude Code](https://claude.com/claude-code).

1. **Make your copy.** Click **Use this template** at the top of this page, then
   in your new repo go to **Settings → Pages** and set **Source** to **GitHub Actions**.
2. **Clone it and install:**
   ```bash
   git clone https://github.com/<you>/<your-repo> && cd <your-repo>
   npm install
   pip install numpy pandas scipy
   ```
3. **Ask for a pathway.** Open Claude Code in the folder and describe what you want:
   ```
   /build-pathway I want to learn linear algebra for machine learning.
   I know A-level maths and some Python. Base it on Strang's
   Introduction to Linear Algebra. About 5 hours a week.
   ```
   Claude asks how deep to go, shows you a plan (courses, hours, which chapters
   go where) and writes the courses once you approve. Big pathways take a few
   sessions: say **"continue my pathway"** to pick up where it stopped.
4. **Publish.** Commit and push. Your site appears at
   `https://<you>.github.io/<your-repo>/` a minute later.
5. **Learn.** Work through it in the browser. Progress saves automatically.

Run `/build-pathway` again any time to add another subject. New pathways reuse
the courses you already have instead of repeating them.

The repo comes with a few tiny example pathways so you can see how it works.
To start clean, tell Claude Code **"remove the example content"**.

## What you get

**Pathways that build.** Each pathway is a sequence of courses drawn as a route.
Nothing is taught twice, and nothing is used before it's taught; the build checks this.

![A pathway drawn as a route map](docs/screenshots/pathway-map.png)

**Lessons you do, not just read.** Worked examples, quizzes on the mistakes
people actually make, and coding exercises that check your answer.

![A lesson with a quiz](docs/screenshots/lesson.png)

**Six looks.** Pick a theme and light or dark mode from the palette button.

![The six themes](docs/screenshots/themes.png)

Plus a stats page with streaks and badges, and optional sign-in with GitHub so
your progress follows you between devices (`npm run setup:sync`, once, by the site owner).

## Notes

- Content is written fresh by Claude. Textbooks you name only decide what's
  covered and in what order, and are cited as further reading. You can drop PDFs
  you own into `sources/`; they're never committed.
- Exercise code isn't saved to your progress. Keep solutions you're proud of in
  your own repo.

**Full guide:** [docs/guide.md](docs/guide.md) covers writing content by hand,
deployment details, themes, sign-in and sync, and how it all works.

Licence: [MIT](LICENSE). Courses you generate are yours.
